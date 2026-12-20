const multer = require("multer");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");

const formats = {
  pdf: { ".pdf": ["application/pdf", "application/x-pdf"] },
  image: {
    ".jpg": ["image/jpeg"],
    ".jpeg": ["image/jpeg"],
    ".png": ["image/png"],
    ".webp": ["image/webp"],
  },
  video: { ".mp4": ["video/mp4"], ".mov": ["video/quicktime"], ".webm": ["video/webm"] },
  note: { ".txt": ["text/plain"], ".md": ["text/markdown", "text/plain", "application/octet-stream"] },
};

function validSignature(type, bytes) {
  const hex = bytes.toString("hex");
  const tag = bytes.toString("ascii", 4, 8);
  switch (type) {
    case "pdf":
      return hex.startsWith("255044462d");
    case "image":
      return (
        hex.startsWith("89504e470d0a1a0a") ||
        hex.startsWith("ffd8ff") ||
        (hex.startsWith("52494646") && bytes.toString("ascii", 8, 12) === "WEBP")
      );
    case "video":
      return tag === "ftyp" || hex.startsWith("1a45dfa3");
    case "note":
      try {
        return !bytes.includes(0) && !!new TextDecoder("utf8", { fatal: true }).decode(bytes).trim();
      } catch {
        return false;
      }
    default:
      return false;
  }
}

function upload(type, handler) {
  const parse = multer({
    dest: os.tmpdir(),
    limits: {
      files: 1,
      fields: 4,
      fieldSize: 40000,
      fileSize: ({ note: 0.5, image: 10 }[type] || 50) * 1024 ** 2,
    },
    fileFilter(req, file, cb) {
      const allowed = formats[type][path.extname(file.originalname).toLowerCase()];
      cb(null, !!allowed?.includes(file.mimetype) && file.originalname.length <= 255);
    },
  }).single(type);
  return [
    parse,
    async (req, res) => {
      if (!req.file) return res.status(400).json({ error: "Missing or unsupported file" });
      try {
        const file = await fs.open(req.file.path);
        try {
          const bytes = Buffer.alloc(Math.min(req.file.size, type === "note" ? Infinity : 16));
          const { bytesRead } = await file.read(bytes);
          if (bytesRead !== bytes.length || !validSignature(type, bytes))
            return res.status(400).json({ error: "Invalid file content" });
        } finally {
          await file.close();
        }
        await handler(req, res);
      } finally {
        await fs.rm(req.file.path, { force: true });
      }
    },
  ];
}
module.exports = { upload, validSignature };
