const axios = require("axios");
const OpenAI = require("openai");

const provider = process.env.AI_PROVIDER || "openai";
const ollamaBaseUrl = process.env.OLLAMA_BASE_URL || "http://localhost:11434";
const embeddingModel =
  provider === "ollama"
    ? process.env.OLLAMA_EMBEDDING_MODEL || "nomic-embed-text"
    : process.env.OPENAI_EMBEDDING_MODEL || "text-embedding-3-small";

let client;
const openai = () =>
  (client ??= new OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
    timeout: 30000,
    maxRetries: 2,
  }));

const getEmbeddingFromOpenAI = async (text) => {
  const response = await openai().embeddings.create({
    model: embeddingModel,
    input: text,
  });

  return response.data?.[0]?.embedding || [];
};

const getEmbeddingFromOllama = async (text) => {
  const response = await axios.post(
    `${ollamaBaseUrl}/api/embeddings`,
    {
      model: embeddingModel,
      prompt: text,
    },
    { timeout: 30000 }
  );

  return response.data?.embedding || [];
};

const validVector = (v) => Array.isArray(v) && v.every(Number.isFinite) && v.some((n) => n !== 0);

async function getEmbedding(text) {
  if (!text?.trim()) throw new Error("Missing embedding input");
  const vector = await (provider === "openai" ? getEmbeddingFromOpenAI : getEmbeddingFromOllama)(text);
  if (!validVector(vector)) throw new Error("Invalid embedding");
  return vector;
}

module.exports = { getEmbedding, validVector, embeddingModel, provider };
