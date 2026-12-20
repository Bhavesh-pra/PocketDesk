const { Readable } = require("node:stream");
const jwt = require("jsonwebtoken");
const User = require("../models/user");
const { refresh } = require("../controllers/authController");
const { splitIntoChunks } = require("../services/pdfService");
const { validSignature } = require("../middleware/upload");
const literalSearch = require("../services/literalSearch");
const { validVector } = require("../services/embeddingService");
const { cosineSimilarity, semanticSearch } = require("../services/searchService");

const VectorCache = require("../models/vectorCache");

afterEach(() => jest.restoreAllMocks());

test("rotation accepts a cookie once under concurrent requests", async () => {
  const secret = "unit-test-only";
  const env = process.env;
  process.env = { ...env, JWT_SECRET: secret };
  let version = 3;
  jest.spyOn(User, "findOneAndUpdate").mockImplementation(async (filter, change) => {
    if (filter.refreshTokenVersion !== version || !filter.isActive) return null;
    version += change.$inc.refreshTokenVersion;
    return { _id: "user", email: "test@example.org", role: "user", refreshTokenVersion: version };
  });
  try {
    const req = { cookies: { refreshToken: jwt.sign({ userId: "user", version }, secret) } };
    const responses = [1, 2].map(() => ({
      cookie: jest.fn(),
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    }));
    await Promise.all(responses.map((res) => refresh(req, res)));
    expect(version).toBe(4);
    expect(responses.filter((res) => res.cookie.mock.calls.length)).toHaveLength(1);
    expect(responses.filter((res) => res.status.mock.calls[0]?.[0] === 401)).toHaveLength(1);
  } finally {
    process.env = env;
  }
});

test("search treats metacharacters literally", () => {
  for (const query of ["[", "(a+)+$", "a.*", "\\", "a{2}"]) {
    const regex = literalSearch(query);
    expect(regex.test(query)).toBe(true);
    expect(regex.test("aaaa")).toBe(false);
  }
});

test("chunks are nonempty, bounded and overlap", () => {
  const text = "abcde".repeat(810);
  const parts = splitIntoChunks(text);
  expect(parts.every((p) => p.length && p.length <= 1200)).toBe(true);
  expect(
    parts[0] +
      parts
        .slice(1)
        .map((p) => p.slice(250))
        .join("")
  ).toBe(text);
  expect(splitIntoChunks("  \n ")).toEqual([]);
});

test("file signatures reject mislabeled and binary input", () => {
  expect(validSignature("note", Buffer.from([0xff]))).toBe(false);
  expect(validSignature("video", Buffer.from("not media"))).toBe(false);
  expect(validSignature("image", Buffer.from("<svg/>"))).toBe(false);
  expect(validSignature("pdf", Buffer.from("%PDF-1.4"))).toBe(true);
});

test("invalid vectors cannot poison rankings", () => {
  for (const v of [[], [0, 0], [NaN, 1], [Infinity, 2]]) {
    expect(validVector(v)).toBe(false);
    expect(cosineSimilarity([1, 2], v)).toBe(0);
  }
  expect(cosineSimilarity([1, 2], [1])).toBe(0);
});

test("a new database read observes worker writes and deletes without a restart", async () => {
  jest.spyOn(VectorCache, "findOne").mockResolvedValue({ embedding: [1, 0] });
  const stored = [];
  for (const name of ["pdf", "image", "video", "note"]) {
    jest.spyOn(require("../models/" + name), "find").mockImplementation((filter) => {
      expect(filter.userId).toBe("owner");
      return {
        select() {
          return this;
        },
        lean() {
          return this;
        },
        cursor: () => (name === "pdf" ? stored : []),
      };
    });
  }
  const search = () => semanticSearch("question", "owner");
  expect(await search()).toEqual([]);
  stored.push({
    chunks: [
      { text: "match", embedding: [1, 0] },
      { text: "irrelevant", embedding: [0, 1] },
    ],
  });
  expect((await search()).map((row) => row.text)).toEqual(["match"]);
  stored.pop();
  expect(await search()).toEqual([]);
});

test("bad cache entries are repaired, concurrent upserts tolerate duplicate keys", async () => {
  jest.doMock("../services/embeddingService", () => ({ validVector, getEmbedding: jest.fn() }));
  await jest.isolateModulesAsync(async () => {
    const cache = require("../models/vectorCache");
    const embeddings = require("../services/embeddingService");
    const service = require("../services/vectorCacheService");
    jest.spyOn(cache, "findOne").mockResolvedValue({ embedding: [] });
    jest.spyOn(cache, "updateOne").mockRejectedValue({ code: 11000 });
    embeddings.getEmbedding.mockResolvedValueOnce([]).mockResolvedValueOnce([1, 2]);
    await expect(service.getCachedEmbedding("a")).rejects.toThrow();
    expect(cache.updateOne).not.toHaveBeenCalled();
    expect(await service.getCachedEmbedding("b")).toEqual([1, 2]);
    expect(cache.updateOne).toHaveBeenCalledTimes(1);
  });
});

test("Ollama streams split JSON lines without an OpenAI key", async () => {
  const env = process.env;
  process.env = { ...env, AI_PROVIDER: "ollama", OPENAI_API_KEY: "" };
  try {
    jest
      .spyOn(require("axios"), "post")
      .mockResolvedValue({ data: Readable.from(['{"resp', 'onse":"hi"}\n{"done":true}\n']) });
    const stream = await require("../services/aiService").askAI("", "test", true);
    let result = "";
    for await (const chunk of stream) result += chunk.choices[0].delta.content || "";
    expect(result).toBe("hi");
  } finally {
    process.env = env;
  }
});
