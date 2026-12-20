const { createWorker } = require("tesseract.js");

async function extractTextFromImage(path) {
  const worker = await createWorker("eng", undefined, {
    langPath: require("@tesseract.js-data/eng").langPath,
    cacheMethod: "none",
    // recognize() rejects on errors. Avoid a second uncaught worker exception.
    errorHandler: () => {},
  });
  try {
    const { data } = await worker.recognize(path);
    return data.text;
  } finally {
    await worker.terminate();
  }
}
module.exports = { extractTextFromImage };
