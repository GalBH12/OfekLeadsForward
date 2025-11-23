// server/index.js
import dotenv from "dotenv";
dotenv.config();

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

const app = express();
app.use(express.json());

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// קבצים סטטיים, כולל default-avatar.png
app.use(express.static(path.join(process.cwd(), "public")));

// Env & constants
const MONGO_URI =
  process.env.MONGO_URI || "mongodb://127.0.0.1:27017/map-app";
const FRONTEND_ORIGIN = process.env.FRONTEND_ORIGIN;
const FRONTEND_ORIGIN_2 = process.env.FRONTEND_ORIGIN_2;

// הוספת הדפסת ה-JWT_SECRET
const JWT_SECRET = process.env.JWT_SECRET || "dev-secret";
console.log("JWT_SECRET:", JWT_SECRET);

app.use(
  cors({
    origin: [FRONTEND_ORIGIN, FRONTEND_ORIGIN_2].filter(Boolean),
    credentials: true,
    allowedHeaders: ["Content-Type", "Authorization"],
    exposedHeaders: ["Content-Length", "Content-Disposition"],
  })
);

// חיבור DB
connectDB(MONGO_URI);

// 👇 פונקציה שעושה app.use רק אם זה ראוטר תקין
function safeUse(pathPrefix, handler, name) {
  if (typeof handler === "function") {
    console.log(`✅ Mounting router '${name}' on ${pathPrefix}`);
    app.use(pathPrefix, handler);
  } else {
    console.error(
      `❌ Router '${name}' is NOT a function. Got:`,
      handler
    );
  }
}

// חיבור כל הראוטים תחת /api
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

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
