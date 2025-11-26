// server/routes/auth.js
import express from "express";
import bcrypt from "bcrypt";
import nodemailer from "nodemailer";
import { verifyToken } from "../config/jwt.js";

import User from "../models/usershema.js";
import { signToken } from "../config/jwt.js";
import { seedForNewUser } from "../seedDefaults.js";
import { GMAIL_USER, GMAIL_PASS } from "../config/params.js";

const router = express.Router();

/* =========================
   POST /api/register
   ========================= */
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
    const username = email.split("@")[0];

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

/* =========================
   POST /api/login
   ========================= */
router.post("/login", async (req, res) => {
  console.log("[LOGIN] body:", JSON.stringify(req.body, null, 2));
  try {
    const { emailOrUsername, password } = req.body;
    if (!emailOrUsername || !password) {
      return res
        .status(400)
        .json({ message: "יש להזין אימייל/שם משתמש וסיסמה" });
    }

    const user = await User.findOne({
      $or: [{ email: emailOrUsername }, { username: emailOrUsername }],
    });

    if (!user) return res.status(400).json({ error: "User not found" });

    const match = await bcrypt.compare(password, user.passwordHash);
    if (!match) return res.status(400).json({ error: "Wrong password" });

    const token = signToken({ userId: user._id, role: user.role });

    res.json({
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

/* =========================
   POST /api/request-reset-code
   ========================= */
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

/* =========================
   POST /api/reset-password-with-code
   ========================= */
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

/* =========================
   GET /api/protected
   ========================= */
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