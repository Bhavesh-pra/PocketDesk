console.log("[STARTUP] pdfWorker.js loading");
const { Worker } = require("bullmq");
const { createRedisConnection } = require("../config/redis");
const { workerOptions } = require("../config/queue");

const redis = createRedisConnection("worker:pdf-processing");
let worker = null;

if (!redis) {
  console.log("[REDIS] pdfWorker disabled — REDIS_URL not set.");
} else {
  const { processAsset } = require("../services/pdfProcessingService");

  worker = new Worker(
    "pdf-processing",
    async (job) => {
      const startTime = Date.now();
      const { pdfId, requestId = "unknown" } = job.data || {};
      const attempt = (job.attemptsMade || 0) + 1;

      const logCtx = {
        queue: "pdf-processing",
        jobId: job.id,
        pdfId,
        requestId,
        attempt,
      };

      console.log(
        JSON.stringify({
          event: "pdf.worker.processing_started",
          ...logCtx,
          stage: "worker.started",
        })
      );

      try {
        const result = await processAsset(job);
        const durationMs = Date.now() - startTime;

        console.log(
          JSON.stringify({
            event: result?.skipped ? "asset.skipped" : "asset.processed",
            ...logCtx,
            stage: result?.skipped ? "worker.skipped" : "worker.completed",
            durationMs,
          })
        );

        return result;
      } catch (err) {
        const durationMs = Date.now() - startTime;
        console.error(
          JSON.stringify({
            event: "pdf.worker.processing_failed",
            ...logCtx,
            stage: "worker.failed",
            durationMs,
            error: err?.name,
            upstreamStatus: err?.upstreamStatus || null,
          })
        );
        throw err;
      }
    },
    { connection: redis, ...workerOptions }
  );

  worker.on("completed", (job, result) => {
    if (result?.skipped) return;
    console.log(
      JSON.stringify({
        event: "queue.job.completed",
        queue: "pdf-processing",
        jobId: job.id,
        pdfId: job.data?.pdfId,
        requestId: job.data?.requestId,
      })
    );
  });

  worker.on("failed", (job, error) => {
    console.error(
      JSON.stringify({
        event: "queue.job.failed",
        queue: "pdf-processing",
        jobId: job?.id,
        pdfId: job?.data?.pdfId,
        requestId: job?.data?.requestId,
        attempt: job?.attemptsMade,
        error: error?.name,
      })
    );
  });

  worker.on("error", (error) => {
    console.error(
      JSON.stringify({
        event: "queue.worker.error",
        queue: "pdf-processing",
        error: error?.name,
      })
    );
  });

  // Free Redis is ephemeral. Rebuild missing jobs from durable asset records.
  const { models } = require("../services/assets");
  const queue = require("../queues/pdfQueue");
  let recovering = false;
  async function recover() {
    if (recovering || redis.status !== "ready") return;
    recovering = true;
    try {
      for (const [type, Model] of Object.entries(models)) {
        const pending = Model.find({
          processingStatus: { $in: ["queued", "processing"] },
          fileKey: { $type: "string" },
        }).select("userId processingAttempts").lean().cursor();
        for await (const doc of pending) {
          const id = String(doc._id);
          if (!(await queue.getJob(id))) {
            await queue.add("process-" + type, {
              type, pdfId: id, userId: String(doc.userId), attemptOffset: doc.processingAttempts || 0,
            }, { jobId: id });
          }
        }
      }
    } catch (error) {
      console.error("Queue recovery failed", error.name);
    } finally {
      recovering = false;
    }
  }
  redis.on("ready", recover);
  void recover();
  const timer = setInterval(recover, 120000);
  timer.unref();
  worker.once("closing", () => {
    clearInterval(timer);
    redis.off("ready", recover);
  });
  console.log("PDF worker running");
}

module.exports = worker;
