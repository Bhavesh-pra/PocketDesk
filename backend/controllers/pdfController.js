const Pdf = require("../models/pdf");

const { enqueue, remove } = require("../services/assets");
const errorResponse = (res, status, message) => {
  return res.status(status).json({
    error: message,
    requestId: res.getHeader("X-Request-Id"),
  });
};

const uploadPdf = enqueue("pdf");
const deletePdf = remove("pdf");
const getAllPdfs = async (req, res) => {
  try {
    const pdfs = await Pdf.find({ userId: req.userId })
      .select("fileName filePath size uploadedAt processingStatus processingError")
      .sort({ uploadedAt: -1 })
      .lean();
    res.json(pdfs);
  } catch (error) {
    console.error(
      JSON.stringify({ event: "pdf.list.failed", requestId: req.requestId, error: error?.name })
    );
    errorResponse(res, 500, "Fetch failed");
  }
};

const getPdfStatus = async (req, res) => {
  try {
    const pdf = await Pdf.findOne({ _id: req.params.id, userId: req.userId }).select(
      "fileName processingStatus processingError processingAttempts ocrMode ocrPages chunkCount embeddingDimensions processingStartedAt processedAt uploadedAt"
    );

    if (!pdf) return errorResponse(res, 404, "PDF not found");
    res.json(pdf);
  } catch (error) {
    console.error(
      JSON.stringify({ event: "pdf.status.failed", requestId: req.requestId, error: error?.name })
    );
    errorResponse(res, 500, "Status fetch failed");
  }
};

module.exports = {
  uploadPdf,
  getAllPdfs,
  getPdfStatus,
  deletePdf,
};
