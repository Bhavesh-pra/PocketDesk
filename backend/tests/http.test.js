const mockSend = jest.fn();
jest.mock("resend", () => ({ Resend: jest.fn(() => ({ emails: { send: mockSend } })) }));
const jwt = require("jsonwebtoken");
const User = require("../models/user");
const env = process.env;
process.env = {
  ...env,
  NODE_ENV: "test",
  REDIS_URL: "",
  MONGO_URI: "mongodb://localhost/test",
  JWT_SECRET: "local-test-only",
};
const { app } = require("../server");
let server, base;
beforeAll(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, "127.0.0.1", resolve);
  });
  base = "http://127.0.0.1:" + server.address().port;
});
afterAll(async () => {
  process.env = env;
  await new Promise((resolve) => server.close(resolve));
});
afterEach(() => jest.restoreAllMocks());

it.each(["/uploads/notes/file.txt", "/api/auth/debug"])("does not expose %s", async (path) => {
  expect((await fetch(base + path)).status).toBe(404);
});

test("demotion takes effect before an access token expires", async () => {
  jest
    .spyOn(User, "findById")
    .mockReturnValue({ select: () => ({ lean: async () => ({ role: "user", isActive: true }) }) });
  const token = jwt.sign({ kind: "access", role: "admin", userId: "owner" }, process.env.JWT_SECRET);
  const headers = { Authorization: "Bearer " + token };
  expect((await fetch(base + "/api/admin/users", { headers })).status).toBe(403);
  expect((await fetch(base + "/api/files/pdf/invalid", { headers })).status).toBe(400);
});

test("invalid multipart content fails before it can enter storage", async () => {
  jest
    .spyOn(User, "findById")
    .mockReturnValue({ select: () => ({ lean: async () => ({ role: "user", isActive: true }) }) });
  const token = jwt.sign({ kind: "access", userId: "owner" }, process.env.JWT_SECRET);
  const body = new FormData();
  body.append("pdf", new Blob(["invalid"], { type: "application/pdf" }), "file.pdf");
  const response = await fetch(base + "/api/pdf/upload", {
    method: "POST",
    headers: { Authorization: "Bearer " + token },
    body,
  });
  expect(response.status).toBe(400);
});

test("contact rejects provider failures and escapes submitted markup", async () => {
  mockSend.mockResolvedValueOnce({ error: { message: "delivery failed" } });
  const response = await fetch(base + "/api/contact", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "test@example.com", name: "<test>", message: "<b>message</b>" }),
  });
  expect(response.status).toBe(500);
  const message = mockSend.mock.calls[0][0];
  expect(message.replyTo).toBe("test@example.com");
  expect(message.html).toContain("&lt;b&gt;message&lt;/b&gt;");
  expect(message.html).not.toContain("<test>");
});

test("password reset invalidates the unsent token on a provider failure", async () => {
  const user = { _id: "id", email: "test@example.com", save: jest.fn() };
  jest.spyOn(User, "findOne").mockResolvedValue(user);
  jest.spyOn(User, "updateOne").mockResolvedValue({ matchedCount: 1 });
  mockSend.mockResolvedValueOnce({ error: { message: "delivery failed" } });
  const response = await fetch(base + "/api/auth/forgot-password", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: user.email }),
  });
  expect(response.status).toBe(500);
  expect(User.updateOne.mock.calls[0][0].resetPasswordToken).toBe(user.resetPasswordToken);
});
