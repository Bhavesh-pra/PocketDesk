const OpenAI = require("openai");
const fs = require("fs");

let client;
const openai = () =>
  (client ??= new OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
    timeout: 120000,
  }));

const transcribeAudio = async (audioPath) => {
  if ((await fs.promises.stat(audioPath)).size >= 24000000) throw new Error("Audio too large");
  const response = await openai().audio.transcriptions.create({
    file: fs.createReadStream(audioPath),
    model: process.env.OPENAI_TRANSCRIPTION_MODEL || "whisper-1",
  });

  return response.text;
};

module.exports = { transcribeAudio };
