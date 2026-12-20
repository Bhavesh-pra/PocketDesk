const { execFileSync } = require("node:child_process");
const assert = require("node:assert/strict");
const path = require("node:path");
const env = { ...process.env };
for (const key of [
  "MONGO_URI",
  "JWT_SECRET",
  "R2_ACCOUNT_ID",
  "R2_ACCESS_KEY_ID",
  "R2_SECRET_ACCESS_KEY",
  "R2_BUCKET_NAME",
  "RESEND_API_KEY",
  "RESEND_FROM",
  "PYTHON_SERVICE_TOKEN",
  "FRONTEND_URL",
  "CONTACT_EMAIL",
  "OPENAI_API_KEY",
]) {
  env[key] = "placeholder-for-local-validation-only";
}
const config = JSON.parse(
  execFileSync("docker", ["compose", "-f", "docker-compose.yml", "config", "--format", "json"], {
    cwd: path.resolve(__dirname, "../.."),
    env,
    encoding: "utf8",
  })
);
const services = config.services;
for (const name of ["redis", "python-processor"]) assert(!services[name].ports?.length);
for (const name of ["api", "worker"]) {
  const settings = services[name].environment;
  for (const key of [
    "R2_BUCKET_NAME",
    "REDIS_URL",
    "PYTHON_SERVICE_TOKEN",
    "AI_PROVIDER",
    "RESEND_FROM",
  ])
    assert(settings[key]);
  assert(services[name].read_only);
}
assert.equal(
  services.worker.environment.PYTHON_SERVICE_TOKEN,
  services["python-processor"].environment.PYTHON_SERVICE_TOKEN
);
assert(!services.worker.environment.JWT_SECRET);
console.log("Compose configuration passed");
