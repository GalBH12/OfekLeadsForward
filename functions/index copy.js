import { onRequest } from "firebase-functions/v2/https";
import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

// לטעון env
dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json());

// CORS – כמו שיש לך בשרת המקומי
const FRONTEND_ORIGIN = process.env.FRONTEND_ORIGIN;
const FRONTEND_ORIGIN_2 = process.env.FRONTEND_ORIGIN_2;

app.use(
  cors({
    origin: [FRONTEND_ORIGIN, FRONTEND_ORIGIN_2].filter(Boolean),
    credentials: true,
    allowedHeaders: ["Content-Type", "Authorization"],
    exposedHeaders: ["Content-Length", "Content-Disposition"],
  })
);

// חיבור למונגו
const MONGO_URI =
  process.env.MONGO_URI || "mongodb://127.0.0.1:27017/map-app";

mongoose
  .connect(MONGO_URI)
  .then(() => console.log("[DB] Connected from Firebase Function"))
  .catch((err) => console.error("[DB] Connection error:", err?.message || err));

// ====== כאן מייבאים את כל הראוטרים שיש לך בתיקיית routes של הפונקציות ======
import authRoutes from "./routes/authRoutes.js";
import userRoutes from "./routes/userRoutes.js";
import importantMessageRoutes from "./routes/importantMessages.js";
import articleRoutes from "./routes/articles.js";
import documentRoutes from "./routes/documents.js";
import testsRoutes from "./routes/tests.js";
import questionBankRoutes from "./routes/questionBankRoutes.js";
import bookletsRoutes from "./routes/bookletsRoutes.js";
import checklistRoutes from "./routes/checklist.js";

// לשרת סטטי (אם צריך avatar וכד')
app.use(express.static(path.join(__dirname, "public")));

// מונט ראוטרים (כמו בשרת המקומי שלך)
app.use("/api", authRoutes);
app.use("/api", userRoutes);
app.use("/api", importantMessageRoutes);
app.use("/api/articles", articleRoutes);
app.use("/api", documentRoutes);
app.use("/api", testsRoutes);
app.use("/api", questionBankRoutes);
app.use("/api", bookletsRoutes);
app.use("/api", checklistRoutes);

export const api = onRequest(app);
