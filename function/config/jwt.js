// config/jwt.js

// =======================================================
// Imports
// =======================================================
// Import jsonwebtoken for JWT operations
import jwt from "jsonwebtoken";
// Import defineSecret for managing secrets in Firebase Functions
import { defineSecret } from "firebase-functions/params";

// =======================================================
// JWT Secret Configuration
// =======================================================
// Define the JWT secret using Firebase params for secure storage
export const JWT_SECRET = defineSecret("JWT_SECRET");

// =======================================================
// Token Signing Function
// =======================================================
// Signs a JWT token with the provided payload and secret.
// Throws an error if the secret is missing or invalid.
// Sets token expiration to 7 days.
export function signToken(payload) {
  const secret = JWT_SECRET.value();

  if (!secret || typeof secret !== "string") {
    throw new Error("JWT_SECRET is missing or invalid");
  }

  return jwt.sign(payload, secret, { expiresIn: "7d" });
}

// =======================================================
// Token Verification Function (Optional)
// =======================================================
// Verifies and decodes a JWT token using the secret.
// Throws an error if the secret is missing or invalid.
export function verifyToken(token) {
  const secret = JWT_SECRET.value();

  if (!secret || typeof secret !== "string") {
    throw new Error("JWT_SECRET is missing or invalid");
  }

  return jwt.verify(token, secret);
}
