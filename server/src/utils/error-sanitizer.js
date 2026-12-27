import { ApiError } from "./api-error.js";

const CONNECTIVITY_CODE_SET = new Set([
  "ENOTFOUND",
  "ECONNREFUSED",
  "ECONNRESET",
  "ETIMEDOUT",
  "EHOSTUNREACH",
  "ENETUNREACH",
  "EAI_AGAIN",
  "ESERVFAIL",
  "DATABASE_CONNECTION_ERROR",
]);

const CONNECTIVITY_NAME_SET = new Set([
  "MongoNetworkError",
  "MongoServerSelectionError",
  "MongoTimeoutError",
  "MongoNotConnectedError",
  "MongooseServerSelectionError",
  "MongoNetworkTimeoutError",
]);

const CONNECTIVITY_MSG_PATTERNS = [
  /getaddrinfo/i,
  /enotfound/i,
  /econnrefused/i,
  /econnreset/i,
  /etimedout/i,
  /ehostunreach/i,
  /eai_again/i,
  /mongodb\.net/i,
  /shard-\d+/i,
  /server selection/i,
  /replicasetnoprimary/i,
  /topology was destroyed/i,
  /ip that isn'?t whitelisted/i,
  /buffering timed out/i,
  /could not connect to any servers/i,
];

/**
 * Determine whether an error represents a database/network connectivity outage.
 */
export function isConnectivityError(err) {
  if (!err) return false;
  if (CONNECTIVITY_CODE_SET.has(err.code) || CONNECTIVITY_NAME_SET.has(err.name)) {
    return true;
  }
  const msg = String(err.message || "");
  return CONNECTIVITY_MSG_PATTERNS.some((pattern) => pattern.test(msg));
}

/**
 * Convert raw backend/database/library exceptions into safe, user-friendly HTTP error payloads.
 */
export function sanitizeServerError(err) {
  if (isConnectivityError(err)) {
    return {
      statusCode: 503,
      code: "SERVICE_UNAVAILABLE",
      message:
        "Unable to connect to the school database right now. Please check your internet connection and try again shortly.",
      details: [],
    };
  }

  if (err instanceof ApiError) {
    return {
      statusCode: err.statusCode,
      code: err.code,
      message: err.message,
      details: err.details || [],
    };
  }

  if (err?.name === "ZodError") {
    const details = (err.issues || []).map((issue) => ({
      path: issue.path.join("."),
      message: issue.message,
    }));
    return {
      statusCode: 400,
      code: "VALIDATION_ERROR",
      message: details[0]?.message || "Please check the entered details and try again.",
      details,
    };
  }

  if (err?.name === "ValidationError" && err.errors) {
    const details = Object.values(err.errors).map((e) => ({
      path: e.path || "field",
      message: e.message || "Invalid value",
    }));
    return {
      statusCode: 400,
      code: "VALIDATION_ERROR",
      message: details[0]?.message || "Please check the entered details and try again.",
      details,
    };
  }

  if (err?.name === "CastError") {
    return {
      statusCode: 400,
      code: "INVALID_ID",
      message: `Invalid format provided for ${err.path || "identifier"}.`,
      details: [],
    };
  }

  if (err?.code === 11000) {
    const field = Object.keys(err.keyValue || {})[0] || "record";
    return {
      statusCode: 409,
      code: "DUPLICATE_KEY",
      message: `A record with this ${field} already exists.`,
      details: [],
    };
  }

  if (err?.type === "entity.parse.failed" || err instanceof SyntaxError) {
    return {
      statusCode: 400,
      code: "INVALID_JSON",
      message: "Invalid request data format sent to the server.",
      details: [],
    };
  }

  if (err?.type === "entity.too.large") {
    return {
      statusCode: 413,
      code: "PAYLOAD_TOO_LARGE",
      message: "The submitted data is too large. Please reduce the size and try again.",
      details: [],
    };
  }

  if (err?.name === "TokenExpiredError") {
    return {
      statusCode: 401,
      code: "TOKEN_EXPIRED",
      message: "Your session has expired. Please sign in again.",
      details: [],
    };
  }

  if (err?.name === "JsonWebTokenError") {
    return {
      statusCode: 401,
      code: "INVALID_TOKEN",
      message: "Your session is invalid. Please sign in again.",
      details: [],
    };
  }

  return {
    statusCode: 500,
    code: "INTERNAL_SERVER_ERROR",
    message: "Something went wrong on the server. Please try again in a moment.",
    details: [],
  };
}
