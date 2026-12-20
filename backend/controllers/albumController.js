const Album = require("../models/album");

// CREATE ALBUM
const createAlbum = async (req, res) => {
  try {
    const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";

    if (!name || name.length > 100) {
      return res.status(400).json({
        message: "Album name required",
      });
    }

    const album = await Album.create({
      userId: req.userId,
      name,
    });

    res.json(album);
  } catch (err) {
    console.error(
      JSON.stringify({ event: "request.failed", requestId: req.requestId, type: err?.name })
    );

    res.status(500).json({
      message: "Create album failed",
    });
  }
};

// GET USER ALBUMS
const getAlbums = async (req, res) => {
  try {
    const albums = await Album.find({
      userId: req.userId,
    }).sort({ createdAt: -1 });

    res.json(albums);
  } catch (err) {
    res.status(500).json({
      message: "Fetch albums failed",
    });
  }
};

// DELETE ALBUM
const deleteAlbum = async (req, res) => {
  try {
    const album = await Album.findOneAndDelete({
      _id: req.params.id,
      userId: req.userId,
    });

    if (!album) {
      return res.status(404).json({
        message: "Album not found",
      });
    }

    const { models, cleanup } = require("../services/assets");
    const filter = { albumId: album._id, userId: req.userId };
    for await (const image of models.image.find(filter).select("fileKey").cursor()) {
      await models.image.deleteOne({ ...filter, _id: image._id });
      await cleanup(image.fileKey);
    }

    res.json({
      message: "Album deleted",
    });
  } catch (err) {
    res.status(500).json({
      message: "Delete album failed",
    });
  }
};

module.exports = {
  createAlbum,
  getAlbums,
  deleteAlbum,
};
