const { createReadStream } = require("node:fs");
const { Types } = require("mongoose");
const { isR2Configured, uploadObject, buildObjectKey, deleteObject } = require("./r2StorageService");
const queue = require("../queues/pdfQueue");
const Album = require("../models/album");
const models = {
  pdf: require("../models/pdf"),
  note: require("../models/note"),
  image: require("../models/image"),
  video: require("../models/video"),
};

async function cleanup(key) {
  if (!key) return;
  try {
    await deleteObject(key);
  } catch (error) {
    if (!queue) throw error;
    await queue.add("cleanup", { key }, { attempts: 8 });
  }
}

const { resolveModel } = require("./chatModels");
const enqueue = (type) => async (req, res) => {
  if (!queue) return res.status(503).json({ error: "Processing queue unavailable" });
  if (!isR2Configured()) return res.status(503).json({ error: "Storage unavailable" });
  const { userId, file, requestId } = req;
  if (!file) return res.status(400).json({ error: "Missing file" });
  const { sessionId, question, ocrMode = "eng" } = req.body || {};
  if (!["eng", "hin", "mar", "guj", "spa", "fra", "deu", "handwriting"].includes(ocrMode))
    return res.status(400).json({ error: "Unsupported OCR mode" });
  if (sessionId !== undefined && (typeof sessionId !== "string" || sessionId.length > 128))
    return res.status(400).json({ error: "Invalid session" });
  if (
    type === "chatImage" &&
    (typeof question !== "string" || !question.trim() || question.length > 10000)
  )
    return res.status(400).json({ error: "Invalid question" });
  const model = type === "chatImage" ? resolveModel(req.body?.model) : null;
  if (type === "chatImage" && !model) return res.status(400).json({ error: "Model unavailable" });
  if (type === "video" && !process.env.OPENAI_API_KEY)
    return res.status(503).json({ error: "Video transcription requires OpenAI configuration" });
  const albumId = req.params.albumId;
  const ownsAlbum = () => Album.exists({ _id: albumId, userId });
  if (type === "image" && !(await ownsAlbum()))
    return res.status(404).json({ error: "Album not found" });

  const id = new Types.ObjectId().toString();
  const fileKey = buildObjectKey(type);
  const Model = models[type];
  let stored = false;
  try {
    await uploadObject({
      key: fileKey,
      body: createReadStream(file.path),
      size: file.size,
      contentType: file.mimetype,
    });
    stored = true;
    if (Model) {
      await Model.create({
        _id: id,
        userId,
        fileKey,
        ...(type === "pdf" && { ocrMode }),
        albumId,
        sessionId: sessionId || undefined,
        fileName: file.originalname,
        mimeType: file.mimetype,
        filePath: "api/files/" + type + "/" + id,
        size: file.size,
        processingStatus: "queued",
      });
      if (type === "image" && !(await ownsAlbum())) throw new Error("Album removed");
    }
    await queue.add(
      "process-" + type,
      {
        type,
        pdfId: id,
        userId,
        requestId,
        ...(Model ? {} : { fileKey, question, sessionId, ocrMode, model }),
      },
      { jobId: id, ...(Model ? {} : { removeOnComplete: { age: 900 }, removeOnFail: { age: 900 } }) }
    );
  } catch (error) {
    console.error(JSON.stringify({event: "upload.failed", requestId, type: error.name, code: error.code, status: error.$metadata?.httpStatusCode}));
    if (!stored && ["EPROTO", "ENOTFOUND", "ERR_TLS_CERT_ALTNAME_INVALID"].includes(error.code)) {
      return res.status(503).json({ error: "File storage connection unavailable", requestId });
    }
    if (Model) await Model.deleteOne({ _id: id, userId });
    await cleanup(fileKey);
    throw error;
  }
  res
    .status(202)
    .json({
      jobId: id,
      requestId,
      message: "Upload queued",
      [type]: { _id: id, processingStatus: "queued", fileName: file.originalname },
    });
};

const remove = (type) => async (req, res) => {
  const doc = await models[type]
    .findOneAndDelete({ _id: req.params.id, userId: req.userId })
    .select("fileKey");
  if (!doc) return res.status(404).json({ error: "File not found" });
  await cleanup(doc.fileKey);
  res.json({ message: "Deleted" });
};

async function status(req, res) {
  const job = await queue?.getJob(req.params.id);
  res.set("Cache-Control", "private, no-store");
  if (!job) {
    // Redis can lose the job before the UI finishes polling. Only expose
    // persistent status for files belonging to this authenticated account.
    for (const Model of Object.values(models)) {
      const asset = await Model.findOne({ _id: req.params.id, userId: req.userId })
        .select("processingStatus").lean();
      if (asset?.processingStatus) {
        const states = { queued: "waiting", processing: "active", failed: "failed", completed: "completed" };
        return res.json({ state: states[asset.processingStatus] || "unknown" });
      }
    }
  }
  if (!job || job.data.userId !== req.userId) return res.status(404).json({ error: "Job unavailable" });
  const state = await job.getState();
  if (state === "completed" && !job.returnvalue) {
    const completed = await queue.getJob(req.params.id);
    return res.json({ state, answer: completed?.returnvalue?.answer });
  }
  res.json({ state, answer: job.returnvalue?.answer });
}

module.exports = { models, enqueue, remove, status, cleanup };
