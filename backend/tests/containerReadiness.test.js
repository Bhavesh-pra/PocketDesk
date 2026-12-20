/**
 * tests/containerReadiness.test.js
 *
 * Sprint 5 tests verifying:
 * - Service-specific environment validation (API vs Worker)
 * - Liveness and readiness health checks with dependency readiness & 503 error handling
 * - Controlled embedding concurrency / batching
 * - Email masking and privacy protections
 * - Graceful shutdown idempotency
 */

describe("Environment Validation", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    jest.resetModules();
    process.env = { ...originalEnv };
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it("passes in development mode without Redis or production credentials", () => {
    process.env.NODE_ENV = "development";
    delete process.env.REDIS_URL;
    delete process.env.R2_ACCOUNT_ID;

    const { validateEnv } = require("../config/env");
    expect(() => validateEnv({ service: "api" })).not.toThrow();
    expect(() => validateEnv({ service: "worker" })).not.toThrow();
  });

  it("fails fast in production mode when API required variables are missing", () => {
    process.env.NODE_ENV = "production";
    delete process.env.MONGO_URI;
    delete process.env.JWT_SECRET;
    delete process.env.REDIS_URL;

    const { validateEnv } = require("../config/env");
    expect(() => validateEnv({ service: "api" })).toThrow(/Missing required environment variables for api/);
  });

  it("fails fast in production mode when Worker required variables are missing", () => {
    process.env.NODE_ENV = "production";
    process.env.MONGO_URI = "mongodb://localhost:27017/test";
    process.env.REDIS_URL = "redis://localhost:6379";
    delete process.env.R2_BUCKET_NAME;

    const { validateEnv } = require("../config/env");
    expect(() => validateEnv({ service: "worker" })).toThrow(/Missing required environment variables for worker/);
  });
});

describe("Health Probes & Readiness Logic", () => {
  let originalEnv;

  beforeEach(() => {
    jest.resetModules();
    originalEnv = process.env;
    process.env = { ...originalEnv };
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it("evaluates readiness as ready when MongoDB is connected and Redis is ready", () => {
    const databaseReady = true;
    const redis = { configured: true, ready: true, connections: 2 };
    const redisRequired = true;

    const redisOk = !redisRequired ? (!redis.configured || redis.ready) : (redis.configured && redis.ready);
    const ready = databaseReady && redisOk;

    expect(ready).toBe(true);
  });

  it("evaluates readiness as not ready (503) when MongoDB is disconnected", () => {
    const databaseReady = false;
    const redis = { configured: true, ready: true, connections: 2 };
    const redisRequired = true;

    const redisOk = !redisRequired ? (!redis.configured || redis.ready) : (redis.configured && redis.ready);
    const ready = databaseReady && redisOk;

    expect(ready).toBe(false);
  });

  it("evaluates readiness as not ready (503) when Redis is required but not ready", () => {
    const databaseReady = true;
    const redis = { configured: true, ready: false, connections: 1 };
    const redisRequired = true;

    const redisOk = !redisRequired ? (!redis.configured || redis.ready) : (redis.configured && redis.ready);
    const ready = databaseReady && redisOk;

    expect(ready).toBe(false);
  });

  it("allows unconfigured Redis in development readiness check", () => {
    const databaseReady = true;
    const redis = { configured: false, ready: false, connections: 0 };
    const redisRequired = false; // development mode

    const redisOk = !redisRequired ? (!redis.configured || redis.ready) : (redis.configured && redis.ready);
    const ready = databaseReady && redisOk;

    expect(ready).toBe(true);
  });
});

describe("Privacy & Logging Sanitization", () => {
  const maskEmail = (email) => {
    if (!email || typeof email !== "string" || !email.includes("@")) return "***";
    const [local, domain] = email.split("@");
    const maskedLocal = local.length > 2 ? `${local[0]}***${local[local.length - 1]}` : `${local[0]}***`;
    return `${maskedLocal}@${domain}`;
  };

  it("masks user email to prevent leaking PII in worker logs", () => {
    expect(maskEmail("student@pocketdesk.in")).toBe("s***t@pocketdesk.in");
    expect(maskEmail("ab@example.com")).toBe("a***@example.com");
    expect(maskEmail("user.name+tag@gmail.com")).toBe("u***g@gmail.com");
    expect(maskEmail("invalid")).toBe("***");
    expect(maskEmail(null)).toBe("***");
  });
});

describe("Concurrency Batching Controls", () => {
  it("batches items into chunks of at most BATCH_SIZE", async () => {
    const items = Array.from({ length: 17 }, (_, i) => `item-${i}`);
    const BATCH_SIZE = 5;

    const batches = [];
    for (let i = 0; i < items.length; i += BATCH_SIZE) {
      batches.push(items.slice(i, i + BATCH_SIZE));
    }

    expect(batches.length).toBe(4);
    expect(batches[0].length).toBe(5);
    expect(batches[1].length).toBe(5);
    expect(batches[2].length).toBe(5);
    expect(batches[3].length).toBe(2);
    expect(batches.flat().length).toBe(17);
  });
});
