const parsePositiveInt = (value, fallback) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

const queueDefaults = {
  attempts: parsePositiveInt(process.env.QUEUE_MAX_ATTEMPTS, 3),
  backoff: {
    type: "exponential",
    delay: parsePositiveInt(process.env.QUEUE_BACKOFF_MS, 5000)
  },
  removeOnComplete: { age: 24 * 60 * 60, count: 1000 },
  removeOnFail: { age: 7 * 24 * 60 * 60, count: 5000 }
};

const workerOptions = {
  concurrency: parsePositiveInt(process.env.WORKER_CONCURRENCY, 1),
  limiter: {
    max: parsePositiveInt(process.env.WORKER_RATE_LIMIT_MAX, 10),
    duration: parsePositiveInt(process.env.WORKER_RATE_LIMIT_DURATION_MS, 1000)
  }
};

module.exports = { queueDefaults, workerOptions };
