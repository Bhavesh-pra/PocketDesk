function chatModels() {
  const openai = (process.env.AI_PROVIDER || "openai") === "openai";
  const primary = openai ? process.env.OPENAI_CHAT_MODEL || "gpt-4o-mini"
    : process.env.OLLAMA_MODEL || "tinyllama";
  const extra = openai ? process.env.OPENAI_CHAT_MODELS ?? "gpt-4.1-mini"
    : process.env.OLLAMA_CHAT_MODELS || "";
  return [...new Set([primary, ...extra.split(",").map(s => s.trim()).filter(Boolean)])];
}

function resolveModel(requested) {
  const models = chatModels();
  if (requested === undefined) return models[0];
  return models.includes(requested) ? requested : null;
}

module.exports = { chatModels, resolveModel };
