const mongoose = require("mongoose");

const noteSchema = new mongoose.Schema({
  userId: {
    index: true,
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
  },

  sessionId: String,
  processingStatus: String,
  processingAttempts: { type: Number, default: 0 },
  processingStartedAt: Date,
  processingError: String,
  fileName: String,

  filePath: String,
  fileKey: String,
  mimeType: String,

  text: String,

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

  createdAt: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model("Note", noteSchema);
