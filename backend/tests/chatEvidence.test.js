jest.mock("../services/aiService", () => ({ askAI: jest.fn() }));
jest.mock("../services/searchService", () => ({ semanticSearch: jest.fn() }));
const { askAI } = require("../services/aiService");
const { semanticSearch } = require("../services/searchService");
const { askQuestion } = require("../controllers/chatController");
const { buildEvidence, citedAnswer, readPassage } = require("../services/citations");
const { chatModels, resolveModel } = require("../services/chatModels");
const Conversation = require("../models/conversation");
const pdf = require("../models/pdf");
const note = require("../models/note");
const passage = {
  sourceId: "123456789012345678901234", sourceType: "pdf",
  sourceName: "Pilot.pdf", chunkIndex: 0, text: "May 14",
};
const original = process.env;
beforeEach(() => {
  process.env = { ...original, AI_PROVIDER: "openai", OPENAI_CHAT_MODEL: "first", OPENAI_CHAT_MODELS: "second,first" };
});
afterEach(() => {
  jest.restoreAllMocks();
  process.env = original;
});

test("only cited evidence survives, with duplicate passages and invented labels excluded", () => {
  const { sources } = buildEvidence([passage], [passage, { ...passage, chunkIndex: 1 }]);
  expect(sources).toHaveLength(2);
  const result = citedAnswer("Test [S2] [S2] [S999]", sources);
  expect(result.sources).toEqual([sources[1]]);
  expect(result.content).toBe("Test [S2] [S2] [source unavailable]");
  expect(citedAnswer("No evidence", sources).sources).toEqual([]);
});

test("passage lookup requires ownership and unchanged text", async () => {
  const { digest } = buildEvidence([], [passage]).sources[0];
  const req = { params: { id: passage.sourceId, type: "pdf", index: "0", digest }, userId: "owner" };
  const res = { set: jest.fn(), sendStatus: jest.fn(), json: jest.fn() };
  const find = jest.spyOn(pdf, "findOne");
  for (const text of ["May 14", "May 15", null]) {
    find.mockReturnValueOnce({ select: () => ({ lean: async () => text && { chunks: [{ text }] } }) });
    await readPassage(req, res);
  }
  expect(find).toHaveBeenCalledWith({ userId: "owner", _id: passage.sourceId });
  expect(res.json).toHaveBeenCalledTimes(1);
  expect(res.json).toHaveBeenCalledWith({ text: "May 14" });
  expect(res.sendStatus.mock.calls).toEqual([[404], [404]]);
});

test("model selection is restricted to the active provider", () => {
  expect(chatModels()).toEqual(["first", "second"]);
  expect(resolveModel()).toBe("first");
  expect(resolveModel("unknown")).toBeNull();
  process.env.AI_PROVIDER = "ollama";
  process.env.OLLAMA_MODEL = "local";
  process.env.OLLAMA_CHAT_MODELS = "another";
  expect(chatModels()).toEqual(["local", "another"]);
  expect(resolveModel("second")).toBeNull();
});

test("stream completion carries the same references and model as saved history", async () => {
  semanticSearch.mockResolvedValue([passage]);
  for (const Model of [pdf, note]) {
    jest.spyOn(Model, "findOne").mockReturnValue({
      sort: () => ({ select: () => ({ lean: async () => null }) }),
    });
  }
  jest.spyOn(Conversation, "findOne").mockResolvedValue(null);
  const save = jest.spyOn(Conversation.prototype, "save").mockResolvedValue({});
  askAI.mockResolvedValue([{ choices: [{ delta: { content: "May 14 [S1]" } }] }]);
  const res = { setHeader: jest.fn(), write: jest.fn(), end: jest.fn() };
  await askQuestion({ userId: passage.sourceId, body: { question: "When?", sessionId: "s", model: "second" },
    query: { format: "ndjson" } }, res);
  expect(askAI).toHaveBeenCalledWith(expect.stringContaining("[S1]"), "When?", true, "second", true);
  const { result } = JSON.parse(res.write.mock.calls.at(-1)[0]);
  expect(result.model).toBe("second");
  expect(result.sources[0].sourceName).toBe("Pilot.pdf");
  expect(JSON.parse(JSON.stringify(save.mock.instances[0].messages[1]))).toMatchObject(result);
});

test("unapproved models are rejected before generation", async () => {
  const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
  await askQuestion({ body: { question: "hello", model: "other" } }, res);
  expect(res.status).toHaveBeenCalledWith(400);
  expect(askAI).not.toHaveBeenCalled();
});
