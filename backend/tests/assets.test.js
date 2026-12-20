jest.mock("../queues/pdfQueue", () => ({ add: jest.fn(), getJob: jest.fn() }));
jest.mock("../services/r2StorageService", () => ({
  isR2Configured: () => true,
  downloadObject: jest.fn(),
  uploadObject: jest.fn(),
  deleteObject: jest.fn(),
}));
jest.mock("../services/pythonPdfService", () => ({ extractTextWithPython: jest.fn() }));
jest.mock("../services/embeddingService", () => ({ getEmbedding: jest.fn() }));

const { processAsset } = require("../services/pdfProcessingService");
const { enqueue, models, status } = require("../services/assets");
const queue = require("../queues/pdfQueue");
const storage = require("../services/r2StorageService");
const { getEmbedding } = require("../services/embeddingService");
const { extractTextWithPython } = require("../services/pythonPdfService");
const Album = require("../models/album");
const pdf = models.pdf;
const job = {
  name: "process-pdf",
  data: { userId: "owner", pdfId: "abc" },
  attemptsMade: 0,
  attemptsStarted: 1,
  opts: { attempts: 3 },
};
const res = { set: jest.fn(), status: jest.fn().mockReturnThis(), json: jest.fn() };
afterEach(() => jest.restoreAllMocks());

test("rejects a foreign album before uploading", async () => {
  jest.spyOn(Album, "exists").mockResolvedValue(null);
  await enqueue("image")({ userId: "owner", file: { originalname: "example.png" }, params: { albumId: "foreign" } }, res);
  expect(Album.exists).toHaveBeenCalledWith({ _id: "foreign", userId: "owner" });
  expect(res.status).toHaveBeenCalledWith(404);
  expect(storage.uploadObject).not.toHaveBeenCalled();
});

test("another account cannot read a queued image answer", async () => {
  queue.getJob.mockResolvedValue({ data: { userId: "other" }, returnvalue: { answer: "private" } });
  await status({ params: { id: "id" }, userId: "owner" }, res);
  expect(res.status).toHaveBeenCalledWith(404);
  expect(res.json).not.toHaveBeenCalledWith(expect.objectContaining({ answer: expect.anything() }));
});

test("a deleted PDF cannot receive new embeddings", async () => {
  jest.spyOn(pdf, "findOneAndUpdate").mockResolvedValue({ fileKey: "key" });
  jest.spyOn(pdf, "exists").mockResolvedValue(null);
  extractTextWithPython.mockResolvedValue({ text: "a document" });
  expect(await processAsset(job)).toEqual({ skipped: true });
  expect(getEmbedding).not.toHaveBeenCalled();
});

test("only the current worker attempt can commit results", async () => {
  jest.spyOn(pdf, "findOneAndUpdate").mockResolvedValue({ fileKey: "key" });
  jest.spyOn(pdf, "exists").mockResolvedValue(true);
  jest.spyOn(pdf, "updateOne").mockResolvedValue({ matchedCount: 0 });
  getEmbedding.mockResolvedValue([1]);
  extractTextWithPython.mockResolvedValue({ text: "a document" });
  expect(await processAsset({ ...job, attemptsStarted: 2 })).toEqual({ skipped: true });
  expect(pdf.updateOne.mock.calls[0][0]).toMatchObject({
    processingAttempts: 2,
    processingStatus: "processing",
    userId: "owner",
  });
});

test("the retry ceiling marks a stalled asset failed before further extraction", async () => {
  jest.spyOn(pdf, "updateOne").mockResolvedValue({ matchedCount: 1 });
  await expect(processAsset({ ...job, attemptsStarted: 4 })).rejects.toThrow("Attempt limit");
  expect(storage.downloadObject).not.toHaveBeenCalled();
  expect(pdf.updateOne.mock.calls[0][1].$set.processingStatus).toBe("failed");
});

test("a missing chat image returns a client error before storage", async () => {
  await enqueue("chatImage")({userId:"owner", body:{question:"question"}},res);
  expect(res.status).toHaveBeenCalledWith(400);
  expect(storage.uploadObject).not.toHaveBeenCalled();
});

test("a Redis reset preserves the owner's completed job status", async () => {
  queue.getJob.mockResolvedValue(null);
  jest.spyOn(pdf, "findOne").mockReturnValue({
    select: () => ({ lean: async () => ({ processingStatus: "completed" }) }),
  });
  await status({ params: { id: "abc" }, userId: "owner" }, res);
  expect(pdf.findOne).toHaveBeenCalledWith({ _id: "abc", userId: "owner" });
  expect(res.json).toHaveBeenCalledWith({ state: "completed" });
});

test("recovery counts attempts made before Redis restarted", async () => {
  jest.spyOn(pdf, "updateOne").mockResolvedValue({ matchedCount: 1 });
  await expect(processAsset({ ...job, data: { ...job.data, attemptOffset: 3 } })).rejects.toThrow("Attempt limit");
  expect(storage.downloadObject).not.toHaveBeenCalled();
});

test("unsupported OCR settings stop before upload", async () => {
  await enqueue("pdf")({ userId: "owner", file: {}, body: { ocrMode: "invalid" } }, res);
  expect(res.status).toHaveBeenCalledWith(400);
  expect(storage.uploadObject).not.toHaveBeenCalled();
});
