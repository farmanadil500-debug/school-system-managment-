import { env } from "../config/env.js";
import { sanitizeServerError } from "../utils/error-sanitizer.js";

export function errorHandler(err, req, res, _next) {
  const { statusCode, code, message, details } = sanitizeServerError(err);

  // Log 500s or unexpected errors for server diagnostics (never leaked in message)
  if (statusCode >= 500) {
    console.error(`💥 [${req.method} ${req.url}] Internal Error:`, err);
  }

  // Standard response contract per code-standards.md
  const response = {
    success: false,
    error: {
      code,
      message,
      ...(details.length > 0 && { details }),
      ...(env.NODE_ENV === "development" && statusCode >= 500 && { stack: err.stack }),
    },
  };

  res.status(statusCode).json(response);
}
