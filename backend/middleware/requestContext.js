const crypto = require("crypto");

const requestContext = (req, res, next) => {
  const suppliedId = req.get("x-request-id");
  const requestId =
    suppliedId && /^[a-zA-Z0-9._:-]{1,100}$/.test(suppliedId) ? suppliedId : crypto.randomUUID();

  req.requestId = requestId;
  res.setHeader("X-Request-Id", requestId);

  if (process.env.LOG_LEVEL !== "debug") return next();
  const startedAt = Date.now();
  res.on("finish", () => {
    console.log(
      JSON.stringify({
        event: "http.request.completed",
        requestId,
        method: req.method,
        route: req.route?.path,
        status: res.statusCode,
        durationMs: Date.now() - startedAt,
      })
    );
  });

  next();
};

module.exports = requestContext;
