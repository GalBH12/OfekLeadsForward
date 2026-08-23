// index.js – Firebase Functions v2 + Express API (Firestore Version)

import express from "express";
import cors from "cors";
import path from "path";
import { fileURLToPath } from "url";
import { onRequest } from "firebase-functions/v2/https";

// Configurations & Database Initialization
import { connectDB } from "./config/db.js";
import {
  JWT_SECRET,
  GMAIL_USER,
  GMAIL_PASS,
  FRONTEND_ORIGIN,
  FRONTEND_ORIGIN_2,
} from "./config/params.js";

// Routes Import
import authRoutes from "./routes/auth.js";
import userRoutes from "./routes/users.js";
import importantMessageRoutes from "./routes/importantMessages.js";
import articleRoutes from "./routes/articles.js";
import documentRoutes from "./routes/documents.js";
import testsRoutes from "./routes/tests.js";
import questionBank from "./routes/questionBank.js";
import bookletsRoutes from "./routes/booklets.js";
import checklistRoutes from "./routes/checklist.js";
import sportTestsRouter from "./routes/sportTests.js";
import statsRouter from "./routes/solidersstats.js"; // Fixed typo name
import Feed from "./routes/feed.js";
import { hasSessionCookie } from "./utils/session.js";

/**
 * =====================================================
 * Express Application Initialization
 * =====================================================
 */
const app = express();
app.set("trust proxy", 1);
app.disable("x-powered-by");
app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  res.setHeader("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
  next();
});

/**
 * =====================================================
 * Body Parsers & Static Files Configuration
 * =====================================================
 */
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
app.use(express.static(path.join(process.cwd(), "public")));

/**
 * =====================================================
 * Dynamic CORS Middleware Configuration
 * =====================================================
 */
const corsMiddleware = cors({
  origin: (origin, callback) => {
    // Dynamically evaluated at request time to ensure Firebase params are ready
    const allowedOrigins = [
      FRONTEND_ORIGIN.value(),
      FRONTEND_ORIGIN_2.value(),
    ].filter(Boolean);

    // Allows requests without an Origin header (like Postman, mobile clients, or server-to-server)
    if (!origin) return callback(null, true);

    if (allowedOrigins.length === 0 || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }

    console.warn("❌ Blocked CORS origin:", origin, "allowed:", allowedOrigins);
    return callback(new Error("Not allowed by CORS"));
  },
  credentials: true,
  allowedHeaders: ["Content-Type", "Authorization"],
  exposedHeaders: ["Content-Length", "Content-Disposition"],
});

app.use(corsMiddleware);

app.use((req, res, next) => {
  if (!["POST", "PUT", "PATCH", "DELETE"].includes(req.method) || !hasSessionCookie(req)) return next();
  const origin = String(req.headers.origin || "");
  const allowedOrigins = [FRONTEND_ORIGIN.value(), FRONTEND_ORIGIN_2.value()].filter(Boolean);
  if (origin && allowedOrigins.includes(origin)) return next();
  return res.status(403).json({ error: "Invalid request origin" });
});

/**
 * =====================================================
 * Database Connection Management (Express Middleware)
 * =====================================================
 */
let dbReady = null;
async function ensureDBMiddleware(req, res, next) {
  try {
    if (!dbReady) {
      console.log("🌐 Initializing Cloud Firestore Client Instance...");
      dbReady = connectDB(process.env.GCLOUD_PROJECT || process.env.GOOGLE_CLOUD_PROJECT);
    }
    await dbReady;
    next();
  } catch (error) {
    console.error("❌ Firestore initialization failed:", error);
    res.status(500).json({ error: "Database initialization error" });
  }
}

// Ensure database connection is ready for all subsequent API requests
app.use(ensureDBMiddleware);

/**
 * =====================================================
 * Safe Router Mounting Utility
 * =====================================================
 */
function safeUse(pathPrefix, handler, name) {
  if (typeof handler === "function") {
    console.log(`✅ Mounting router '${name}' on ${pathPrefix}`);
    app.use(pathPrefix, handler);
  } else {
    console.error(`❌ Router '${name}' is NOT a function. Got:`, handler);
  }
}

/**
 * =====================================================
 * API Routes Registration
 * =====================================================
 */
safeUse("/api", authRoutes, "authRoutes");
// Must be mounted before userRoutes because both expose /soldier/:id/documents.
safeUse("/api", documentRoutes, "documentRoutes");
safeUse("/api", userRoutes, "userRoutes");
safeUse("/api", importantMessageRoutes, "importantMessageRoutes");
safeUse("/api/articles", articleRoutes, "articleRoutes");
safeUse("/api", testsRoutes, "testsRoutes");
safeUse("/api", questionBank, "questionBank");
safeUse("/api", bookletsRoutes, "bookletsRoutes");
safeUse("/api", checklistRoutes, "checklistRoutes");
safeUse("/api/feed", Feed, "feedRoutes");

// Upgraded to safeUse for structural consistency and debugging insight
safeUse("/api/sport-tests", sportTestsRouter, "sportTestsRouter");
safeUse("/api/stats", statsRouter, "statsRouter");

/**
 * =====================================================
 * API Health Check Endpoint
 * =====================================================
 */
app.get("/", (req, res) => {
  res.json({ message: "API is running flawlessly" });
});

/**
 * =====================================================
 * Firebase Function Wrapper
 * =====================================================
 */
export const api = onRequest(
  {
    secrets: [JWT_SECRET, GMAIL_USER, GMAIL_PASS],
  },
  async (req, res) => {
    // Logs useful environment data upon container startup/warm requests
    console.log("📦 JWT_SECRET loaded:", !!JWT_SECRET.value());
    console.log("📧 GMAIL_USER loaded:", !!GMAIL_USER.value());
    console.log("🔑 GMAIL_PASS loaded:", !!GMAIL_PASS.value());
    
    // Express takes the wheel (Database check runs inside the middleware chain)
    return app(req, res);
  }
);
