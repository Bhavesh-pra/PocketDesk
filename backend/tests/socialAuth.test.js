const axios = require("axios");
const jwt = require("jsonwebtoken");
const User = require("../models/user");
const social = require("../controllers/socialAuthController");
const { enabled } = require("../services/socialIdentity");
const { login } = require("../controllers/authController");
const original = process.env;
let req, res;
beforeEach(() => {
  process.env = {
    ...original, JWT_SECRET: "test-session-key", NODE_ENV: "production",
    FRONTEND_URL: "https://app.example.org", OAUTH_API_ORIGIN: "",
    GOOGLE_CLIENT_ID: "client", GOOGLE_CLIENT_SECRET: "secret",
    GITHUB_CLIENT_ID: "github-client", GITHUB_CLIENT_SECRET: "github-secret",
  };
  req = { params: { provider: "google" }, cookies: {}, query: {} };
  res = { set: jest.fn(), status: jest.fn().mockReturnThis(), json: jest.fn(), cookie: jest.fn(),
    clearCookie: jest.fn(), redirect: jest.fn(), sendStatus: jest.fn() };
  jest.spyOn(axios, "post").mockResolvedValue({ data: { access_token: "temporary" } });
  jest.spyOn(axios, "get").mockResolvedValue({ data: { sub: "stable", email_verified: true, email: "Person@example.org" } });
  jest.spyOn(User, "findOne").mockResolvedValue(null);
  jest.spyOn(User, "exists").mockResolvedValue(null);
  jest.spyOn(User, "create").mockImplementation(async data => new User(data));
  jest.spyOn(User, "findOneAndUpdate").mockResolvedValue(null);
});
afterEach(() => {
  process.env = original;
  jest.restoreAllMocks();
});

function begin() {
  social.start(req, res);
  const url = new URL(res.json.mock.calls[0][0].url);
  const [name, flow, options] = res.cookie.mock.calls[0];
  expect(options).toMatchObject({ httpOnly: true, secure: true, sameSite: "lax" });
  expect(url.searchParams.get("code_challenge_method")).toBe("S256");
  expect(url.searchParams.get("redirect_uri")).toBe("https://app.example.org/api/auth/oauth/" + req.params.provider + "/callback");
  expect(url.toString()).not.toContain("secret");
  req.cookies[name] = flow;
  req.query = { code: "temporary-code", state: url.searchParams.get("state") };
  res.cookie.mockClear();
}

test("incomplete configurations are hidden", () => {
  delete process.env.GOOGLE_CLIENT_SECRET;
  expect(enabled()).toEqual(["github"]);
  social.start(req, res);
  expect(res.status).toHaveBeenCalledWith(404);
});

test("Google creates a passwordless account and sets the usual refresh cookie", async () => {
  begin();
  await social.callback(req, res);
  expect(User.create).toHaveBeenCalledWith(expect.objectContaining({ googleId: "stable", email: "person@example.org" }));
  const user = await User.create.mock.results[0].value;
  await user.validate();
  expect(user.role).toBe("user");
  expect(user.password).toBeUndefined();
  const [name, token] = res.cookie.mock.calls[0];
  expect(name).toBe("refreshToken");
  expect(jwt.verify(token, process.env.JWT_SECRET)).toMatchObject({ userId: String(user._id), version: 0 });
  expect(res.redirect).toHaveBeenCalledWith(303, "https://app.example.org/home");
  expect(res.clearCookie).toHaveBeenCalled();
});

test("GitHub uses verified primary email and stable ID for returning users", async () => {
  req.params.provider = "github";
  axios.get.mockResolvedValueOnce({ data: { id: 42 } }).mockResolvedValueOnce({ data: [
    { primary: false, verified: true, email: "other@example.org" },
    { primary: true, verified: true, email: "new@example.org" },
  ] });
  const user = new User({ githubId: "42", email: "person@example.org", role: "admin" });
  user.save = jest.fn();
  User.findOne.mockResolvedValue(user);
  begin();
  await social.callback(req, res);
  expect(User.findOne).toHaveBeenCalledWith({ githubId: "42" });
  expect(res.redirect).toHaveBeenCalledWith(303, "https://app.example.org/admin");
  expect(user.email).toBe("person@example.org");
  expect(User.create).not.toHaveBeenCalled();
});

test.each(["state", "cookie", "provider", "cancel"])("rejects invalid flow or cancellation before exchange (%s)", async mode => {
  begin();
  if (mode === "state") req.query.state = "wrong";
  if (mode === "cookie") req.cookies = {};
  if (mode === "provider") req.params.provider = "github";
  if (mode === "cancel") req.query.error = "access_denied";
  await social.callback(req, res);
  expect(axios.post).not.toHaveBeenCalled();
  expect(res.cookie).not.toHaveBeenCalled();
});

test.each(["unverified", "existing", "disabled", "failed"])("does not sign in on %s", async mode => {
  begin();
  if (mode === "unverified") axios.get.mockResolvedValue({ data: { sub: "id", email: "user@example.org" } });
  if (mode === "existing") User.exists.mockResolvedValue({ _id: "existing" });
  if (mode === "disabled") User.findOne.mockResolvedValue({ isActive: false });
  if (mode === "failed") axios.post.mockRejectedValue(new Error("sensitive"));
  await social.callback(req, res);
  expect(res.redirect).toHaveBeenCalledWith(303, "https://app.example.org/login?social=" + mode);
  expect(res.cookie).not.toHaveBeenCalled();
  expect(User.create).not.toHaveBeenCalled();
  expect(User.findOneAndUpdate).not.toHaveBeenCalled();
});

test("linking requires the signed-in account and matching email and cannot replace a different identity", async () => {
  req.userId = "account";
  begin();
  delete req.userId;
  await social.callback(req, res);
  expect(User.findOneAndUpdate).toHaveBeenCalledWith({
    _id: "account", email: "person@example.org", isActive: true,
    $or: [{ googleId: { $exists: false } }, { googleId: "stable" }],
  }, { $set: { googleId: "stable" } });
  expect(res.redirect).toHaveBeenCalledWith(303, "https://app.example.org/home?social=mismatch");
  expect(res.cookie).not.toHaveBeenCalled();
});

test("password login rejects a social-only user without a server error", async () => {
  User.findOne.mockResolvedValue({ isActive: true, googleId: "stable" });
  await login({ body: { email: "person@example.org", password: "test" } }, res);
  expect(res.status).toHaveBeenCalledWith(401);
});
