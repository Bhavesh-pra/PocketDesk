const express = require("express");
const router = express.Router();
const authMiddleware = require("../middleware/authMiddleware");
const { upload: receive } = require("../middleware/upload");
const { validateObjectId: valid } = require("../middleware/validationMiddleware");
const {
  uploadVideo,
  getVideos,
  deleteVideo,
  getVideoNote,
  saveVideoNote,
} = require("../controllers/videoController");

router.post("/upload", authMiddleware, receive("video", uploadVideo));
router.get("/list", authMiddleware, getVideos);
router.delete("/:id", authMiddleware, valid("id"), deleteVideo);
router.get("/note", authMiddleware, getVideoNote);
router.post("/note", authMiddleware, saveVideoNote);

module.exports = router;
