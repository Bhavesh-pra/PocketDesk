const { Worker, workerData, parentPort, isMainThread } = require("node:worker_threads");

// Keep PDFium and its WASM heap out of the API event loop.
async function readPages(file) {
  const { PDFiumLibrary } = require("@hyzyla/pdfium");
  const lib = await PDFiumLibrary.init();
  let doc;
  try {
    doc = await lib.loadDocument(await require("node:fs/promises").readFile(file));
    if (doc.getPageCount() > (Number(process.env.MAX_PAGES) || 300)) return null;
    const pages = [];
    let length = 0;
    for (const page of doc.pages()) {
      try {
        const text = page.getText().trim();
        // Mixed and scanned PDFs need the OCR service.
        if (text.length < 30) return null;
        length += text.length;
        if (length > 1000000) throw new Error("PDF text limit");
        pages.push(text);
      } finally {
        page.close();
      }
    }
    return pages.join("\n");
  } finally {
    doc?.destroy();
    lib.destroy();
  }
}

if (!isMainThread && workerData?.nativePdf) {
  readPages(workerData.nativePdf).then(text => parentPort.postMessage(text));
}

module.exports = function nativePdf(file) {
  return new Promise((resolve) => {
    const worker = new Worker(__filename, { workerData: { nativePdf: file } });
    const timer = setTimeout(() => worker.terminate(), 30000);
    worker.once("message", resolve);
    worker.once("error", () => resolve(null));
    worker.once("exit", () => {
      clearTimeout(timer);
      resolve(null);
    });
  });
};
