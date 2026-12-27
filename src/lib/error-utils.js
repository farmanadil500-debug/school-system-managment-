const TECHNICAL_NETWORK_PATTERNS = [
  /getaddrinfo/i,
  /enotfound/i,
  /econnrefused/i,
  /econnreset/i,
  /etimedout/i,
  /ehostunreach/i,
  /enetunreach/i,
  /eai_again/i,
  /mongodb\.net/i,
  /shard-\d+/i,
  /failed to fetch/i,
  /networkerror/i,
  /network request failed/i,
  /load failed/i,
  /fetch failed/i,
  /database connection error/i,
  /could not connect to any servers/i,
  /server selection/i,
  /buffering timed out/i,
  /proxy error/i,
  /service unavailable/i,
  /bad gateway/i,
  /gateway timeout/i,
];

const INTERNAL_NOISE_PATTERNS = [
  /^internal server error$/i,
  /unexpected token\s*</i,
  /json\.parse/i,
  /mongoose/i,
  /cast to objectid failed/i,
  /referenceerror:/i,
  /typeerror:/i,
];

/**
 * Determine if an error came from offline status, DNS outage, or server reachability failure.
 */
export function isOfflineOrNetworkError(err) {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return true;
  }
  if (!err) return false;
  if (err.isNetworkError || err.code === "NETWORK_ERROR" || err.code === "SERVICE_UNAVAILABLE") {
    return true;
  }
  if (err.status === 502 || err.status === 503 || err.status === 504) {
    return true;
  }
  const raw = String(err.message || err || "");
  return TECHNICAL_NETWORK_PATTERNS.some((pattern) => pattern.test(raw));
}

/**
 * Translate raw HTTP / DB / network exceptions into clean, actionable messages for school staff and parents.
 */
export function formatErrorMessage(errOrMessage, fallback = "Something went wrong. Please try again.") {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return "No internet connection detected. Please check your Wi-Fi or mobile data and try again.";
  }

  if (!errOrMessage) return fallback;

  const isObj = typeof errOrMessage === "object";
  const rawMessage = isObj
    ? String(errOrMessage.message || errOrMessage.error?.message || "").trim()
    : String(errOrMessage).trim();
  const status = isObj ? errOrMessage.status : undefined;
  const code = isObj ? errOrMessage.code || errOrMessage.error?.code : undefined;
  const details = isObj ? errOrMessage.details || errOrMessage.error?.details : undefined;

  if (
    isOfflineOrNetworkError(errOrMessage) ||
    TECHNICAL_NETWORK_PATTERNS.some((pattern) => pattern.test(rawMessage))
  ) {
    return "Unable to connect to the server right now. Please check your internet connection and try again.";
  }

  if (status === 429 || code === "RATE_LIMIT_EXCEEDED") {
    return "Too many requests right now. Please wait a moment and try again.";
  }

  if (code === "VALIDATION_ERROR" && Array.isArray(details) && details.length > 0) {
    return details[0].message || "Please check the entered details and try again.";
  }

  if (rawMessage && rawMessage === "Request validation failed") {
    return "Please check all required fields and try again.";
  }

  if (!rawMessage || INTERNAL_NOISE_PATTERNS.some((pattern) => pattern.test(rawMessage))) {
    if (status === 401) return "Your session has expired. Please sign in again.";
    if (status === 403) return "You do not have permission to perform this action.";
    if (status === 404) return "The requested record could not be found.";
    if (status && status >= 500) {
      return "The server encountered an issue while processing your request. Please try again shortly.";
    }
    return fallback;
  }

  return rawMessage;
}
