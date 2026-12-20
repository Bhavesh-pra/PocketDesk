const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");
const { upload: receive } = require("../middleware/upload");
const { validateObjectId: valid } = require("../middleware/validationMiddleware");
const { enqueue, remove } = require("../services/assets");
router.post("/upload", authMiddleware, receive("note", enqueue("note")));
router.get("/list", authMiddleware, async (req, res) => {
  const notes = await require("../models/note")
    .find({ userId: req.userId })
    .select("fileName size processingStatus createdAt")
    .sort({ createdAt: -1 })
    .lean();
  res.json(notes);
});
router.delete("/:id", authMiddleware, valid("id"), remove("note"));
module.exports = router;
