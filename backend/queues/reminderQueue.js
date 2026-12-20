const { Queue } = require("bullmq");
const { createRedisConnection } = require("../config/redis");
const { queueDefaults } = require("../config/queue");

// Only create the queue if Redis is available.
let reminderQueue = null;

const redis = createRedisConnection("queue:reminder-queue");

if (redis) {
  reminderQueue = new Queue("reminder-queue", {
    connection: redis,
    defaultJobOptions: queueDefaults
  });
  console.log("[REDIS] reminderQueue initialized");
}

module.exports = reminderQueue;
