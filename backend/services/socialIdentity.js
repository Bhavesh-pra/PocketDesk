const axios = require("axios");
const { isValidEmail } = require("../middleware/validationMiddleware");

const providers = {
  google: {
    authorize: "https://accounts.google.com/o/oauth2/v2/auth",
    token: "https://oauth2.googleapis.com/token",
    scope: "openid email",
  },
  github: {
    authorize: "https://github.com/login/oauth/authorize",
    token: "https://github.com/login/oauth/access_token",
    scope: "user:email",
  },
};

function settings(name) {
  if (!Object.hasOwn(providers, name)) return null;
  const clientId = process.env[name.toUpperCase() + "_CLIENT_ID"]?.trim();
  const secret = process.env[name.toUpperCase() + "_CLIENT_SECRET"]?.trim();
  if (!clientId || !secret) return null;
  const production = process.env.NODE_ENV === "production";
  const frontend = process.env.FRONTEND_URL || (!production && "http://localhost:5173");
  const origin = process.env.OAUTH_API_ORIGIN || (production ? frontend : "http://localhost:5000");
  if (!frontend || !origin) return null;
  try {
    const base = new URL(origin);
    const app = new URL(frontend);
    if (![base, app].every(url => url.protocol === "https:" ||
        (!production && url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname)))) return null;
    return {
      ...providers[name], name, clientId, secret, frontend: app.origin,
      redirect: base.origin + "/api/auth/oauth/" + name + "/callback",
    };
  } catch {
    return null;
  }
}

const enabled = () => Object.keys(providers).filter(name => settings(name));

async function identity(config, code, verifier) {
  const options = { timeout: 10000, maxRedirects: 0, headers: { Accept: "application/json" } };
  const { data } = await axios.post(config.token, new URLSearchParams({
    grant_type: "authorization_code", client_id: config.clientId, client_secret: config.secret,
    redirect_uri: config.redirect, code, code_verifier: verifier,
  }), options);
  if (!data.access_token || data.error) throw new Error("Exchange failed");
  const request = { ...options, headers: { ...options.headers, Authorization: "Bearer " + data.access_token } };
  let id, email;
  if (config.name === "google") {
    const { data: profile } = await axios.get("https://openidconnect.googleapis.com/v1/userinfo", request);
    if (typeof profile.sub === "string") id = profile.sub;
    if (profile.email_verified === true) email = profile.email;
  } else {
    const [profile, emails] = await Promise.all([
      axios.get("https://api.github.com/user", request),
      axios.get("https://api.github.com/user/emails?per_page=100", request),
    ]);
    if (Number.isSafeInteger(profile.data.id)) id = String(profile.data.id);
    email = emails.data.find(item => item.primary === true && item.verified === true)?.email;
  }
  if (!id || !isValidEmail(email)) return null;
  return { id, email: email.trim().toLowerCase() };
}

module.exports = { settings, enabled, identity };
