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

import { onRequest } from "firebase-functions/v2/https";
import {
  MONGO_URI,
  JWT_SECRET,
  GMAIL_USER,
  GMAIL_PASS,
  FRONTEND_ORIGIN,
  FRONTEND_ORIGIN_2,
} from "./config/params.js";

// כלים אדמיניסטרטיביים
// ⬇️ פה אתה שם את ה-runSeed החדש שהבאתי לך (ב-seedDefaults.js)
import { runSeed } from "./seedDefaults.js";
import { fixSlots } from "./fixSlots.js";
// ⬇️ פונקציה שבונה כתבות ל-unit (302 ו-302_1) אם חסר
import { ensureArticlesForUnit } from "./ensureArticlesForUnit.js";

// =====================================================
// 📦 יצירת אפליקציית Express פעם אחת (לא בכל בקשה)
// =====================================================
const app = express();

// 🧠 body parsers – JSON + טפסים רגילים (urlencoded)
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));

// static files אם צריך
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
app.use(express.static(path.join(process.cwd(), "public")));

// 🌐 CORS – מחשבים origins *בכל בקשה* דרך params.value()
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

// 🗄️ חיבור למסד הנתונים – נוודא שזה קורה פעם אחת
let dbReady = null;
async function ensureDB() {
  if (!dbReady) {
    const mongoUri = MONGO_URI.value();
    console.log("🗄️ Connecting to Mongo via Secret (MONGO_URI)...");
    dbReady = connectDB(mongoUri);
  }
  return dbReady;
}

// פונקציה בטוחה להרכבת ראוטרים
function safeUse(pathPrefix, handler, name) {
  if (typeof handler === "function") {
    console.log(`✅ Mounting router '${name}' on ${pathPrefix}`);
    app.use(pathPrefix, handler);
  } else {
    console.error(`❌ Router '${name}' is NOT a function. Got:`, handler);
  }
}

// ✅ חיבור כל הראוטרים
safeUse("/api", authRoutes, "authRoutes");
safeUse("/api", userRoutes, "userRoutes");
safeUse("/api", importantMessageRoutes, "importantMessageRoutes");
safeUse("/api/articles", articleRoutes, "articleRoutes");
safeUse("/api", documentRoutes, "documentRoutes");
safeUse("/api", testsRoutes, "testsRoutes");
safeUse("/api", questionBank, "questionBank");
safeUse("/api", bookletsRoutes, "bookletsRoutes");
safeUse("/api", checklistRoutes, "checklistRoutes");
app.use("/api/sport-tests", sportTestsRouter);
app.use("/api/stats", startsRouter);

// 🔐 Endpoint להרצת seed ידנית (אדמין – בונה 0 ו-1 + הודעה חשובה)
app.post("/api/admin/run-seed", async (req, res) => {
  try {
    console.log("🚀 Manual seed trigger called");
    await runSeed(MONGO_URI.value());
    res.json({ ok: true, message: "Seed completed" });
  } catch (err) {
    console.error("❌ Seed error:", err);
    res.status(500).json({ error: "Seed failed" });
  }
});

// 🔐 Endpoint נוסף לתיקון slots
app.post("/api/admin/fix-slots", async (req, res) => {
  try {
    console.log("🛠  Manual fixSlots trigger called");
    await fixSlots(MONGO_URI.value());
    res.json({ ok: true, message: "Slots fixed successfully" });
  } catch (err) {
    console.error("❌ fixSlots error:", err);
    res.status(500).json({ error: "Failed to fix slots" });
  }
});

// 🔐 Endpoint חדש: seed למחלקה ספציפית (302 ו-302_1)
app.post("/api/admin/seed-unit", async (req, res) => {
  try {
    const { unitId, role } = req.body;

    if (!unitId) {
      return res.status(400).json({ error: "unitId is required" });
    }

    console.log(`🚀 Manual unit seed requested for unitId=${unitId}, role=${role || "soldier"}`);

    await ensureArticlesForUnit(MONGO_URI.value(), unitId, role || "soldier");

    res.json({
      ok: true,
      message: `Seeded articles for unit ${unitId} (unitId + unitId_1 if empty)`,
    });
  } catch (err) {
    console.error("❌ seed-unit error:", err);
    res.status(500).json({ error: "Failed to seed unit" });
  }
});

// בדיקה אם ה-API פועל
app.get("/", (req, res) => {
  res.json({ message: "API is running" });
});

// =====================================================
// ✅ Firebase Function – עוטפת את אפליקציית ה-Express
// =====================================================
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
