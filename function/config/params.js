// server/config/params.js

// =======================================================
// Imports
// =======================================================
// Import defineSecret and defineString for managing environment variables and secrets in Firebase Functions
import { defineSecret, defineString } from "firebase-functions/params";

// =======================================================
// Secret Parameters
// =======================================================
// Define secrets for sensitive configuration values.
// These are securely stored and accessed via Firebase Functions.
export const MONGO_URI = defineSecret("MONGO_URI");      // MongoDB connection URI
export const JWT_SECRET = defineSecret("JWT_SECRET");    // JWT signing secret
export const GMAIL_USER = defineSecret("GMAIL_USER");    // Gmail username for email sending
export const GMAIL_PASS = defineSecret("GMAIL_PASS");    // Gmail password for email sending

// =======================================================
// String Parameters
// =======================================================
// Define string parameters for non-sensitive configuration values.
// Used for CORS and other frontend-related settings.
export const FRONTEND_ORIGIN = defineString("cors.frontend_origin");      // Main allowed frontend origin for CORS
export const FRONTEND_ORIGIN_2 = defineString("cors.frontend_origin_2");  // Secondary allowed frontend origin for CORS