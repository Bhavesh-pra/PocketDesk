const VectorCache = require("../models/vectorCache");
const { createHash } = require("node:crypto");
const { getEmbedding, validVector, provider, embeddingModel } = require("./embeddingService");

async function getCachedEmbedding(text) {
  const question = createHash("sha256")
    .update(JSON.stringify([provider, embeddingModel, text]))
    .digest("hex");
  const cached = await VectorCache.findOne({ question });
  if (validVector(cached?.embedding)) return cached.embedding;
  const embedding = await getEmbedding(text);
  if (!validVector(embedding)) throw new Error("Invalid embedding");
  try {
    await VectorCache.updateOne({ question }, { $set: { embedding } }, { upsert: true });
  } catch (error) {
    if (error.code !== 11000) throw error;
  }
  return embedding;
}

module.exports = { getCachedEmbedding };
