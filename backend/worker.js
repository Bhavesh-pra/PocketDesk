/**
 * worker.js
 *
 * Dedicated entrypoint for BullMQ background workers (reminderWorker and pdfWorker).
 * Runs as an isolated background container without an Express HTTP server.
 */

const { validateEnv } = require("./config/env");

const connectDB = require("./config/db");
const { closeRedisConnections } = require("./config/redis");

let health;
let reminderWorker = null;
let pdfWorker = null;

async function startWorkers() {
  validateEnv({ service: "worker" });
  await connectDB();

  // Load workers
  reminderWorker = require("./workers/reminderWorker");
  pdfWorker = require("./workers/pdfWorker");

  health = require("node:http")
    .createServer((req, res) => {
      const ready =
        [pdfWorker, reminderWorker].every((worker) => worker?.isRunning()) &&
        require("mongoose").connection.readyState === 1 &&
        require("./config/redis").getRedisStatus().ready;
      res.writeHead(ready ? 200 : 503).end();
    })
    .listen(9091, "127.0.0.1");
  console.log(
    JSON.stringify({
      event: "workers.started",
      reminderWorkerActive: Boolean(reminderWorker),
      pdfWorkerActive: Boolean(pdfWorker),
      timestamp: new Date().toISOString(),
    })
  );
}

// ── Graceful Shutdown ─────────────────────────────────────────────────────────

let shuttingDown = false;
const shutdown = async (signal) => {
  if (shuttingDown) return;
  shuttingDown = true;
  health?.close();
  console.log(JSON.stringify({ event: "worker.shutdown.started", signal }));

  // Safety timeout: force exit if workers or connections don't close within 15s
  const forceExit = setTimeout(() => {
    console.error(JSON.stringify({ event: "worker.shutdown.forced_timeout" }));
    process.exit(1);
  }, 15000);
  forceExit.unref();

  try {
    // 1. Close BullMQ workers (stops accepting new jobs, allows active jobs to finish)
    const closePromises = [];
    if (reminderWorker && typeof reminderWorker.close === "function") {
      closePromises.push(reminderWorker.close());
    }
    if (pdfWorker && typeof pdfWorker.close === "function") {
      closePromises.push(pdfWorker.close());
    }
    await Promise.allSettled(closePromises);

    // 2. Close Redis connections
    await closeRedisConnections();

    // 3. Close MongoDB connection
    const mongoose = require("mongoose");
    await mongoose.connection.close(false).catch(() => {});

    console.log(JSON.stringify({ event: "worker.shutdown.completed", signal }));
    process.exit(0);
  } catch (error) {
    console.error("Error during worker shutdown:", error);
    process.exit(1);
  }
};

if (require.main === module) {
  require("dotenv").config();
  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
  startWorkers().catch((error) => {
    console.error("Worker startup failed", error.message);
    process.exit(1);
  });
}

module.exports = { startWorkers, shutdown };
