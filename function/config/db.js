// server/config/db.js

// ===============================
// Imports
// ===============================
// Import mongoose for MongoDB connection management
import mongoose from "mongoose";

// ===============================
// Connection State
// ===============================
// Track if a connection to MongoDB is already established
let isConnected = false;

// ===============================
// Main DB Connection Function
// ===============================
// Attempts to connect to MongoDB using the provided URI.
// Prevents redundant connections by checking isConnected.
// Throws an error if the URI is missing.
// Logs connection status and errors for debugging.
export async function connectDB(MONGO_URI) {
  // Skip connection if already connected
  if (isConnected) {
    // Already connected – do not reconnect
    return;
  }

  // Validate that a MongoDB URI was provided
  if (!MONGO_URI) {
    console.error("❌ [DB] MONGO_URI is missing");
    throw new Error("MONGO_URI missing");
  }

  try {
    // Initiate connection to MongoDB
    console.log("🌐 [DB] Connecting to MongoDB...");
    await mongoose.connect(MONGO_URI, {
      serverSelectionTimeoutMS: 10000, // Abort after 10 seconds if unable to connect
    });

    // Update connection state and log success
    isConnected = true;
    console.log("✅ [DB] Connected:", mongoose.connection.name);
  } catch (err) {
    // Log and propagate connection errors
    console.error("❌ [DB] Connection error:", err.message);
    throw err; // Important: Do not call process.exit() in Cloud Run environments
  }
}
