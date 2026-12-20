const { Queue } = require("bullmq");
const { createRedisConnection } = require("../config/redis");
const { queueDefaults } = require("../config/queue");

// Only create the queue if Redis is available.
let pdfQueue = null;

const redis = createRedisConnection("queue:pdf-processing");

if (redis) {
  pdfQueue = new Queue("pdf-processing", {
    connection: redis,
    defaultJobOptions: queueDefaults
  });
  console.log("[REDIS] pdfQueue initialized");
}

module.exports = pdfQueue;
