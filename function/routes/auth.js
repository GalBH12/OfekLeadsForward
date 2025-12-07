/**
 * Authentication Routes
 * ---------------------
 * This file contains all authentication-related API endpoints for user registration,
 * login, password reset, and protected route access.
 * 
 * Dependencies:
 * - express: For routing and handling HTTP requests.
 * - bcrypt: For secure password hashing and verification.
 * - nodemailer: For sending password reset codes via email.
 * - jwt.js: For JWT token generation and verification.
 * - usershema.js: Mongoose user model.
 * - seedDefaults.js: Seeds default data for new users.
 * - params.js: Contains configuration parameters for email.
 */

import express from "express";
import bcrypt from "bcrypt";
import nodemailer from "nodemailer";
import { verifyToken } from "../config/jwt.js";

import User from "../models/usershema.js";
import { signToken } from "../config/jwt.js";
import { seedForNewUser } from "../seedDefaults.js";
import { GMAIL_USER, GMAIL_PASS } from "../config/params.js";

const router = express.Router();

/**
 * POST /api/register
 * ------------------
 * Registers a new user.
 * - Validates required fields (email, password, displayName).
 * - Checks for existing user by email.
 * - Hashes the password.
 * - Creates a new user document.
 * - Seeds default data for the new user.
 * - Generates a JWT token for the user.
 * - Returns token and user info.
 */
router.post("/register", async (req, res) => {
  console.log("[REGISTER] body:", JSON.stringify(req.body, null, 2));
  try {
    const { email, password, displayName, unitId, gender, role } = req.body;

    if (!email || !password || !displayName) {
      return res.status(400).json({ error: "Missing required fields" });
    }

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(409).json({ error: "User already exists" });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    // username מהאימייל
    const username = req.body.username;
    const newUser = await User.create({
      email,
      username,
      passwordHash,
      displayName,
      unitId: unitId || null,
      gender: gender || null,
      role: role || "soldier",
      motivationalMessage: "",
    });

    // seed ברירת מחדל למשתמש חדש
    try {
      await seedForNewUser();
    } catch (seedErr) {
      console.error("⚠️  Seed failed after user registration:", seedErr);
    }

    const token = signToken({
      userId: newUser._id,
      email: newUser.email,
      role: newUser.role,
      unitId: newUser.unitId,
      username: newUser.username,
      displayName: newUser.displayName,
      gender: newUser.gender,
    });

    res.json({
      token,
      user: {
        id: newUser._id,
        email: newUser.email,
        displayName: newUser.displayName,
        unitId: newUser.unitId,
        gender: newUser.gender,
        role: newUser.role,
      },
    });
  } catch (err) {
    console.error("Register error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

/**
 * POST /api/login
 * ---------------
 * Authenticates a user.
 * - Accepts email or username and password.
 * - Finds user by email or username.
 * - Verifies password using bcrypt.
 * - Generates a JWT token on success.
 * - Returns token and basic user info.
 */
router.post("/login", async (req, res) => {
  console.log("[LOGIN] start. body:", JSON.stringify(req.body, null, 2));
  try {
    const { emailOrUsername, password } = req.body;

    if (!emailOrUsername || !password) {
      console.log("[LOGIN] missing emailOrUsername or password");
      return res
        .status(400)
        .json({ message: "יש להזין אימייל/שם משתמש וסיסמה" });
    }

    console.log("[LOGIN] before User.findOne");
    const user = await User.findOne({
      $or: [{ email: emailOrUsername }, { username: emailOrUsername }],
    });
    console.log("[LOGIN] after User.findOne. user found?", !!user);

    if (!user) {
      console.log("[LOGIN] no user found");
      return res.status(400).json({ error: "User not found" });
    }

    console.log("[LOGIN] before bcrypt.compare");
    const match = await bcrypt.compare(password, user.passwordHash);
    console.log("[LOGIN] after bcrypt.compare. match?", match);

    if (!match) {
      console.log("[LOGIN] wrong password");
      return res.status(400).json({ error: "Wrong password" });
    }

    console.log("[LOGIN] before signToken");
    const token = signToken({
      userId: user._id,
      email: user.email,
      role: user.role,
      unitId: user.unitId,
      username: user.username,
      displayName: user.displayName,
      gender: user.gender,
    });
    console.log("[LOGIN] after signToken");

    console.log("[LOGIN] success, sending response");
    return res.json({
      token,
      user: {
        email: user.email,
        username: user.username,
        role: user.role,
      },
    });
  } catch (err) {
    console.error("Login error:", err);
    return res.status(500).json({ message: "שגיאת שרת" });
  }
});

/**
 * POST /api/request-reset-code
 * ----------------------------
 * Initiates password reset process.
 * - Accepts user's email.
 * - Generates a 6-digit reset code if user exists.
 * - Saves code and expiration to user document.
 * - Sends code via email using nodemailer.
 * - Always returns a generic message to avoid revealing user existence.
 */
router.post("/request-reset-code", async (req, res) => {
  console.log("[REQUEST RESET CODE] body:", JSON.stringify(req.body, null, 2));
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({ error: "חסר אימייל" });
    }

    const user = await User.findOne({ email });

    // לא חושפים אם המשתמש קיים או לא
    if (!user) {
      return res.json({ message: "אם המשתמש קיים, נשלח קוד איפוס" });
    }

    const code = Math.floor(100000 + Math.random() * 900000).toString();
    user.resetCode = code;
    user.resetCodeExpires = Date.now() + 1000 * 60 * 10; // 10 דקות
    await user.save();

    const gmailUser = process.env.GMAIL_USER || GMAIL_USER.value();
    const gmailPass = process.env.GMAIL_PASS || GMAIL_PASS.value();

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
    return res
      .status(500)
      .json({ error: "Server error", details: String(err) });
  }
});

/**
 * POST /api/reset-password-with-code
 * ----------------------------------
 * Resets user's password using a code.
 * - Accepts email, reset code, and new password.
 * - Validates code and expiration.
 * - Hashes and updates the new password.
 * - Clears reset code and expiration.
 * - Returns success status.
 */
router.post("/reset-password-with-code", async (req, res) => {
  console.log(
    "[RESET PASSWORD WITH CODE] body:",
    JSON.stringify(req.body, null, 2)
  );
  try {
    const { email, code, password } = req.body;

    if (!email || !code || !password) {
      return res.status(400).json({ error: "שדות חסרים" });
    }

    const user = await User.findOne({
      email,
      resetCode: code,
      resetCodeExpires: { $gt: Date.now() },
    });

    if (!user) {
      return res.status(400).json({ error: "קוד לא תקין או פג תוקף" });
    }

    user.passwordHash = await bcrypt.hash(password, 10);
    user.resetCode = undefined;
    user.resetCodeExpires = undefined;
    await user.save();

    res.json({ success: true });
  } catch (err) {
    console.error("Reset password with code error:", err);
    res.status(500).json({ error: "Server error" });
  }
});

/**
 * GET /api/protected
 * ------------------
 * Example of a protected route.
 * - Requires Authorization header with Bearer token.
 * - Verifies JWT token.
 * - Returns protected data and user payload if valid.
 */
router.get("/protected", (req, res) => {
  console.log("[PROTECTED] headers:", JSON.stringify(req.headers, null, 2));
  const authHeader = req.headers.authorization;
  if (!authHeader) return res.status(401).json({ error: "Missing token" });

  const token = authHeader.replace("Bearer ", "");
  const payload = verifyToken(token);
  if (!payload) return res.status(401).json({ error: "Invalid token" });

  res.json({ message: "Protected data", user: payload });
});

export default router;