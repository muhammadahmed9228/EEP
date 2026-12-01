
const ApiError = require("../utils/ApiError");

const allowedOrigins = (process.env.CLIENT_URL || "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

const requireTrustedOrigin = (req, res, next) => {
  const safeMethods = ["GET", "HEAD", "OPTIONS"];

  if (safeMethods.includes(req.method)) {
    return next();
  }

  const origin = req.get("Origin");

  if (!origin || !allowedOrigins.includes(origin)) {
    return next(
      new ApiError(403, "Untrusted request origin")
    );
  }

  next();
};

module.exports = requireTrustedOrigin;
