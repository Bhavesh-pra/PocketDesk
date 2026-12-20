/**
 * Environment configuration and validation.
 *
 * Validates required environment variables separately for API and Worker services,
 * ensuring production mode fails fast while development mode remains usable
 * without production Redis or cloud storage credentials.
 */

const shared = [
  "MONGO_URI",
  "REDIS_URL",
  "R2_ACCOUNT_ID",
  "R2_ACCESS_KEY_ID",
  "R2_SECRET_ACCESS_KEY",
  "R2_BUCKET_NAME",
  "PYTHON_SERVICE_URL",
  "PYTHON_SERVICE_TOKEN",
  "RESEND_API_KEY",
  "RESEND_FROM",
];
const requiredByService = {
  api: {
    production: [...shared, "JWT_SECRET", "CONTACT_EMAIL", "FRONTEND_URL"],
    test: ["MONGO_URI", "JWT_SECRET"],
  },
  worker: { production: shared, test: ["MONGO_URI"] },
};

const isConfigured = (name) => {
  return typeof process.env[name] === "string" && process.env[name].trim().length > 0;
};

const validateEnv = (options = {}) => {
  const service = options.service || "api";
  const environment = process.env.NODE_ENV || "development";

  const serviceConfig = requiredByService[service] || requiredByService.api;
  const required = [...(serviceConfig[environment] || [])];
  const provider = process.env.AI_PROVIDER || "openai";
  if (!["ollama", "openai"].includes(provider)) throw new Error("Invalid AI_PROVIDER");
  if (environment === "production")
    required.push(provider === "openai" ? "OPENAI_API_KEY" : "OLLAMA_BASE_URL");
  const missing = required.filter((name) => !isConfigured(name));

  if (missing.length > 0) {
    throw new Error(
      `[CONFIG] Missing required environment variables for ${service} service in ${environment} mode: ${missing.join(", ")}`
    );
  }

  if (environment === "production" && service === "api" && process.env.JWT_SECRET.length < 32)
    throw new Error("JWT_SECRET must contain at least 32 characters");
  for (const key of [
    "TRUST_PROXY_HOPS",
    "PYTHON_SERVICE_TIMEOUT_MS",
    "CHAT_TOP_K",
    "CHAT_CONTEXT_CHARS",
    "CHAT_HISTORY_CHARS",
  ]) {
    if (
      isConfigured(key) &&
      (!Number.isSafeInteger(Number(process.env[key])) ||
        Number(process.env[key]) < (key === "TRUST_PROXY_HOPS" ? 0 : 1))
    )
      throw new Error("Invalid " + key);
  }

  console.log(
    JSON.stringify({
      event: "configuration.validated",
      service,
      environment,
      redisConfigured: isConfigured("REDIS_URL"),
      pythonServiceConfigured:
        isConfigured("PYTHON_SERVICE_URL") && isConfigured("PYTHON_SERVICE_TOKEN"),
      r2Configured: [
        "R2_ACCOUNT_ID",
        "R2_ACCESS_KEY_ID",
        "R2_SECRET_ACCESS_KEY",
        "R2_BUCKET_NAME",
      ].every(isConfigured),
    })
  );
};

module.exports = { validateEnv, isConfigured };
