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

import { onRequest } from "firebase-functions/v2/https";
import { defineSecret, defineString } from "firebase-functions/params";

// כלים אדמיניסטרטיביים
import { runSeed } from "./seedDefaults.js";
import { fixSlots } from "./fixSlots.js";

// 🔐 Secrets + Runtime Params
const MONGO_URI = defineSecret("MONGO_URI");
const JWT_SECRET = defineSecret("JWT_SECRET");

// כאן הנחת הבסיס: הגדרת אותם כ-cors.frontend_origin / cors.frontend_origin_2
// בעזרת:
// firebase functions:config:set cors.frontend_origin="https://..." cors.frontend_origin_2="https://..."
const FRONTEND_ORIGIN = defineString("cors.frontend_origin");
const FRONTEND_ORIGIN_2 = defineString("cors.frontend_origin_2");

// ✅ פונקציית Firebase אחת שמרימה את כל ה-Express API
export const api = onRequest(
  {
    secrets: [MONGO_URI, JWT_SECRET],
  },
  async (req, res) => {
    // ערכים מתוך parameters / Secrets
    const mongoUri = MONGO_URI.value();
    const jwtSecret = JWT_SECRET.value();
    const frontendOrigin = FRONTEND_ORIGIN.value();
    const frontendOrigin2 = FRONTEND_ORIGIN_2.value();

    // לוגים בלי לחשוף סודות
    console.log("📦 JWT_SECRET loaded:", !!jwtSecret);
    console.log(
      "🌐 Allowed origins:",
      [frontendOrigin, frontendOrigin2].filter(Boolean)
    );
    console.log("🗄️ Using MONGO_URI from Secret");

    // יצירת אפליקציית Express לכל בקשה
    const app = express();
    app.use(express.json());

    const __filename = fileURLToPath(import.meta.url);
    const __dirname = path.dirname(__filename);

    // Static files (אם צריך)
    app.use(express.static(path.join(process.cwd(), "public")));

    // ✅ CORS לפי origins מה-params
    const allowedOrigins = [frontendOrigin, frontendOrigin2].filter(Boolean);

    app.use(
      cors({
        origin: (origin, callback) => {
          // מאפשר גם בקשות בלי Origin (Postman, curl)
          if (!origin) return callback(null, true);
          if (allowedOrigins.length === 0 || allowedOrigins.includes(origin)) {
            return callback(null, true);
          }
          console.warn("❌ Blocked CORS origin:", origin);
          return callback(new Error("Not allowed by CORS"));
        },
        credentials: true,
        allowedHeaders: ["Content-Type", "Authorization"],
        exposedHeaders: ["Content-Length", "Content-Disposition"],
      })
    );

    // 🔗 חיבור למסד הנתונים עם URI שבא מה-Secret
    await connectDB(mongoUri);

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

    // 🔐 Endpoint להרצת seed ידנית (מומלץ לשים עליו בדיקת ADMIN ב-JWT)
    app.post("/api/admin/run-seed", async (req2, res2) => {
      try {
        console.log("🚀 Manual seed trigger called");
        await runSeed(mongoUri);
        res2.json({ ok: true, message: "Seed completed" });
      } catch (err) {
        console.error("❌ Seed error:", err);
        res2.status(500).json({ error: "Seed failed" });
      }
    });

    // 🔐 Endpoint נוסף לתיקון slots
    app.post("/api/admin/fix-slots", async (req2, res2) => {
      try {
        console.log("🛠  Manual fixSlots trigger called");
        await fixSlots(mongoUri);
        res2.json({ ok: true, message: "Slots fixed successfully" });
      } catch (err) {
        console.error("❌ fixSlots error:", err);
        res2.status(500).json({ error: "Failed to fix slots" });
      }
    });

    // בדיקה אם ה-API פועל
    app.get("/", (req, res) => {
      res.json({ message: "API is running" });
    });

    // מעביר את הבקשה ל-Express
    app(req, res);
  }
);
