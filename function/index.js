// index.js – Firebase Functions v2 + Express API

import express from "express";
import cors from "cors";
import path from "path";
import { fileURLToPath } from "url";

import { connectDB } from "./config/db.js";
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
import startsRouter from "./routes/solidersstats.js";
import Feed from "./routes/feed.js";

import { onRequest } from "firebase-functions/v2/https";
import {
  MONGO_URI,
  JWT_SECRET,
  GMAIL_USER,
  GMAIL_PASS,
  FRONTEND_ORIGIN,
  FRONTEND_ORIGIN_2,
} from "./config/params.js";

/**
 * =====================================================
 * Express Application Initialization
 * =====================================================
 * The Express app is created once and reused for all requests.
 */
const app = express();

/**
 * =====================================================
 * Body Parsers Configuration
 * =====================================================
 * Supports JSON and URL-encoded form data with increased size limits.
 */
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));

app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));

// static files אם צריך
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
app.use(express.static(path.join(process.cwd(), "public")));

/**
 * =====================================================
 * CORS Middleware Configuration
 * =====================================================
 * Dynamically computes allowed origins from environment parameters.
 * Allows requests without an Origin header (e.g., Postman, curl).
 * Restricts requests to specified origins and exposes selected headers.
 */
const corsMiddleware = cors({
  origin: (origin, callback) => {
    const allowedOrigins = [
      FRONTEND_ORIGIN.value(),
      FRONTEND_ORIGIN_2.value(),
    ].filter(Boolean);

    // מאפשר גם בקשות בלי Origin (Postman, curl)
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

/**
 * =====================================================
 * Database Connection Management
 * =====================================================
 * Ensures a single connection to MongoDB is established and reused.
 */
let dbReady = null;
async function ensureDB() {
  if (!dbReady) {
    const mongoUri = MONGO_URI.value();
    console.log("🗄️ Connecting to Mongo via Secret (MONGO_URI)...");
    dbReady = connectDB(mongoUri);
  }
  return dbReady;
}

/**
 * =====================================================
 * Safe Router Mounting Utility
 * =====================================================
 * Mounts routers only if the handler is a valid function.
 * Logs success or error for each router.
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
 * Registers all route handlers to the Express app.
 */
safeUse("/api", authRoutes, "authRoutes");
safeUse("/api", userRoutes, "userRoutes");
safeUse("/api", importantMessageRoutes, "importantMessageRoutes");
safeUse("/api/articles", articleRoutes, "articleRoutes");
safeUse("/api", documentRoutes, "documentRoutes");
safeUse("/api", testsRoutes, "testsRoutes");
safeUse("/api", questionBank, "questionBank");
safeUse("/api", bookletsRoutes, "bookletsRoutes");
safeUse("/api", checklistRoutes, "checklistRoutes");
safeUse("/api/feed", Feed, "feedRoutes");
app.use("/api/sport-tests", sportTestsRouter);
app.use("/api/stats", startsRouter);

/**
 * =====================================================
 * API Health Check Endpoint
 * =====================================================
 * Provides a simple endpoint to verify the API is running.
 */
app.get("/", (req, res) => {
  res.json({ message: "API is running" });
});

/**
 * =====================================================
 * Firebase Function Wrapper
 * =====================================================
 * Wraps the Express app as a Firebase HTTPS function.
 * Loads secrets, logs their status, ensures DB connection, and handles requests.
 */
export const api = onRequest(
  {
    secrets: [MONGO_URI, JWT_SECRET, GMAIL_USER, GMAIL_PASS],
  },
  async (req, res) => {
    const currentOrigins = [
      FRONTEND_ORIGIN.value(),
      FRONTEND_ORIGIN_2.value(),
    ].filter(Boolean);

    console.log("📦 JWT_SECRET loaded:", !!JWT_SECRET.value());
    console.log("🌐 Allowed origins (runtime):", currentOrigins);
    console.log("📧 GMAIL_USER loaded:", !!GMAIL_USER.value());
    console.log("🔑 GMAIL_PASS loaded:", !!GMAIL_PASS.value());

    await ensureDB();
    app(req, res);
  }
);
