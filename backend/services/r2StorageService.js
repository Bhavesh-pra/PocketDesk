const {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
  GetObjectCommand,
} = require("@aws-sdk/client-s3");
const { getSignedUrl } = require("@aws-sdk/s3-request-presigner");

const fs = require("node:fs");
const { pipeline } = require("node:stream/promises");
const { randomUUID } = require("node:crypto");

function configured() {
  return ["R2_ACCOUNT_ID", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_BUCKET_NAME"].every(
    (key) => !!process.env[key]
  );
}

let client;
function storage() {
  if (!configured()) throw new Error("R2 is not configured");
  const { R2_ENDPOINT, R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY } = process.env;
  return (client ??= new S3Client({
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
    region: "auto",
    forcePathStyle: true,
    endpoint: R2_ENDPOINT || "https://" + R2_ACCOUNT_ID + ".r2.cloudflarestorage.com",
    credentials: { accessKeyId: R2_ACCESS_KEY_ID, secretAccessKey: R2_SECRET_ACCESS_KEY },
  }));
}

async function uploadObject({ key, body, size, contentType, cacheControl }) {
  await storage().send(
    new PutObjectCommand({
      Bucket: process.env.R2_BUCKET_NAME,
      Key: key,
      Body: body,
      ContentLength: size,
      ContentType: contentType,
      CacheControl: cacheControl || "private, no-store",
    }),
    { abortSignal: AbortSignal.timeout(30000) }
  );

  return key;
}

async function downloadObject(key, destination) {
  const response = await storage().send(
    new GetObjectCommand({
      Bucket: process.env.R2_BUCKET_NAME,
      Key: key,
    }),
    { abortSignal: AbortSignal.timeout(30000) }
  );

  if (!response.Body) {
    throw new Error(`R2 object has no body: ${key}`);
  }

  await pipeline(response.Body, fs.createWriteStream(destination, { flags: "wx" }));
}

async function deleteObject(key) {
  await storage().send(
    new DeleteObjectCommand({
      Bucket: process.env.R2_BUCKET_NAME,
      Key: key,
    }),
    { abortSignal: AbortSignal.timeout(15000) }
  );
}

async function createSignedGetUrl(key, expiresIn = 60 * 10) {
  return getSignedUrl(
    storage(),
    new GetObjectCommand({
      Bucket: process.env.R2_BUCKET_NAME,
      Key: key,
    }),
    { expiresIn }
  );
}

function buildObjectKey(prefix) {
  return prefix + "/" + randomUUID();
}

module.exports = {
  uploadObject,
  downloadObject,
  deleteObject,
  createSignedGetUrl,
  buildObjectKey,
  isR2Configured: configured,
};
