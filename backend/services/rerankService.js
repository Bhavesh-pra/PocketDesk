const { askAI } = require("./aiService");

const rerankChunks = async (question, chunks) => {
  const limit = Number(process.env.CHAT_TOP_K) || 5;
  const fallback = chunks.slice(0, limit);
  if (process.env.CHAT_RERANK !== "true" || chunks.length <= limit) return fallback;
  const prompt = `
You are a relevance ranking system.

Question:
${question}

Below are document passages.

Select the ${limit} passages that are most relevant to answering the question.

Return only the numbers of the best passages.

Passages:

${chunks
  .map(
    (c, i) => `
${i + 1}.
${c.text.substring(0, 500)}
`
  )
  .join("\n")}

Answer format example:
1,4,7,10,12
`;

  const response = (await askAI("", prompt).catch(() => "")) || "";

  const numbers = response.match(/\d+/g)?.map((n) => parseInt(n) - 1) || [];

  const ranked = [...new Set(numbers)]
    .map((i) => chunks[i])
    .filter(Boolean)
    .slice(0, limit);
  return ranked.length ? ranked : fallback;
};

module.exports = { rerankChunks };
