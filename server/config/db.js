// server/config/db.js
import mongoose from "mongoose";

export async function connectDB() {
  try {
    const conn = await mongoose.connect(process.env.MONGO_URI);
    console.log("[DB] Connected:", conn.connection.name);
  } catch (err) {
    console.error("[DB] Connection error:", err.message);
    process.exit(1);
  }
}
