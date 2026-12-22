const { randomBytes, createHash } = require("node:crypto");
const jwt = require("jsonwebtoken");
const User = require("../models/user");
const { setSessionCookie } = require("./authController");
const { enabled, settings, identity } = require("../services/socialIdentity");

const cookie = "pocketdeskOAuth";
const random = () => randomBytes(32).toString("base64url");
const cookieOptions = () => ({
  httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production",
  path: "/api/auth/oauth",
});

async function list(req, res) {
  res.set("Cache-Control", "private, no-store");
  const providers = enabled();
  if (!req.userId) return res.json({ providers });
  const user = await User.findById(req.userId).select("+googleId +githubId").lean();
  return res.json({ providers, connected: providers.filter(name => user?.[name + "Id"]) });
}

function start(req, res) {
  const config = settings(req.params.provider);
  if (!config) return res.status(404).json({ error: "Provider unavailable" });
  const state = random();
  const verifier = random();
  const flow = jwt.sign({
    kind: "oauth", provider: config.name, state, verifier, linkTo: req.userId || null,
  }, process.env.JWT_SECRET, { expiresIn: "10m" });
  const params = new URLSearchParams({
    client_id: config.clientId, redirect_uri: config.redirect, response_type: "code",
    scope: config.scope, state, code_challenge_method: "S256",
    code_challenge: createHash("sha256").update(verifier).digest("base64url"),
  });
  if (config.name === "google") params.set("prompt", "select_account");
  res.set("Cache-Control", "no-store");
  res.cookie(cookie, flow, { ...cookieOptions(), maxAge: 600000 });
  res.json({ url: config.authorize + "?" + params });
}

async function callback(req, res) {
  const config = settings(req.params.provider);
  if (!config) return res.sendStatus(404);
  res.set("Cache-Control", "no-store");
  res.set("Referrer-Policy", "no-referrer");
  let flow;
  const finish = status => res.redirect(303, config.frontend +
    (flow?.linkTo ? "/home" : "/login") + "?social=" + status);
  try {
    const payload = jwt.verify(req.cookies[cookie], process.env.JWT_SECRET, { algorithms: ["HS256"] });
    if (payload.kind !== "oauth" || payload.provider !== config.name || payload.state !== req.query.state)
      return finish("expired");
    flow = payload;
  } catch {
    return finish("expired");
  }
  res.clearCookie(cookie, cookieOptions());
  if (req.query.error === "access_denied") return finish("cancelled");
  if (typeof req.query.code !== "string" || !req.query.code) return finish("failed");
  try {
    const profile = await identity(config, req.query.code, flow.verifier);
    if (!profile) return finish("unverified");
    const key = config.name + "Id";
    if (flow.linkTo) {
      const linked = await User.findOneAndUpdate({
        _id: flow.linkTo, email: profile.email, isActive: true,
        $or: [{ [key]: { $exists: false } }, { [key]: profile.id }],
      }, { $set: { [key]: profile.id } });
      return finish(linked ? "linked" : "mismatch");
    }

    // The provider's stable subject identifies a returning account. Email alone never links users.
    let user = await User.findOne({ [key]: profile.id });
    if (!user) {
      if (await User.exists({ email: profile.email })) return finish("existing");
      user = await User.create({ email: profile.email, [key]: profile.id, lastLogin: new Date() });
    } else {
      if (!user.isActive) return finish("disabled");
      user.lastLogin = new Date();
      await user.save();
    }
    setSessionCookie(res, user);
    return res.redirect(303, config.frontend + (user.role === "admin" ? "/admin" : "/home"));
  } catch (error) {
    return finish(error.code === 11000 ? (flow.linkTo ? "mismatch" : "existing") : "failed");
  }
}

module.exports = { list, start, callback };
