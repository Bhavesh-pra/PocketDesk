const { enqueue, remove, models } = require("../services/assets");
const { createSignedGetUrl } = require("../services/r2StorageService");
async function getImages(req, res) {
  const images = await models.image
    .find({ userId: req.userId, albumId: req.params.albumId })
    .select("fileName fileKey createdAt processingStatus")
    .lean();
  res.set("Cache-Control", "private, no-store");
  res.json(
    await Promise.all(
      images.map(async ({ fileKey, ...image }) => ({
        ...image,
        filePath: fileKey ? await createSignedGetUrl(fileKey) : null,
      }))
    )
  );
}
module.exports = { uploadImage: enqueue("image"), deleteImage: remove("image"), getImages };
