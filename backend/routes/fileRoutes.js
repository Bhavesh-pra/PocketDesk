const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");
const Pdf = require("../models/pdf");
const Image = require("../models/image");
const Video = require("../models/video");
const { createSignedGetUrl } = require("../services/r2StorageService");

const models = {
  note: require("../models/note"),
  pdf: Pdf,
  image: Image,
  video: Video,
};

router.get(
  "/jobs/:id",
  authMiddleware,
  require("../middleware/validationMiddleware").validateObjectId("id"),
  require("../services/assets").status
);
router.get(
  "/:type/:id",
  authMiddleware,
  require("../middleware/validationMiddleware").validateObjectId("id"),
  async (req, res) => {
    try {
      const { type, id } = req.params;
      const Model = Object.hasOwn(models, type) && models[type];

      if (!Model) {
        return res.status(404).json({ message: "Unsupported file type" });
      }

      const doc = await Model.findOne({
        _id: id,
        userId: req.userId,
      }).select("fileKey");

      if (!doc || !doc.fileKey) {
        return res.status(404).json({ message: "File not found" });
      }

      const signedUrl = await createSignedGetUrl(doc.fileKey, 60 * 10);
      res.set("Cache-Control", "private, no-store");
      if (req.query.format === "json") return res.json({ url: signedUrl });
      return res.redirect(signedUrl);
    } catch (err) {
      console.error(
        JSON.stringify({ event: "request.failed", requestId: req.requestId, type: err?.name })
      );
      return res.status(500).json({ message: "Failed to load file" });
    }
  }
);

module.exports = router;
