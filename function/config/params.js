// server/config/params.js
import { defineSecret, defineString } from "firebase-functions/params";

export const MONGO_URI = defineSecret("MONGO_URI");
export const JWT_SECRET = defineSecret("JWT_SECRET");
export const GMAIL_USER = defineSecret("GMAIL_USER");
export const GMAIL_PASS = defineSecret("GMAIL_PASS");

export const FRONTEND_ORIGIN = defineString("cors.frontend_origin");
export const FRONTEND_ORIGIN_2 = defineString("cors.frontend_origin_2");