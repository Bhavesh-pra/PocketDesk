const mongoose = require("mongoose");

const pdfSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },

  sessionId: String,
  fileName: {
    type: String,
    required: true,
  },

  filePath: {
    type: String,
    required: true,
  },

  fileKey: {
    type: String,
  },

  mimeType: {
    type: String,
  },

  extractedText: {
    type: String,
  },

  processingStatus: {
    type: String,
    enum: ["queued", "processing", "completed", "failed"],
    default: "completed",
    index: true,
  },

  processingError: {
    type: String,
  },

  processingAttempts: {
    type: Number,
    default: 0,
  },

  processingStartedAt: {
    type: Date,
  },

  processedAt: {
    type: Date,
  },

  failedAt: {
    type: Date,
  },

  ocrMode: String,
  ocrPages: { type: [Number], default: undefined },
  chunkCount: Number,
  embeddingDimensions: Number,
  chunks: [
    {
      text: String,
      embedding: [Number],
      sourceType: String,
      sourceName: String,
    },
  ],

  size: {
    type: Number,
    default: 0,
  },
  uploadedAt: {
    type: Date,
    default: Date.now,
  },
});

pdfSchema.index({ userId: 1 });

module.exports = mongoose.model("Pdf", pdfSchema);
