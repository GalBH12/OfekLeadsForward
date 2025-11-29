// server/config/db.js
import mongoose from "mongoose";

let isConnected = false; // 👈 למנוע חיבור כפול בכל בקשה

export async function connectDB(MONGO_URI) {
  if (isConnected) {
    // כבר מחוברים – לא ננסה שוב
    return;
  }

  if (!MONGO_URI) {
    console.error("❌ [DB] MONGO_URI is missing");
    throw new Error("MONGO_URI missing");
  }

  try {
    console.log("🌐 [DB] Connecting to MongoDB...");
    await mongoose.connect(MONGO_URI, {
      serverSelectionTimeoutMS: 10000, // ⏱️ אם אין חיבור → נפסיק אחרי 10 שניות
    });

    isConnected = true;
    console.log("✅ [DB] Connected:", mongoose.connection.name);
  } catch (err) {
    console.error("❌ [DB] Connection error:", err.message);
    throw err; // 👈 חשוב! לא לעשות process.exit() ב-Cloud Run
  }
}
