const mongoose = require("mongoose");

const videoSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },

  processingStatus: String,
  processingAttempts: { type: Number, default: 0 },
  processingStartedAt: Date,
  processingError: String,
  fileName: String,

  filePath: String,

  fileKey: String,

  mimeType: String,

  transcript: String,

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

videoSchema.index({ userId: 1 });

module.exports = mongoose.model("Video", videoSchema);
