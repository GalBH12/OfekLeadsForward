import dotenv from "dotenv";
dotenv.config();

import express from "express";
import mongoose from "mongoose";
import nodemailer from "nodemailer";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import User from "./models/usershema.js";
import SportTest from "./models/SportTest.js";
import ImportantMessage from "./models/ImportantMessage.js";
import ImportantMessageSeen from "./models/ImportantMessageSeen.js";
import cors from "cors";
import authMiddleware from "./Middleware/auth.js";
import multer from "multer";
const upload = multer();
import Article from "./models/Article.js";


const app = express();
app.use(express.json());

/* =========================
   Env & constants
   ========================= */
const MONGO_URI = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/map-app";
const JWT_SECRET = process.env.JWT_SECRET || "dev-secret";
const FRONTEND_ORIGIN = process.env.FRONTEND_ORIGIN;
const FRONTEND_ORIGIN_2 = process.env.FRONTEND_ORIGIN_2;

app.use(cors({ origin: true, credentials: true }));

app.use(cors({
  origin: [FRONTEND_ORIGIN, FRONTEND_ORIGIN_2],
  credentials: true
}));

/* =========================
   DB connection
   ========================= */
mongoose
  .connect(MONGO_URI, {
    // Add options if needed
  })
  .then(() => {
    console.log("[DB] Connected");
  })
  .catch((err) => {
    console.error("[DB] Connection error:", err?.message || err);
  });

// Register
app.post("/api/register", async (req, res) => {
  try {
    const { email, username, password, displayName, unitId, gender, role } = req.body;
    if (!email || !username || !password) return res.status(400).json({ error: "Missing fields" });
    const existing = await User.findOne({ $or: [{ email }, { username }] });
    if (existing) return res.status(400).json({ error: "User already exists" });
    const passwordHash = await bcrypt.hash(password, 10);
    const user = new User({ email, username, passwordHash, displayName, unitId, gender, role });
    await user.save();

    // Create JWT token, expires in 7 days
    const token = jwt.sign({ userId: user._id }, JWT_SECRET || "dev-secret", { expiresIn: "7d" });
    res.json({ token, user: { email: user.email, username: user.username, role: user.role } });
  } catch (err) {
    res.status(400).json({ error: "Registration failed" });
  }
});

// Login
app.post("/api/login", async (req, res) => {
  try {
    const { emailOrUsername, password } = req.body;
    if (!emailOrUsername || !password) {
      return res.status(400).json({ message: "יש להזין אימייל/שם משתמש וסיסמה" });
    }
    const user = await User.findOne({
      $or: [
        { email: emailOrUsername },
        { username: emailOrUsername }
      ]
    });
    if (!user) return res.status(400).json({ error: "User not found" });
    const match = await bcrypt.compare(password, user.passwordHash);
    if (!match) return res.status(400).json({ error: "Wrong password" });

    // Create JWT token, expires in 7 days
    const token = jwt.sign(
      { userId: user._id, role: user.role },
      JWT_SECRET || "dev-secret",
      { expiresIn: "7d" }
    );
    res.json({ token, user: { email: user.email, username: user.username, role: user.role } });
  } catch (err) {
    return res.status(500).json({ message: "שגיאת שרת" });
  }
});

// Request reset code (send code to email)
app.post("/api/request-reset-code", async (req, res) => {
  try {
    const { email } = req.body;
    const user = await User.findOne({ email });
    if (!user) return res.json({ message: "אם המשתמש קיים, נשלח קוד איפוס" });

    const code = Math.floor(100000 + Math.random() * 900000).toString(); // 6 digits
    user.resetCode = code;
    user.resetCodeExpires = Date.now() + 1000 * 60 * 10; // 10 minutes
    await user.save();

    // Gmail transporter
    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: process.env.GMAIL_USER,
        pass: process.env.GMAIL_PASS
      }
    });

    await transporter.sendMail({
      from: `"Mefaked App Support" <${process.env.GMAIL_USER}>`,
      to: email,
      subject: "קוד איפוס סיסמה",
      text: `קוד האיפוס שלך הוא: ${code}`
    });

    res.json({ message: "אם המשתמש קיים, נשלח קוד איפוס" });
  } catch (err) {
    console.error("Reset code error:", err);
    res.status(500).json({ error: "Server error" });
  }
});

// Reset password with code
app.post("/api/reset-password-with-code", async (req, res) => {
  try {
    const { email, code, password } = req.body;
    const user = await User.findOne({
      email,
      resetCode: code,
      resetCodeExpires: { $gt: Date.now() }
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

app.get("/api/protected", authMiddleware, (req, res) => {
  res.json({ message: "This is a protected route!", user: req.user });
});

app.get("/api/me", authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.user.userId);
    if (!user) return res.status(404).json({ error: "User not found" });
    res.json({
      _id: user._id,
      displayName: user.displayName,
      email: user.email,
      avatar: user.avatar,
      unitId: user.unitId || "",
      rank: user.rank || "",
      serviceYears: user.serviceYears || "",
      kaba: user.kaba || "",
      gender: user.gender || "",
      role: user.role,
      motivationCompleted: user.motivationCompleted || false,
      stats: user.stats || { testTaken: 0 },
    });
  } catch (err) {
    res.status(500).json({ error: "Server error" });
  }
});

app.get("/api/profile/:nickname", async (req, res) => {
  try {
    const { nickname } = req.params;
    const user = await User.findOne({ displayName: nickname });
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }
    res.json({
      _id: user._id,
      id: user._id,
      nickname: user.nickname,
      displayName: user.displayName,
      email: user.email,
      role: user.role,
      motivationCompleted: user.motivationCompleted || false,
      testTaken: user.testTaken || false
    });
  } catch (err) {
    res.status(500).json({ error: "Server error" });
  }
});

// Upload avatar
app.post("/api/profile/avatar", authMiddleware, upload.single("avatar"), async (req, res) => {
  try {
    console.log("File info:", req.file);
    const user = await User.findById(req.user.userId);
    if (!user) return res.status(404).json({ error: "User not found" });

    user.avatar = {
      data: req.file.buffer,
      contentType: req.file.mimetype
    };
    await user.save();

    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: "Server error" });
  }
});

app.get("/api/profile/avatar/:userId", async (req, res) => {
  const user = await User.findById(req.params.userId);
  if (user && user.avatar && user.avatar.data) {
    res.set("Content-Type", user.avatar.contentType || "image/jpeg");
    res.send(Buffer.from(user.avatar.data));
  } else {
    // Redirect to your default avatar image in the frontend public folder
    res.redirect("/default-avatar.png");
  }
});

app.post("/api/profile/motivation", authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.user.userId);
    if (!user) return res.status(404).json({ error: "User not found" });
    user.motivationQuestions = req.body;
    user.motivationCompleted = true;
    await user.save();
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: "Server error" });
  }
});

app.get("/api/unit/:unitId/soldiers", authMiddleware, async (req, res) => {
  try {
    const soldiers = await User.find({ unitId: req.params.unitId, role: "soldier" });
    res.json(soldiers.map(s => ({
      _id: s._id,
      displayName: s.displayName,
      email: s.email,
      avatar: s.avatar && s.avatar.data
        ? {
            data: Buffer.isBuffer(s.avatar.data)
              ? s.avatar.data.toString("base64")
              : s.avatar.data,
            contentType: s.avatar.contentType
          }
        : undefined,
      unitId: s.unitId || "",
      rank: s.rank || "",
      serviceYears: s.serviceYears || "",
      kaba: s.kaba || "",
      gender: s.gender || "",
      stats: s.stats || { testTaken: 0 },
      motivationForm: s.motivationQuestions || null
    })));
  } catch (err) {
    res.status(500).json({ error: "Server error" });
  }
});

// Save a sport test (requires JWT)
app.post("/api/sport-tests", authMiddleware, async (req, res) => {
  try {
    const { distance, time, pushUps, gender } = req.body;
    if (distance == null || !time || !gender) {
      return res.status(400).json({ error: "Missing fields" });
    }
    const doc = await SportTest.create({
      userId: req.user.userId,
      gender,
      distance,
      time,
      pushUps: pushUps || 0,
      date: new Date()
    });
    res.status(201).json(doc);
  } catch (err) {
    res.status(500).json({ error: "Failed to save sport test" });
  }
});

// Get my sport tests (requires JWT)
app.get("/api/sport-tests/me", authMiddleware, async (req, res) => {
  try {
    const tests = await SportTest.find({ userId: req.user.userId })
      .sort({ createdAt: -1 });
    res.json(tests);
  } catch (err) {
    res.status(500).json({ error: "Failed to load sport tests" });
  }
});

app.get("/api/sport-tests/:soldierId", authMiddleware, async (req, res) => {
  try {
    // Replace SportTest with your actual model name
    const results = await SportTest.find({ userId: req.params.soldierId });
    res.json(results);
  } catch (err) {
    res.status(500).json({ error: "Server error" });
  }
});

function isAdmin(req, res, next) {
  if (req.user && req.user.role === "admin") {
    next();
  } else {
    res.status(403).json({ error: "Unauthorized" });
  }
}

// Get the current message (return the latest saved)
app.get("/api/important-message", async (req, res) => {
  try {
    // return newest by createdAt (requires timestamps) or by _id desc
    const doc = await ImportantMessage.findOne().sort({ createdAt: -1 });
    res.json({ message: doc ? doc.message : "" });
  } catch (err) {
    console.error("Failed to fetch important message:", err);
    res.status(500).json({ message: "" });
  }
});

// Update the message (admin only)
app.post("/api/important-message", authMiddleware, isAdmin, async (req, res) => {
  if (req.body.message) {
    const newMsg = new ImportantMessage({ message: req.body.message });
    await newMsg.save();
    res.json({ success: true, message: newMsg });
  } else {
    res.status(400).json({ error: "Missing message" });
  }
});

// Get unseen important messages for the current user, newest-first
app.get("/api/important-message/unseen", authMiddleware, async (req, res) => {
  try {
    const userId = req.user.userId;
    // get all messages newest first
    const allMsgs = await ImportantMessage.find().sort({ createdAt: -1 });
    const seenMsgs = await ImportantMessageSeen.find({ userId });
    const seenIds = seenMsgs.map(s => s.messageId.toString());
    const unseen = allMsgs.filter(msg => !seenIds.includes(msg._id.toString()));
    // return minimal fields and in newest-first order
    res.json({ unseen: unseen.map(m => ({ _id: m._id, message: m.message, createdAt: m.createdAt })) });
  } catch (err) {
    console.error("Failed to fetch unseen messages:", err);
    res.status(500).json({ unseen: [] });
  }
});

// Mark important message as seen for current user
app.post("/api/important-message/seen", authMiddleware, async (req, res) => {
  const userId = req.user.userId;
  const { messageId } = req.body;
  if (!messageId) return res.status(400).json({ error: "Missing messageId" });

  let doc = await ImportantMessageSeen.findOne({ userId, messageId });
  if (!doc) {
    doc = new ImportantMessageSeen({ userId, messageId });
    await doc.save();
  }
  res.json({ success: true });
});

app.post("/api/articles", authMiddleware, isAdmin, async (req, res) => {
  try {
    const { title, text, image, link, slot = 0 } = req.body;
    if (!title || !image || !link) {
      return res.status(400).json({ error: "Missing required fields" });
    }
    const article = new Article({ title, text, image, link, slot });
    await article.save();
    res.status(201).json({ success: true, article });
  } catch (err) {
    console.error("Failed to upload article:", err);
    res.status(500).json({ error: "Failed to upload article" });
  }
});

app.get("/api/articles", async (req, res) => {
  try {
    const slot = req.query.slot != null ? Number(req.query.slot) : null;
    const filter = slot != null ? { slot } : {};
    const articles = await Article.find(filter).sort({ createdAt: -1 });
    res.json(articles);
  } catch (err) {
    console.error("Failed to fetch articles:", err);
    res.status(500).json({ error: "Failed to fetch articles" });
  }
});

app.put("/api/articles/:id", authMiddleware, isAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { title, text, image, link, slot } = req.body;
    const updated = await Article.findByIdAndUpdate(
      id,
      { title, text, image, link, slot },
      { new: true }
    );
    if (!updated) return res.status(404).json({ error: "Article not found" });
    res.json({ success: true, article: updated });
  } catch (err) {
    console.error("Failed to update article:", err);
    res.status(500).json({ error: "Failed to update article" });
  }
});

app.get("/api/unit/:unitId/commander", authMiddleware, async (req, res) => {
  const commander = await User.findOne({ unitId: req.params.unitId, role: "commander" });
  if (commander) {
    res.json({
      _id: commander._id,
      displayName: commander.displayName,
      email: commander.email,
      avatar: commander.avatar,
      rank: commander.rank,
      unitId: commander.unitId,
      gender: commander.gender
    });
  } else {
    res.json(null);
  }
});

app.get("/api/all-users", authMiddleware, isAdmin, async (req, res) => {
  try {
    const users = await User.find({});
    res.json(users.map(s => ({
      _id: s._id,
      displayName: s.displayName,
      email: s.email,
      avatar: s.avatar && s.avatar.data
        ? {
            data: Buffer.isBuffer(s.avatar.data)
              ? s.avatar.data.toString("base64")
              : s.avatar.data,
            contentType: s.avatar.contentType
          }
        : undefined,
      unitId: s.unitId || "",
      rank: s.rank || "",
      serviceYears: s.serviceYears || "",
      kaba: s.kaba || "",
      gender: s.gender || "",
      role: s.role || "",
      stats: s.stats || { testTaken: 0 },
      motivationForm: s.motivationQuestions || null
    })));
  } catch (err) {
    res.status(500).json({ error: "Server error" });
  }
});

app.listen(3001, () => {
  console.log("Server running on http://localhost:3001");
});