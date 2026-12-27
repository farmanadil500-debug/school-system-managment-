import { connectDB } from "../server/src/config/db.js";
import app from "../server/src/app.js";
import { sanitizeServerError } from "../server/src/utils/error-sanitizer.js";

// Ensure DB is connected before handling requests in Vercel Serverless
export default async function handler(req, res) {
  try {
    await connectDB();
  } catch (err) {
    console.error("Vercel DB connection error:", err.message);
    const { statusCode, code, message } = sanitizeServerError(err);
    return res.status(statusCode >= 500 ? statusCode : 503).json({
      success: false,
      error: {
        code: code === "INTERNAL_SERVER_ERROR" ? "SERVICE_UNAVAILABLE" : code,
        message,
      },
    });
  }
  // Ensure request URL matches Express routes if Vercel modifies path
  if (req.url && req.url.startsWith("/api/index.js")) {
    const rawPath = req.headers["x-matched-path"] || req.headers["x-invoke-path"] || "";
    if (rawPath) {
      req.url = rawPath;
    }
  }

  return app(req, res);
}
