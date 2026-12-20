
const ApiError = require("../utils/ApiError");

const errorHandler = (err, req, res, next) => {
  let error = err;

  if (err.name === "CastError") {
    error = new ApiError(400, "Invalid resource ID");
  } else if (err.code === 11000) {
    error = new ApiError(409, "Duplicate value");
  } else if (err.name === "ValidationError") {
    error = new ApiError(400, err.message);
  }

  const statusCode = error.statusCode || 500;
  const isProduction = process.env.NODE_ENV === "production";

  const message =
    isProduction && !error.isOperational
      ? "Internal server error"
      : error.message || "Internal server error";

  res.status(statusCode).json({
    success: false,
    message,
    ...(statusCode === 429 && Number.isSafeInteger(error.retryAfterSeconds) && {
      retryAfterSeconds: error.retryAfterSeconds, proofCooldown: error.proofCooldown === true,
    }),
    ...(!isProduction && { stack: error.stack }),
  });
};

module.exports = errorHandler;
