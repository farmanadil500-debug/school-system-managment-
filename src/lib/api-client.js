import { formatErrorMessage, isOfflineOrNetworkError } from "./error-utils";

let inMemoryAccessToken = null;
let onTokenExpiredCallback = null;

export function setAccessToken(token) {
  inMemoryAccessToken = token;
}

export function getAccessToken() {
  return inMemoryAccessToken;
}

export function setOnTokenExpired(callback) {
  onTokenExpiredCallback = callback;
}

const API_BASE = import.meta.env.VITE_API_URL || "";

function buildNetworkError(err) {
  const friendly = formatErrorMessage(
    { message: err?.message || "Failed to fetch", isNetworkError: true },
    "Unable to connect to the server. Please check your internet connection and try again."
  );
  const error = new Error(friendly);
  error.isNetworkError = true;
  error.code = "NETWORK_ERROR";
  error.status = 0;
  return error;
}

/**
 * Universal API fetch client handling credentials, JWT injection, silent token rotation,
 * and human-readable production error mapping.
 */
export async function apiFetch(endpoint, options = {}, isRetry = false) {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    throw buildNetworkError(new Error("Offline"));
  }

  const url = endpoint.startsWith("http") ? endpoint : `${API_BASE}${endpoint}`;

  const headers = {
    "Content-Type": "application/json",
    ...options.headers,
  };

  if (inMemoryAccessToken) {
    headers["Authorization"] = `Bearer ${inMemoryAccessToken}`;
  }

  let response;
  try {
    response = await fetch(url, {
      ...options,
      headers,
      credentials: "include", // Transmit httpOnly refresh cookie
    });
  } catch (networkErr) {
    throw buildNetworkError(networkErr);
  }

  // Handle Token Expiration and Silent Refresh (401)
  if (response.status === 401 && !isRetry && !endpoint.includes("/auth/")) {
    try {
      const refreshRes = await fetch(`${API_BASE}/api/v1/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
      });

      if (refreshRes.ok) {
        const refreshData = await refreshRes.json();
        const newAccessToken = refreshData?.data?.accessToken;
        if (newAccessToken) {
          setAccessToken(newAccessToken);
          // Retry original request with new token
          return apiFetch(endpoint, options, true);
        }
      }
    } catch (_err) {
      // Refresh failed
    }

    // Refresh completely failed; notify auth context
    setAccessToken(null);
    if (onTokenExpiredCallback) {
      onTokenExpiredCallback();
    }
  }

  // Parse JSON response cleanly even on proxy 502/503 HTML errors
  let data = null;
  try {
    const contentType = response.headers.get("content-type") || "";
    if (contentType.includes("application/json")) {
      data = await response.json();
    } else {
      const text = await response.text();
      if (text && text.trim().startsWith("{")) {
        data = JSON.parse(text);
      }
    }
  } catch (_e) {
    data = null;
  }

  if (!response.ok) {
    const rawError = {
      status: response.status,
      code: data?.error?.code || (response.status >= 500 ? "SERVER_ERROR" : "UNKNOWN_ERROR"),
      message: data?.error?.message || response.statusText || "Request failed",
      details: data?.error?.details || [],
    };
    const friendlyMessage = formatErrorMessage(rawError);
    const error = new Error(friendlyMessage);
    error.status = response.status;
    error.code = rawError.code;
    error.details = rawError.details;
    error.isNetworkError = isOfflineOrNetworkError(rawError);
    throw error;
  }

  return data;
}

/**
 * Download binary/CSV exports with Bearer token injection, silent 401 refresh, and friendly errors.
 */
export async function apiDownloadFile(endpoint, filename, isRetry = false) {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    throw buildNetworkError(new Error("Offline"));
  }

  const url = endpoint.startsWith("http") ? endpoint : `${API_BASE}${endpoint}`;
  const headers = {};
  if (inMemoryAccessToken) {
    headers["Authorization"] = `Bearer ${inMemoryAccessToken}`;
  }

  let response;
  try {
    response = await fetch(url, { headers, credentials: "include" });
  } catch (networkErr) {
    throw buildNetworkError(networkErr);
  }

  if (response.status === 401 && !isRetry) {
    try {
      const refreshRes = await fetch(`${API_BASE}/api/v1/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
      });
      if (refreshRes.ok) {
        const refreshData = await refreshRes.json();
        const newAccessToken = refreshData?.data?.accessToken;
        if (newAccessToken) {
          setAccessToken(newAccessToken);
          return apiDownloadFile(endpoint, filename, true);
        }
      }
    } catch (_err) {
      // Refresh failed
    }
    setAccessToken(null);
    if (onTokenExpiredCallback) onTokenExpiredCallback();
  }

  if (!response.ok) {
    let data = null;
    try {
      data = await response.json();
    } catch (_e) {
      data = null;
    }
    const friendlyMessage = formatErrorMessage({
      status: response.status,
      code: data?.error?.code,
      message: data?.error?.message || response.statusText || "Failed to download file",
      details: data?.error?.details,
    });
    const error = new Error(friendlyMessage);
    error.status = response.status;
    throw error;
  }

  const blob = await response.blob();
  const downloadUrl = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = downloadUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(downloadUrl);
}

