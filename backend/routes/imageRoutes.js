const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");

const { upload: receive } = require("../middleware/upload");
const { validateObjectId: valid } = require("../middleware/validationMiddleware");
const { uploadImage: upload, getImages, deleteImage } = require("../controllers/imageController");

router.post("/upload/:albumId", authMiddleware, valid("albumId"), receive("image", upload));

router.get("/list/:albumId", authMiddleware, valid("albumId"), getImages);

router.delete("/:id", authMiddleware, valid("id"), deleteImage);

module.exports = router;
