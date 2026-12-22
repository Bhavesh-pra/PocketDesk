const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const mongoSanitize = require("express-mongo-sanitize");
const rateLimit = require("express-rate-limit");

if (require.main === module) require("dotenv").config();

const { validateEnv } = require("./config/env");
validateEnv({ service: "api" });

const connectDB = require("./config/db");

const { getRedisStatus, closeRedisConnections } = require("./config/redis");

const authRoutes = require("./routes/authRoutes");

// Worker separation: API process only runs embedded workers in development
// when explicitly requested or by default in non-production environments.
const shouldStartWorkers =
  process.env.START_WORKER === "true" ||
  (process.env.NODE_ENV !== "production" && process.env.START_WORKER !== "false");

let reminderWorker = null;
let pdfWorker = null;

const app = express();
const requestContext = require("./middleware/requestContext");
app.use(requestContext);
app.set("trust proxy", Number(process.env.TRUST_PROXY_HOPS ?? (process.env.RENDER ? 1 : 0)));
const getAllowedOrigins = () => {
  const configuredOrigins = [process.env.FRONTEND_URL, process.env.CORS_ALLOWED_ORIGINS]
    .filter(Boolean)
    .flatMap((origins) => origins.split(","))
    .map((origin) => origin.trim())
    .filter(Boolean);

  return [
    ...(process.env.NODE_ENV === "production" ? [] : ["http://localhost:5173", "http://localhost:5174"]),

    ...configuredOrigins,
  ];
};

app.use(
  cors({
    origin: function (origin, callback) {
      const allowedOrigins = getAllowedOrigins();

      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error("Not allowed by CORS"));
      }
    },
    methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: true,
  })
);

app.use(
  helmet({
    crossOriginResourcePolicy: false,
  })
);

const { RedisStore } = require("rate-limit-redis");
const redis = process.env.REDIS_URL && require("./config/redis").createRedisConnection("limits");
const sharedStore = (name) =>
  redis
    ? {
        store: new RedisStore({
          prefix: "limit:" + name + ":",
          sendCommand: (...args) => redis.call(...args),
        }),
      }
    : {};

const globalLimiter = rateLimit({
  ...sharedStore("global"),
  windowMs: 15 * 60 * 1000,
  max: 500,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many requests, please try again later" },
});

const authLimiter = rateLimit({
  ...sharedStore("auth"),
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many authentication attempts, please try again later" },
});

const loginLimiter = rateLimit({
  ...sharedStore("login"),
  windowMs: 15 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many login attempts, please try again later" },
});

app.use("/api", (req, res, next) => {
  if (["/health", "/health/live", "/health/ready"].includes(req.path)) return next();
  if (redis && redis.status !== "ready")
    return res.status(503).json({ error: "Rate limiting unavailable" });
  return globalLimiter(req, res, next);
});
app.use(["/api/auth/signup", "/api/auth/forgot-password"], authLimiter);
app.use(
  ["/api/auth/refresh", "/api/auth/logout"],
  rateLimit({ ...sharedStore("session"), windowMs: 900000, limit: 100 })
);
app.use("/api/auth/reset-password", authLimiter);
app.use("/api/auth/login", loginLimiter);
app.use("/api/auth/oauth", rateLimit({
  ...sharedStore("oauth"), windowMs: 900000, limit: 30,
}));

app.use(express.json({ limit: "10mb" }));

const cookieParser = require("cookie-parser");
app.use(cookieParser());

app.use((req, res, next) => {
  if (req.body) mongoSanitize.sanitize(req.body, { replaceWith: "_" });
  if (req.query) mongoSanitize.sanitize(req.query, { replaceWith: "_" });
  if (req.params) mongoSanitize.sanitize(req.params, { replaceWith: "_" });
  next();
});

app.get("/api/health/live", (req, res) => {
  res.json({ status: "alive", timestamp: new Date().toISOString() });
});

app.get("/api/health", (req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

app.get("/api/health/ready", async (req, res) => {
  try {
    const mongoose = require("mongoose");
    const databaseReady = mongoose.connection.readyState === 1;
    const redis = getRedisStatus();
    const redisRequired = process.env.NODE_ENV === "production" || process.env.REQUIRE_REDIS === "true";
    const ready =
      databaseReady &&
      (!redisRequired ? !redis.configured || redis.ready : redis.configured && redis.ready);

    const payload = {
      assetWorker: pdfWorker?.isRunning() || false,
      status: ready ? "ready" : "not ready",
      database: databaseReady ? "connected" : "disconnected",
      redis: { configured: redis.configured, ready: redis.ready, connections: redis.connections },
    };

    if (ready) {
      res.json(payload);
    } else {
      res.status(503).json(payload);
    }
  } catch (err) {
    res.status(503).json({ status: "error" });
  }
});

const albumRoutes = require("./routes/albumRoutes");
app.use("/api/albums", albumRoutes);

const imageRoutes = require("./routes/imageRoutes");
app.use("/api/images", imageRoutes);

const fileRoutes = require("./routes/fileRoutes");
app.use("/api/files", fileRoutes);

const todoRoutes = require("./routes/todoRoutes");
app.use("/api/todo", todoRoutes);

const chatRoutes = require("./routes/chatRoutes");
app.use("/api/chat", chatRoutes);

const pdfRoutes = require("./routes/pdfRoutes");
app.use("/api/pdf", pdfRoutes);

const adminRoutes = require("./routes/adminRoutes");
app.use("/api/admin", adminRoutes);

app.use("/api/auth", authRoutes);

const contactRoutes = require("./routes/contactRoutes");
app.use("/api/contact", contactRoutes);

const subscriberRoutes = require("./routes/subscriberRoutes");
app.use("/api/subscribe", subscriberRoutes);

const noteRoutes = require("./routes/noteRoutes");
app.use("/api/notes", noteRoutes);

const videoRoutes = require("./routes/videoRoutes");
app.use("/api/video", videoRoutes);

const searchRoutes = require("./routes/searchRoutes");
app.use("/api/search", searchRoutes);

app.get("/", (req, res) => {
  res.json({
    name: "PocketDesk API",
    status: "running",
    version: "1.0.0",
  });
});

app.use((req, res) => res.status(404).json({ error: "Not found" }));
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  if (err.name === "MulterError" || err.status === 413 || err.status === 400) {
    return res
      .status(err.code === "LIMIT_FILE_SIZE" || err.status === 413 ? 413 : 400)
      .json({ error: "Invalid or oversized upload or request" });
  }
  console.error(JSON.stringify({ event: "request.failed", requestId: req.requestId, type: err.name }));
  if (err.message === "Not allowed by CORS") {
    return res.status(403).json({ error: "CORS not allowed" });
  }
  res.status(500).json({ error: "Internal server error" });
});

const PORT = process.env.PORT || 5000;

let server;
async function startServer() {
  await connectDB();
  if (shouldStartWorkers) {
    reminderWorker = require("./workers/reminderWorker");
    pdfWorker = require("./workers/pdfWorker");
  }
  server = app.listen(PORT, () => console.log("API listening", PORT));
  return server;
}

let shuttingDown = false;
const shutdown = async (signal) => {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(JSON.stringify({ event: "shutdown.started", signal }));
  const forceExit = setTimeout(() => {
    console.error(JSON.stringify({ event: "shutdown.forced_timeout" }));
    process.exit(1);
  }, 15000);
  forceExit.unref();

  const workerCloses = [];
  if (reminderWorker && typeof reminderWorker.close === "function")
    workerCloses.push(reminderWorker.close());
  if (pdfWorker && typeof pdfWorker.close === "function") workerCloses.push(pdfWorker.close());
  await Promise.allSettled(workerCloses);

  if (server) await new Promise((resolve) => server.close(resolve));
  await closeRedisConnections();

  const mongoose = require("mongoose");
  await mongoose.connection.close(false).catch(() => {});
  console.log(JSON.stringify({ event: "shutdown.completed", signal }));
  process.exit(0);
};

if (require.main === module) {
  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
  startServer().catch(() => {
    console.error("API startup failed");
    process.exit(1);
  });
}

module.exports = { app, startServer };
