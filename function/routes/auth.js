/**
 * Authentication Routes
 * ---------------------
 * This file contains all authentication-related API endpoints for user registration,
 * login, password reset, and protected route access mofied for Cloud Firestore.
 */

import express from "express";
import bcrypt from "bcrypt";
import nodemailer from "nodemailer";
import { FieldValue } from "@google-cloud/firestore";
import { createHash, randomInt } from "crypto";
import { signToken } from "../config/jwt.js";
import authMiddleware from "../Middleware/auth.js";
import { clearSessionCookie, setSessionCookie } from "../utils/session.js";

// Import the shared Firestore instance and the user converter
import { db } from "../config/db.js";
import { userConverter } from "../models/usershema.js";
import { seedForNewUser } from "../seedDefaults.js";
import { GMAIL_USER, GMAIL_PASS } from "../config/params.js";

const router = express.Router();

// Reference to the users collection with converter applied
const usersCollection = db.collection("users").withConverter(userConverter);

function limitRequests(name, maxAttempts, windowMs) {
  return async (req, res, next) => {
    try {
      const ip = req.ip || req.socket?.remoteAddress || "unknown";
      const key = createHash("sha256").update(`${name}:${ip}`).digest("hex");
      const ref = db.collection("rateLimits").doc(key);
      const now = Date.now();
      const result = await db.runTransaction(async (transaction) => {
        const snapshot = await transaction.get(ref);
        const data = snapshot.exists ? snapshot.data() : null;
        const expiresAt = Number(data?.expiresAt || 0);
        if (!data || expiresAt <= now) {
          transaction.set(ref, { name, count: 1, expiresAt: now + windowMs, updatedAt: new Date() });
          return { allowed: true, expiresAt: now + windowMs };
        }
        if (Number(data.count || 0) >= maxAttempts) return { allowed: false, expiresAt };
        transaction.update(ref, { count: FieldValue.increment(1), updatedAt: new Date() });
        return { allowed: true, expiresAt };
      });
      if (!result.allowed) {
        res.setHeader("Retry-After", String(Math.max(1, Math.ceil((result.expiresAt - now) / 1000))));
        return res.status(429).json({ error: "יותר מדי ניסיונות. נסה שוב מאוחר יותר" });
      }
      return next();
    } catch (error) {
      console.error("Rate limit check failed:", error);
      return res.status(503).json({ error: "Authentication temporarily unavailable" });
    }
  };
}

/**
 * POST /api/register
 */
router.post("/register", limitRequests("register", 10, 60 * 60 * 1000), async (req, res) => {
  try {
    const email = String(req.body.email || "").trim().toLowerCase();
    const username = String(req.body.username || "").trim().toLowerCase();
    const password = String(req.body.password || "");
    const displayName = String(req.body.displayName || "").trim();
    const unitId = String(req.body.unitId || "").trim();
    const gender = req.body.gender;

    if (!email || !username || !password || !displayName || !unitId || !["זכר", "נקבה"].includes(gender)) {
      return res.status(400).json({ error: "Missing required fields" });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: "Invalid email" });
    if (!/^[\p{L}\p{N}._-]{3,30}$/u.test(username)) return res.status(400).json({ error: "Invalid username" });
    if (password.length < 8 || password.length > 128) return res.status(400).json({ error: "Password must contain 8-128 characters" });

    // Check for existing user by email
    const existingUserSnapshot = await usersCollection.where("email", "==", email).limit(1).get();
    if (!existingUserSnapshot.empty) {
      return res.status(409).json({ error: "User already exists" });
    }
    const existingUsername = await usersCollection.where("username", "==", username).limit(1).get();
    if (!existingUsername.empty) return res.status(409).json({ error: "Username already exists" });

    const passwordHash = await bcrypt.hash(password, 12);

    const newUserData = {
      email,
      username,
      passwordHash,
      displayName,
      unitId,
      gender,
      // Elevated roles are assigned only by an administrator, never by public registration.
      role: "soldier",
      motivationalMessage: "",
      tokenVersion: 0,
    };

    // Create a new document in Firestore (creates an auto-generated ID)
    const docRef = await usersCollection.add(newUserData);

    // Seed default data for new user
    try {
      await seedForNewUser();
    } catch (seedErr) {
      console.error("⚠️ Seed failed after user registration:", seedErr);
    }

    const token = signToken({
      userId: docRef.id, // Using Firestore generated document ID
      email: newUserData.email,
      role: newUserData.role,
      unitId: newUserData.unitId,
      username: newUserData.username,
      displayName: newUserData.displayName,
      gender: newUserData.gender,
      tokenVersion: 0,
    });

    setSessionCookie(res, token);
    res.json({
      token: "cookie-session",
      user: {
        id: docRef.id,
        email: newUserData.email,
        displayName: newUserData.displayName,
        unitId: newUserData.unitId,
        gender: newUserData.gender,
        role: newUserData.role,
      },
    });
  } catch (err) {
    console.error("Register error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

/**
 * POST /api/login
 */
router.post("/login", limitRequests("login", 30, 15 * 60 * 1000), async (req, res) => {
  try {
    const emailOrUsername = String(req.body.emailOrUsername || "").trim().toLowerCase();
    const password = String(req.body.password || "");

    if (!emailOrUsername || !password) {
      return res.status(400).json({ message: "יש להזין אימייל/שם משתמש וסיסמה" });
    }
    
    // Firestore doesn't do logical OR natively across multiple fields easily in a single predicate,
    // so we perform two lightweight queries (by email or by username) which is very safe and 1:1.
    let userSnapshot = await usersCollection.where("email", "==", emailOrUsername).limit(1).get();
    
    if (userSnapshot.empty) {
      userSnapshot = await usersCollection.where("username", "==", emailOrUsername).limit(1).get();
    }
    
    if (userSnapshot.empty) {
      return res.status(401).json({ message: "שם המשתמש או הסיסמה שגויים" });
    }

    // Get user data and append the document ID
    const userDoc = userSnapshot.docs[0];
    const user = userDoc.data();

    const match = await bcrypt.compare(password, user.passwordHash);

    if (!match) {
      return res.status(401).json({ message: "שם המשתמש או הסיסמה שגויים" });
    }
    const token = signToken({
      userId: userDoc.id,
      email: user.email,
      role: user.role,
      unitId: user.unitId,
      username: user.username,
      displayName: user.displayName,
      gender: user.gender,
      tokenVersion: Number(user.tokenVersion || 0),
    });
    setSessionCookie(res, token);
    return res.json({
      token: "cookie-session",
      user: {
        email: user.email,
        username: user.username,
        role: user.role,
        id: userDoc.id,
        displayName: user.displayName,
        unitId: user.unitId,
        gender: user.gender,
        motivationCompleted: Boolean(user.motivationCompleted),
      },
    });
  } catch (err) {
    console.error("Login error:", err);
    return res.status(500).json({ message: "שגיאת שרת" });
  }
});

/**
 * POST /api/request-reset-code
 */
router.post("/request-reset-code", limitRequests("reset-request", 5, 30 * 60 * 1000), async (req, res) => {
  try {
    const email = String(req.body.email || "").trim().toLowerCase();

    if (!email) {
      return res.status(400).json({ error: "חסר אימייל" });
    }

    const snapshot = await usersCollection.where("email", "==", email).limit(1).get();

    // Do not leak user existence status
    if (snapshot.empty) {
      return res.json({ message: "אם המשתמש קיים, נשלח קוד איפוס" });
    }

    const userDocRef = snapshot.docs[0].ref;
    const code = randomInt(100000, 1000000).toString();
    const resetCodeHash = await bcrypt.hash(code, 10);
    
    // Update fields directly in Firestore
    await userDocRef.update({
      resetCode: null,
      resetCodeHash,
      resetCodeExpires: new Date(Date.now() + 1000 * 60 * 10) // 10 minutes from now
    });

    const gmailUser = process.env.GMAIL_USER || (typeof GMAIL_USER?.value === 'function' ? GMAIL_USER.value() : GMAIL_USER);
    const gmailPass = process.env.GMAIL_PASS || (typeof GMAIL_PASS?.value === 'function' ? GMAIL_PASS.value() : GMAIL_PASS);

    if (!gmailUser || !gmailPass) {
      console.error(
        "❌ GMAIL_USER / GMAIL_PASS missing in environment",
        { gmailUserExists: !!gmailUser, gmailPassExists: !!gmailPass }
      );
      return res.status(500).json({
        error: "Email configuration error on server",
      });
    }

    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: gmailUser,
        pass: gmailPass,
      },
    });

    await transporter.sendMail({
      from: `"Mefaked App Support" <${gmailUser}>`,
      to: email,
      subject: "קוד איפוס סיסמה",
      text: `קוד האיפוס שלך הוא: ${code}`,
    });

    return res.json({ message: "אם המשתמש קיים, נשלח קוד איפוס" });
  } catch (err) {
    console.error("Reset code error:", err);
    return res.status(500).json({ error: "Server error" });
  }
});

/**
 * POST /api/reset-password-with-code
 */
router.post("/reset-password-with-code", limitRequests("reset-confirm", 10, 30 * 60 * 1000), async (req, res) => {
  try {
    const email = String(req.body.email || "").trim().toLowerCase();
    const code = String(req.body.code || "").trim();
    const password = String(req.body.password || "");

    if (!email || !code || !password) {
      return res.status(400).json({ error: "שדות חסרים" });
    }

    if (!/^\d{6}$/.test(code) || password.length < 8 || password.length > 128) {
      return res.status(400).json({ error: "קוד או סיסמה לא תקינים" });
    }
    const snapshot = await usersCollection.where("email", "==", email).limit(1).get();

    if (snapshot.empty) {
      return res.status(400).json({ error: "קוד לא תקין או פג תוקף" });
    }

    const resetData = snapshot.docs[0].data();
    const expiresAt = resetData.resetCodeExpires instanceof Date
      ? resetData.resetCodeExpires
      : resetData.resetCodeExpires?.toDate?.();
    const codeMatches = resetData.resetCodeHash
      ? await bcrypt.compare(code, resetData.resetCodeHash)
      : resetData.resetCode === code;
    if (!codeMatches || !expiresAt || expiresAt.getTime() <= Date.now()) {
      return res.status(400).json({ error: "קוד לא תקין או פג תוקף" });
    }

    const userDocRef = snapshot.docs[0].ref;
    const newPasswordHash = await bcrypt.hash(password, 12);

    // Update password and clear reset tokens (using FieldValue.delete() or setting to null)
    await userDocRef.update({
      passwordHash: newPasswordHash,
      resetCode: null,
      resetCodeHash: null,
      resetCodeExpires: null,
      tokenVersion: FieldValue.increment(1),
    });

    res.json({ success: true });
  } catch (err) {
    console.error("Reset password with code error:", err);
    res.status(500).json({ error: "Server error" });
  }
});

/**
 * GET /api/protected
 */
router.get("/protected", authMiddleware, (req, res) => {
  res.json({ message: "Protected data", user: req.user });
});

router.post("/logout", authMiddleware, async (req, res) => {
  try {
    await usersCollection.doc(String(req.user.userId)).update({ tokenVersion: FieldValue.increment(1) });
    clearSessionCookie(res);
    return res.json({ success: true });
  } catch (error) {
    console.error("Logout failed:", error);
    return res.status(500).json({ error: "Failed to logout" });
  }
});

export default router;
