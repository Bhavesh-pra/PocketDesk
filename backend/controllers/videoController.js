const Video = require("../models/video");
const VideoNote = require("../models/videoNote");
const { enqueue, remove } = require("../services/assets");
const uploadVideo = enqueue("video");
const deleteVideo = remove("video");
function validUrl(value) {
  if (typeof value !== "string" || value.length > 2048 || !URL.canParse(value)) return false;
  const url = new URL(value);
  return (
    ["http:", "https:"].includes(url.protocol) &&
    ["www.youtube.com", "m.youtube.com", "youtube.com", "youtu.be"].includes(url.hostname)
  );
}

const getVideos = async (req, res) => {
  try {
    const videos = await Video.find({ userId: req.userId })
      .select("-chunks -transcript")
      .sort({ createdAt: -1 });

    res.json(videos);
  } catch (err) {
    console.error(
      JSON.stringify({ event: "request.failed", requestId: req.requestId, type: err?.name })
    );
    res.status(500).json({ message: "Failed to fetch videos" });
  }
};

// =====================
// DELETE VIDEO
// =====================
const getVideoNote = async (req, res) => {
  try {
    const { videoUrl } = req.query;

    if (!validUrl(videoUrl)) {
      return res.status(400).json({ message: "videoUrl required" });
    }

    const note = await VideoNote.findOne({
      userId: req.userId,
      videoUrl,
    });

    res.json({
      content: note ? note.content : "",
      videoTitle: note?.videoTitle || "",
    });
  } catch (err) {
    console.error(
      JSON.stringify({ event: "request.failed", requestId: req.requestId, type: err?.name })
    );
    res.status(500).json({ message: "Failed to fetch note" });
  }
};

// =====================
// YOUTUBE NOTE - SAVE (upsert)
// =====================
const saveVideoNote = async (req, res) => {
  try {
    const { videoUrl, content, videoTitle } = req.body;

    if (!validUrl(videoUrl)) {
      return res.status(400).json({ message: "videoUrl required" });
    }

    if (
      typeof content !== "string" ||
      content.length > 50000 ||
      (videoTitle !== undefined && (typeof videoTitle !== "string" || videoTitle.length > 300))
    )
      return res.status(400).json({ message: "Invalid video note" });
    const note = await VideoNote.findOneAndUpdate(
      { userId: req.userId, videoUrl },
      { content, videoTitle, updatedAt: new Date() },
      { upsert: true, new: true }
    );

    res.json({ message: "Note saved", note });
  } catch (err) {
    console.error(
      JSON.stringify({ event: "request.failed", requestId: req.requestId, type: err?.name })
    );
    res.status(500).json({ message: "Failed to save note" });
  }
};

module.exports = {
  uploadVideo,
  getVideos,
  deleteVideo,
  getVideoNote,
  saveVideoNote,
};
