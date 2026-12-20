const { getCachedEmbedding } = require("./vectorCacheService");
const sources = ["pdf", "note", "image", "video"].map((name) => require("../models/" + name));

function cosineSimilarity(a, b) {
  if (!a?.length || a.length !== b?.length) return 0;
  let dot = 0,
    x = 0,
    y = 0;
  for (let i = 0; i < a.length; ++i) {
    dot += a[i] * b[i];
    x += a[i] ** 2;
    y += b[i] ** 2;
  }
  const score = dot / (Math.sqrt(x) * Math.sqrt(y));
  return Number.isFinite(score) ? score : 0;
}

async function semanticSearch(question, userId, topK = 3) {
  const results = [];
  let vector;
  for (const Model of sources) {
    const cursor = Model.find({ userId, "chunks.0": { $exists: true } })
      .select("chunks")
      .lean()
      .cursor({ batchSize: 2 });
    for await (const doc of cursor) {
      vector ??= await getCachedEmbedding(question);
      for (const [chunkIndex, { text, embedding, sourceName, sourceType }] of doc.chunks.entries()) {
        const score = cosineSimilarity(vector, embedding);
        if (score <= 0.2) continue;
        results.push({ text, score, sourceName, sourceType, sourceId: doc._id, chunkIndex });
        results.sort((a, b) => b.score - a.score);
        if (results.length > topK) results.pop();
      }
    }
  }
  return results;
}
module.exports = { semanticSearch, cosineSimilarity };
