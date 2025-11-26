// config/jwt.js
import jwt from "jsonwebtoken";
import { defineSecret } from "firebase-functions/params";

// מגדירים את ה-Secret של ה-JWT דרך Firebase params
export const JWT_SECRET = defineSecret("JWT_SECRET");

// פונקציה לחתימת טוקן
export function signToken(payload) {
  const secret = JWT_SECRET.value();

  if (!secret || typeof secret !== "string") {
    throw new Error("JWT_SECRET is missing or invalid");
  }

  return jwt.sign(payload, secret, { expiresIn: "7d" });
}

// אופציונלי – פונקציה לבדיקה / פירוק טוקן
export function verifyToken(token) {
  const secret = JWT_SECRET.value();

  if (!secret || typeof secret !== "string") {
    throw new Error("JWT_SECRET is missing or invalid");
  }

  return jwt.verify(token, secret);
}
