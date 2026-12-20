const Redis = require("ioredis");

const connections = new Set();
const connectionStates = new Map();

const redisConfigured = () => Boolean(process.env.REDIS_URL);

const createRedisConnection = (name) => {
  if (!redisConfigured()) {
    console.warn(`[REDIS] ${name} connection not created — REDIS_URL is not set.`);
    return null;
  }

  const connection = new Redis(process.env.REDIS_URL, {
    connectionName: `pocketdesk:${name}`,
    maxRetriesPerRequest: name.startsWith("worker:") || name === "limits" ? null : 1,
    enableReadyCheck: true,
    retryStrategy: (attempt) => Math.min(attempt * 500, 5000),
  });

  connectionStates.set(connection, "connecting");
  connections.add(connection);

  connection.on("connect", () => {
    connectionStates.set(connection, "connecting");
    console.log(JSON.stringify({ event: "redis.connecting", name }));
  });
  connection.on("ready", () => {
    connectionStates.set(connection, "ready");
    console.log(JSON.stringify({ event: "redis.ready", name }));
  });
  connection.on("reconnecting", (delay) => {
    connectionStates.set(connection, "reconnecting");
    console.warn(JSON.stringify({ event: "redis.reconnecting", name, delayMs: delay }));
  });
  connection.on("close", () => {
    connectionStates.set(connection, "closed");
    console.warn(JSON.stringify({ event: "redis.closed", name }));
  });
  connection.on("error", (error) => {
    connectionStates.set(connection, "error");
    console.error(
      JSON.stringify({
        event: "redis.error",
        name,
        error: String(error?.message || error).slice(0, 500),
      })
    );
  });

  return connection;
};

const getRedisStatus = () => {
  if (!redisConfigured()) return { configured: false, ready: false, connections: 0 };

  const states = [...connections].map((connection) => connectionStates.get(connection));
  return {
    configured: true,
    ready: states.length > 0 && states.every((state) => state === "ready"),
    connections: states.length,
    states,
  };
};

const closeRedisConnections = async () => {
  await Promise.all(
    [...connections].map(async (connection) => {
      try {
        await connection.quit();
      } catch {
        connection.disconnect();
      }
    })
  );
  connections.clear();
  connectionStates.clear();
};

module.exports = {
  createRedisConnection,
  getRedisStatus,
  closeRedisConnections,
  redisConfigured,
};
