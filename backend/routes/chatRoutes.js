const express = require("express");
const router = express.Router();

const {
  askQuestion,
  getConversationHistory,
  getChatList,
  deleteChat,
} = require("../controllers/chatController");

const authMiddleware = require("../middleware/authMiddleware");

const { upload: receive } = require("../middleware/upload");

const { validateChat } = require("../middleware/validationMiddleware");
const { enqueue } = require("../services/assets");
const { chatModels } = require("../services/chatModels");
const { readPassage } = require("../services/citations");
router.get("/models", authMiddleware, (_req, res) => res.json(chatModels()));
router.get("/sources/:type/:id/:index/:digest", authMiddleware, readPassage);
router.post("/ask", authMiddleware, validateChat, askQuestion);

router.get("/history/:sessionId", authMiddleware, getConversationHistory);

router.get("/list", authMiddleware, getChatList);

router.post("/image", authMiddleware, receive("image", enqueue("chatImage")));

router.delete("/:sessionId", authMiddleware, deleteChat);

router.post("/pdf", authMiddleware, receive("pdf", enqueue("pdf")));

module.exports = router;
