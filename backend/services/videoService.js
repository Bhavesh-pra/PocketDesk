const ffmpeg = require("fluent-ffmpeg");

const extractAudio = (videoPath) => {
  return new Promise((resolve, reject) => {
    const audioPath = videoPath.replace(/\.[^/.]+$/, "") + ".mp3";

    ffmpeg(videoPath, { timeout: 120 })
      .inputOptions(["-protocol_whitelist file,pipe"])
      .outputOptions(["-fs 24500000"])
      .audioBitrate("96k")
      .noVideo()
      .audioCodec("libmp3lame")
      .save(audioPath)
      .on("end", () => resolve(audioPath))
      .on("error", reject);
  });
};

module.exports = { extractAudio };
