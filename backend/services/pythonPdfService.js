const fs = require("fs");
const path = require("path");
const axios = require("axios");
const FormData = require("form-data");
/**
 * Extract text from a PDF file by sending it as a stream to the Python PDFium service.
 *
 * @param {string} filePath - Absolute path to the local PDF file on disk.
 * @returns {Promise<{text: string, pages: number, ocr_pages: number[], native_text_pages: number, processing_time_seconds: number, diagnostics: object}>}
 */
const extractTextWithPython = async (filePath, options = {}) => {
  if (!filePath || !fs.existsSync(filePath)) {
    throw new Error(`PDF file not found at path: ${filePath}`);
  }

  const pythonServiceUrl = process.env.PYTHON_SERVICE_URL || "http://localhost:8000";
  const pythonServiceToken = process.env.PYTHON_SERVICE_TOKEN;
  const endpoint = pythonServiceUrl.replace(/\/$/, "") + (options.image ? "/process/image" : "/process/pdf");

  const requestId = options.requestId || "unknown";
  const pythonTimeout = Number(process.env.PYTHON_SERVICE_TIMEOUT_MS) || 120000;
  try {
    const fileName = path.basename(filePath);
    const form = new FormData();
    const authHeader = pythonServiceToken ? { "X-Python-Service-Token": pythonServiceToken } : {};

    form.append("ocr_mode", options.ocrMode || "eng");
    form.append("file", fs.createReadStream(filePath), {
      filename: fileName,
      contentType: options.image ? "application/octet-stream" : "application/pdf",
    });

    const response = await axios.post(endpoint, form, {
      headers: {
        ...form.getHeaders(),
        ...authHeader,
      },
      timeout: pythonTimeout,
    });
    if (options.image && typeof response.data?.text === "string") return response.data;
    return _processResponse(response.data, requestId);
  } catch (error) {
    if (error.response) {
      const detail =
        error.response.data?.details || error.response.data?.error || error.response.statusText;
      console.error(
        JSON.stringify({
          event: "pdf.python.request.failed",
          requestId,
          upstreamStatus: error.response.status,
          type: error.name,
        })
      );
      const wrappedError = new Error(`Python PDF service error (${error.response.status}): ${detail}`);
      wrappedError.upstreamStatus = error.response.status;
      wrappedError.upstreamDetail = String(detail).slice(0, 500);
      throw wrappedError;
    } else if (error.code === "ECONNREFUSED") {
      console.error(
        JSON.stringify({ event: "pdf.python.request.failed", requestId, code: error.code, endpoint })
      );
      throw new Error(`Python PDF processing service is unreachable at ${pythonServiceUrl}`);
    } else if (error.code === "ETIMEDOUT" || error.code === "ECONNABORTED") {
      console.error(
        JSON.stringify({ event: "pdf.python.request.failed", requestId, code: error.code, endpoint })
      );
      throw new Error("Python PDF processing service request timed out after " + pythonTimeout + " ms");
    } else {
      console.error(
        JSON.stringify({
          event: "pdf.python.request.failed",
          requestId,
          code: error.code || "UNKNOWN",
          type: error.name,
        })
      );
      throw error;
    }
  }
};

const _processResponse = (data, requestId = "unknown") => {
  if (!data || data.success === false || typeof data.text !== "string") {
    const errMsg = data?.error || data?.details || "Failed to extract text from PDF";
    throw new Error(`Python PDF service processing error: ${errMsg}`);
  }

  // The per-page OCR threshold is not a minimum document length.
  if (data.diagnostics?.tesseract_available === false && data.diagnostics.pages_with_no_text) {
    throw new Error("OCR unavailable for scanned pages");
  }
  if (!data.text.trim()) {
    throw new (require("bullmq").UnrecoverableError)("No readable PDF text");
  }

  console.log(
    JSON.stringify({
      event: "pdf.python.request.completed",
      requestId,
      pages: data.pages,
      ocrPages: data.ocr_pages?.length || 0,
      textChars: data.text.length,
      processingTimeSeconds: data.processing_time_seconds,
    })
  );

  return data;
};

module.exports = {
  extractTextWithPython,
};
