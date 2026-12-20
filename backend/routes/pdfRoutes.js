const express = require("express");

const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");

const { upload: receive } = require("../middleware/upload");
const { validateObjectId: valid } = require("../middleware/validationMiddleware");
const { uploadPdf, getAllPdfs, getPdfStatus, deletePdf } = require("../controllers/pdfController");

// Upload PDF

router.post("/upload", authMiddleware, receive("pdf", uploadPdf));

// Get PDFs

router.get("/all", authMiddleware, getAllPdfs);

router.get("/:id/status", authMiddleware, valid("id"), getPdfStatus);

// Delete PDF

router.delete("/:id", authMiddleware, valid("id"), deletePdf);

module.exports = router;
