const { createHash } = require("node:crypto");
const types = ["pdf", "note", "image", "video"];
const fingerprint = text => createHash("sha256").update(text).digest("hex");

async function recentPassages(sessionId, userId) {
  if (!sessionId) return [];
  const groups = await Promise.all(["pdf", "note"].map(async sourceType => {
    const doc = await require("../models/" + sourceType)
      .findOne({ sessionId, userId, "chunks.0": { $exists: true } })
      .sort({ _id: -1 })
      .select({ fileName: 1, chunks: { $slice: 4 } })
      .lean();
    return (doc?.chunks || []).map(({ text }, chunkIndex) => ({
      sourceId: doc._id, sourceName: doc.fileName, sourceType, chunkIndex, text,
    }));
  }));
  return groups.flat();
}

function buildEvidence(recent, ranked) {
  const sources = [];
  const seen = new Set();
  let context = "";
  function append(chunks, budget) {
    for (const { sourceId, sourceName, sourceType, chunkIndex, text } of chunks) {
      const key = [sourceType, sourceId, chunkIndex].join(":");
      if (!types.includes(sourceType) || !text || seen.has(key)) continue;
      const number = sources.length + 1;
      const part = "[S" + number + "] " + JSON.stringify({ sourceType, sourceName, text }) + "\n";
      if (part.length > budget) continue;
      budget -= part.length;
      context += part;
      seen.add(key);
      sources.push({ number, sourceId, sourceName, sourceType, chunkIndex, digest: fingerprint(text) });
    }
  }
  append(recent, 4000);
  append(ranked, Number(process.env.CHAT_CONTEXT_CHARS) || 8000);
  return { context, sources };
}

function citedAnswer(answer, available) {
  const used = new Set();
  const content = answer.replace(/\[S(\d+)\]/gi, (_, id) => {
    const number = Number(id);
    if (!available[number - 1]) return "[source unavailable]";
    used.add(number);
    return "[S" + number + "]";
  });
  return { content, sources: available.filter(s => used.has(s.number)) };
}

async function readPassage(req, res) {
  const { type, id, index, digest } = req.params;
  res.set("Cache-Control", "private, no-store");
  if (!types.includes(type) || !/^[a-f\d]{24}$/i.test(id) ||
      !/^\d{1,7}$/.test(index) || !/^[a-f\d]{64}$/.test(digest)) return res.sendStatus(400);
  const doc = await require("../models/" + type)
    .findOne({ _id: id, userId: req.userId })
    .select({ fileName: 1, chunks: { $slice: [Number(index), 1] } }).lean();
  const text = doc?.chunks?.[0]?.text;
  if (!text || fingerprint(text) !== digest) return res.sendStatus(404);
  return res.json({ text });
}

module.exports = { recentPassages, buildEvidence, citedAnswer, readPassage };
