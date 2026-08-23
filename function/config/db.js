// server/config/db.js

// ===============================
// Imports
// ===============================
// Import Firestore client from the official SDK
import { Firestore } from "@google-cloud/firestore";

// ===============================
// Connection State & Instance
// ===============================
// Holds the active Firestore instance once initialized
let dbInstance = null;

// ===============================
// Main DB Connection Function
// ===============================
// Initializes and configuration for Cloud Firestore.
// Prevents redundant initializations by checking dbInstance.
// Logs initialization status and handles project configuration.
export async function connectDB(PROJECT_ID = null) {
  // Skip initialization if already connected/initialized
  if (dbInstance) {
    // Already initialized – return the existing instance
    return dbInstance;
  }

  try {
    console.log("🌐 [DB] Connecting to Cloud Firestore...");

    // Configuration object
    const config = {};
    
    // If running locally, you might pass a specific Google Project ID.
    // If running on Cloud Run / App Engine, Firestore auto-detects credentials.
    if (PROJECT_ID) {
      config.projectId = PROJECT_ID;
    }

    // Initialize the Firestore instance
    dbInstance = new Firestore(config);

    // Verify connection by making a lightweight request (metadata check)
    // In Firestore, there is no explicit "connect" function, so we trigger a quick ping.
    await dbInstance.listCollections();

    console.log("✅ [DB] Connected successfully to Firestore");
    return dbInstance;

  } catch (err) {
    // Log and propagate initialization/connection errors
    console.error("❌ [DB] Firestore connection error:", err.message);
    dbInstance = null; // Reset instance state on failure
    throw err;         // Important: Do not call process.exit() in Cloud Run environments
  }
}

// ===============================
// Export Database Getter
// ===============================
// Allows other files to import 'db' directly to execute queries
export const db = dbInstance || new Firestore();