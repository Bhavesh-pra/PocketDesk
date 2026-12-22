const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { UnrecoverableError } = require("bullmq");
const { queueDefaults } = require("../config/queue");
const { models, cleanup } = require("./assets");
const { downloadObject, deleteObject } = require("./r2StorageService");
const { getEmbedding } = require("./embeddingService");
const { splitIntoChunks } = require("./pdfService");
const { extractTextWithPython } = require("./pythonPdfService");
const { extractTextFromImage } = require("./ocrService");
const { extractAudio } = require("./videoService");
const { transcribeAudio } = require("./transcriptionService");
const { askAI } = require("./aiService");
const Conversation = require("../models/conversation");

async function withFile(key, type, fn) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "pocketdesk-"));
  try {
    const file = path.join(dir, type === "pdf" ? "input.pdf" : "input.bin");
    await downloadObject(key, file);
    return await fn(file);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
}

async function chatImage(data, last) {
  const { userId, sessionId, question, fileKey } = data;
  let complete = false;
  try {
    const text = await withFile(fileKey, "image", async (file) => {
      if (!data.ocrMode || data.ocrMode === "eng") return extractTextFromImage(file);
      return (await extractTextWithPython(file, {
        image: true, ocrMode: data.ocrMode, requestId: data.requestId,
      })).text;
    });
    const answer = text.trim()
      ? await askAI(text.slice(0, 8000), question, false, data.model)
      : "I could not read text in this image.";
    if (sessionId)
      await Conversation.updateOne(
        { userId, sessionId },
        {
          $push: {
            messages: {
              $each: [
                { role: "User", content: question },
                { role: "AI", content: answer, model: data.model },
              ],
            },
          },
          $set: { updatedAt: new Date() },
        },
        { upsert: true }
      );
    complete = true;
    return { answer };
  } finally {
    if (complete || last) await cleanup(fileKey);
  }
}

async function processAsset(job) {
  const { type = "pdf", pdfId, userId, requestId, key } = job.data;
  if (job.name === "cleanup") return deleteObject(key);
  const max = job.opts.attempts || queueDefaults.attempts;
  const last = job.attemptsMade + 1 >= max;
  if (type === "chatImage") return chatImage(job.data, last);
  const Model = models[type];
  // BullMQ owns the lock. Each redelivery gets a larger attemptsStarted,
  // including recovery from a stalled worker. Fence late writes by attempt.
  const attempt = (job.data.attemptOffset || 0) + (job.attemptsStarted || job.attemptsMade + 1);
  const identity = { _id: pdfId, userId };
  if (attempt > max) {
    await Model.updateOne(
      { ...identity, processingStatus: { $in: ["processing", "queued"] } },
      {
        $set: {
          processingStatus: "failed",
          processingError: "Attempt limit reached",
          failedAt: new Date(),
        },
      }
    );
    throw new UnrecoverableError("Attempt limit reached");
  }
  const doc = await Model.findOneAndUpdate(
    {
      ...identity,
      processingStatus: { $in: ["queued", "processing", "failed"] },
      processingAttempts: { $lt: attempt },
    },
    {
      $set: {
        processingStartedAt: new Date(),
        processingAttempts: attempt,
        processingStatus: "processing",
        processingError: null,
      },
    },
    { returnDocument: "after" }
  );
  if (!doc) return { skipped: true };
  const current = { ...identity, processingAttempts: attempt, processingStatus: "processing" };
  try {
    let ocrPages = [];
    const text = await withFile(doc.fileKey, type, async (file) => {
      if (type === "pdf") {
        const native = await require("./nativePdf")(file);
        if (native) return native;
        const result = await extractTextWithPython(file, { requestId, ocrMode: doc.ocrMode });
        ocrPages = result.ocr_pages || [];
        return result.text;
      }
      if (type === "image") return extractTextFromImage(file);
      if (type === "video") return transcribeAudio(await extractAudio(file));
      return fs.readFile(file, "utf8");
    });
    const parts = splitIntoChunks(text);
    // Leave room for BSON array keys, text, and metadata below MongoDB's 16 MiB limit.
    const chunks = [];
    let estimatedBytes = Buffer.byteLength(text);
    for (let i = 0; i < parts.length; i += 5) {
      if (!(await Model.exists(current))) return { skipped: true };
      const batch = await Promise.all(
        parts.slice(i, i + 5).map(async (value) => ({
          text: value,
          embedding: await getEmbedding(value),
          sourceType: type,
          sourceName: doc.fileName,
        }))
      );
      for (const chunk of batch) {
        estimatedBytes += chunk.embedding.length * 15 + Buffer.byteLength(chunk.text) + 1024;
        if (estimatedBytes > 15 * 1024 ** 2) throw new UnrecoverableError("Document too large to index");
        chunks.push(chunk);
      }
    }
    const field = type === "video" ? "transcript" : type === "note" ? "text" : "extractedText";
    const result = await Model.updateOne(current, {
      $set: {
        [field]: text,
        chunks,
        ...(type === "pdf" && { ocrPages, chunkCount: chunks.length, embeddingDimensions: chunks[0]?.embedding.length }),
        processingStatus: "completed",
        processedAt: new Date(),
        failedAt: null,
      },
    });
    return { skipped: !result.matchedCount };
  } catch (error) {
    console.error(JSON.stringify({event: "index.failed", requestId, type: error.name, code: error.code, status: error.status || error.upstreamStatus || error.$metadata?.httpStatusCode}));
    const terminal = last || attempt >= max || error instanceof UnrecoverableError;
    await Model.updateOne(current, {
      $set: {
        processingStatus: terminal ? "failed" : "queued",
        processingError: terminal ? (error.message === "No readable PDF text" ? error.message : "Processing failed") : null,
        failedAt: terminal ? new Date() : null,
      },
    });
    if (terminal) throw new UnrecoverableError("Processing failed");
    throw new Error("Asset processing failed");
  }
}
module.exports = { processAsset };
