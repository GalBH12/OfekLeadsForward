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
const upload = multer({ storage: multer.memoryStorage() });
import Article from "./models/Article.js";
import path from "path";
import fs from "fs";
import ProfessionalTest from "./models/ProfessionalTest.js";
import MikrahotTest from "./models/MikrahotTest.js";
import { fileURLToPath } from "url";

const app = express();
app.use(express.json());

// serve public files (default-avatar.png)
app.use(express.static(path.join(process.cwd(), "public")));

/* =========================
   Env & constants
   ========================= */
const MONGO_URI = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/map-app";
const JWT_SECRET = process.env.JWT_SECRET || "dev-secret";
const FRONTEND_ORIGIN = process.env.FRONTEND_ORIGIN;
const FRONTEND_ORIGIN_2 = process.env.FRONTEND_ORIGIN_2;

app.use(cors({
  origin: [FRONTEND_ORIGIN, FRONTEND_ORIGIN_2].filter(Boolean),
  credentials: true,
  allowedHeaders: ["Content-Type", "Authorization"],
  exposedHeaders: ["Content-Length", "Content-Disposition"]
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

// GET /api/me - קבלת פרטי המשתמש המחובר
app.get("/api/me", authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.user.userId).select('-passwordHash');
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }
    res.json({
      userId: user._id,
      email: user.email,
      username: user.username,
      displayName: user.displayName,
      unitId: user.unitId,
      gender: user.gender,
      role: user.role,
      motivationalMessage: user.motivationalMessage,
      motivationCompleted: user.motivationCompleted || false  // וודא שזה מוחזר
    });
  } catch (err) {
    console.error("Error fetching user:", err);
    res.status(500).json({ error: "Failed to fetch user" });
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

// POST /api/profile/motivation - שמירת טופס מוטיבציה
app.post("/api/profile/motivation", authMiddleware, async (req, res) => {
  try {
    const answers = req.body;
    const userId = req.user.userId;

    const user = await User.findByIdAndUpdate(
      userId,
      { 
        motivationQuestions: answers,
        motivationCompleted: true  // חשוב! עדכן את השדה
      },
      { new: true }
    ).select('-passwordHash');

    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    res.json({ success: true, user });
  } catch (err) {
    console.error("Error saving motivation:", err);
    res.status(500).json({ error: "Failed to save motivation" });
  }
});

app.post("/api/user/motivational-message", authMiddleware, async (req, res) => {
  try {
    const { motivationQuestions } = req.body;
    const userId = req.user.userId;

    const user = await User.findByIdAndUpdate(
      userId,
      { 
        motivationQuestions, 
        motivationCompleted: true  // סמן שהשלים
      },
      { new: true }
    ).select('-passwordHash');

    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    res.json({ success: true, user });
  } catch (err) {
    console.error("Error saving motivational questions:", err);
    res.status(500).json({ error: "Failed to save motivational questions" });
  }
});

app.get("/api/unit/:unitId/soldiers", authMiddleware, async (req, res) => {
  try {
    const soldiers = await User.find({ unitId: req.params.unitId, role: "soldier" });
    const token = req.headers.authorization && req.headers.authorization.split(" ")[1];
    // decode token (best-effort) to allow admin to see the commander note text
    let decoded = null;
    try { if (token) decoded = jwt.verify(token, JWT_SECRET || "dev-secret"); } catch (e) { decoded = null; }

    // allow commanders of this unit to see notes as well
    let allowCommanderView = false;
    if (decoded && decoded.role === "commander") {
      try {
        const commander = await User.findById(decoded.userId).lean();
        if (commander && commander.unitId && commander.unitId === req.params.unitId) allowCommanderView = true;
      } catch (e) { /* ignore */ }
    }

    res.json(soldiers.map(s => {
       const docs = {};
       if (s.documents && s.documents.hod) {
         docs.hod = { filename: s.documents.hod.filename, url: `/api/soldier/${s._id}/documents/hod${token ? `?token=${token}` : ""}` };
       }
       if (s.documents && s.documents.interview) {
        const interviewObj = { filename: s.documents.interview.filename, url: `/api/soldier/${s._id}/documents/interview${token ? `?token=${token}` : ""}` };
        // include commander note for admins OR commander of this same unit
        if ((decoded && decoded.role === "admin") || allowCommanderView) {
          if (s.documents.interview.note) {
           interviewObj.note = {
             shimur: s.documents.interview.note.shimur ?? undefined,
             shipur: s.documents.interview.note.shipur ?? undefined
           };
          }
         }
         docs.interview = interviewObj;
       }
       return {
         _id: s._id,
         displayName: s.displayName,
         email: s.email,
         avatar: s.avatar && s.avatar.data
          ? {
              data: Buffer.isBuffer(s.avatar.data) ? s.avatar.data.toString("base64") : s.avatar.data,
              contentType: s.avatar.contentType
            }
          : undefined,
        unitId: s.unitId || "",
        rank: s.rank || "",
        serviceYears: s.serviceYears || "",
        kaba: s.kaba || "",
        gender: s.gender || "",
        stats: s.stats || { testTaken: 0 },
        motivationForm: s.motivationQuestions || null,
        documents: Object.keys(docs).length ? docs : undefined
      };
    }));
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

// POST /api/articles - יצירת כתבה חדשה
app.post("/api/articles", authMiddleware, async (req, res) => {
  try {
    const { title, text, image, link, slot = 0 } = req.body;
    const user = req.user;

    if (!title || !image || !link) {
      return res.status(400).json({ error: "Missing required fields" });
    }

    // 👇 מצא את המספר הבא הגלובלי (לא לפי slot!)
    const allArticles = await Article.find().sort({ createdAt: 1 });
    const existingGroupIds = allArticles
      .map(a => a.articleGroupId)
      .filter(id => id && id.startsWith('article_'))
      .map(id => parseInt(id.replace('article_', '')))
      .filter(num => !isNaN(num));
    
    const nextIndex = existingGroupIds.length > 0 
      ? Math.max(...existingGroupIds) + 1 
      : 0;
    const articleGroupId = `article_${nextIndex}`;

    // בדיקת הרשאות
    if (user.role === 'admin') {
      // Admin מוסיף כתבה ל-slot הנוכחי
      const article = new Article({ title, text, image, link, slot, articleGroupId });
      await article.save();

      // אם זה slot כללי (0 או 1), הוסף גם לכל היחידות
      if (slot === 0 || slot === 1) {
        const allUsers = await User.find({ unitId: { $exists: true, $ne: null, $ne: "" } });
        const uniqueUnits = [...new Set(allUsers.map(u => u.unitId))];
                
        for (const unitId of uniqueUnits) {
          const unitSlot = slot === 0 ? unitId : `${unitId}_1`;
          
          // בדוק אם כבר קיים
          const exists = await Article.findOne({ articleGroupId, slot: unitSlot });
          if (!exists) {
            await Article.create({ title, text, image, link, slot: unitSlot, articleGroupId });
          }
        }
      }

      return res.status(201).json({ success: true, article });

    } else if (user.role === 'commander') {
      // Commander רק ל-slot של היחידה שלו
      const commander = await User.findById(user.userId);
      if (!commander || !commander.unitId) {
        return res.status(403).json({ error: 'אין הרשאה - unitId לא נמצא' });
      }
      
      const slotStr = String(slot);
      const commanderUnit = String(commander.unitId);
      
      if (slotStr !== commanderUnit && !slotStr.startsWith(commanderUnit + "_")) {
        return res.status(403).json({ error: 'אין הרשאה להוסיף כתבה ליחידה זו' });
      }

      const article = new Article({ title, text, image, link, slot, articleGroupId });
      await article.save();
      return res.status(201).json({ success: true, article });

    } else {
      return res.status(403).json({ error: 'אין הרשאה' });
    }
  } catch (err) {
    console.error("Failed to upload article:", err);
    res.status(500).json({ error: "Failed to upload article" });
  }
});

// GET /api/articles - with optional slot filter
app.get("/api/articles", async (req, res) => {
  try {
    let { slot } = req.query;
    ("📥 Fetching articles with slot:", slot, "Type:", typeof slot);
    
    // המר slot למספר אם זה נראה כמו מספר
    if (slot !== undefined) {
      const parsedSlot = Number(slot);
      // אם זה מספר תקין, השתמש בו. אחרת השאר string
      if (!isNaN(parsedSlot) && String(parsedSlot) === slot) {
        slot = parsedSlot;
      }
    }   
    const query = slot !== undefined ? { slot } : {};    
    const articles = await Article.find(query).sort({ createdAt: 1 });
    
    
    // הדפס את כל ה-slots שנמצאו
    if (articles.length > 0) {
      ("📊 Articles slots:", articles.map(a => ({ 
        id: a._id, 
        slot: a.slot, 
        slotType: typeof a.slot,
        groupId: a.articleGroupId,
        title: a.title.substring(0, 30) 
      })));
    }
    
    res.json(articles);
  } catch (err) {
    console.error("❌ Error fetching articles:", err);
    res.status(500).json({ error: "Failed to fetch articles" });
  }
});

// PUT /api/articles/:id - עריכת כתבה
app.put("/api/articles/:id", authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    const { title, text, image, link, slot } = req.body;
    const user = req.user;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: 'Invalid article ID' });
    }

    const article = await Article.findById(id);
    if (!article) {
      return res.status(404).json({ error: 'Article not found' });
    }

    const articleGroupId = article.articleGroupId;
    const originalSlot = article.slot;
    
    // בדיקת הרשאות
    if (user.role === 'admin') {
      // אדמין עורך כתבה ב-slot 0 או 1
      if ((originalSlot === 0 || originalSlot === 1) && articleGroupId) {
        const allUsers = await User.find({ unitId: { $exists: true, $ne: null, $ne: "" } });
        const uniqueUnits = [...new Set(allUsers.map(u => u.unitId))];
                
        // עדכן רק את ה-slot המתאים: 0→unitId, 1→unitId_1
        for (const unitId of uniqueUnits) {
          const unitSlot = originalSlot === 0 ? unitId : `${unitId}_1`;
          
          const updateResult = await Article.updateMany(
            { 
              articleGroupId: articleGroupId,
              slot: unitSlot 
            },
            { $set: { title, text, image, link } }
          );
        }
      }
      
      // עדכן את הכתבה המקורית
      article.title = title;
      article.text = text;
      article.image = image;
      article.link = link;
      await article.save();

      return res.json({ success: true, article });

    } else if (user.role === 'commander') {
      const commander = await User.findById(user.userId);
      if (!commander || !commander.unitId) {
        return res.status(403).json({ error: 'אין הרשאה - unitId לא נמצא' });
      }
      
      const articleSlotStr = String(article.slot);
      const commanderUnit = String(commander.unitId);
      
      // מפקד יכול לערוך רק את ה-slots של היחידה שלו
      if (articleSlotStr !== commanderUnit && !articleSlotStr.startsWith(commanderUnit + "_")) {
        return res.status(403).json({ error: 'אין הרשאה לערוך כתבה זו' });
      }

      // ⭐ מפקד עורך רק את ה-slot הספציפי, לא גם את השני!
      article.title = title;
      article.text = text;
      article.image = image;
      article.link = link;
      // אל תשנה את slot!
      
      await article.save();
      return res.json({ success: true, article });

    } else {
      return res.status(403).json({ error: 'אין הרשאה' });
    }

  } catch (err) {
    console.error("Failed to update article:", err);
    res.status(500).json({ error: "Failed to update article" });
  }
});

// DELETE /api/articles/:id - מחיקת כתבה
app.delete("/api/articles/:id", authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    const user = req.user;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: 'Invalid article ID' });
    }

    const article = await Article.findById(id);
    if (!article) {
      return res.status(404).json({ error: 'Article not found' });
    }

    const articleGroupId = article.articleGroupId;
    const originalSlot = article.slot;

    if (user.role === 'admin') {
      // מחק את הכתבה המקורית
      await Article.findByIdAndDelete(id);

      // אם זה slot כללי (0 או 1) ויש articleGroupId, מחק גם מכל היחידות
      if ((originalSlot === 0 || originalSlot === 1) && articleGroupId) {
        const allUsers = await User.find({ unitId: { $exists: true, $ne: null, $ne: "" } });
        const uniqueUnits = [...new Set(allUsers.map(u => u.unitId))];
                
        for (const unitId of uniqueUnits) {
          const unitSlot = originalSlot === 0 ? unitId : `${unitId}_1`;
          
          const deleteResult = await Article.deleteMany({ 
            articleGroupId, 
            slot: unitSlot 
          });
        }        
      }

      return res.json({ success: true, message: 'Article deleted successfully' });

    } else if (user.role === 'commander') {
      const commander = await User.findById(user.userId);
      if (!commander || !commander.unitId) {
        return res.status(403).json({ error: 'אין הרשאה - unitId לא נמצא' });
      }
      
      const articleSlotStr = String(article.slot);
      const commanderUnit = String(commander.unitId);
      
      if (articleSlotStr !== commanderUnit && !articleSlotStr.startsWith(commanderUnit + "_")) {
        return res.status(403).json({ error: 'אין הרשאה למחוק כתבה זו' });
      }

      await Article.findByIdAndDelete(id);
      return res.json({ success: true, message: 'Article deleted successfully' });

    } else {
      return res.status(403).json({ error: 'אין הרשאה' });
    }
  } catch (err) {
    console.error("Failed to delete article:", err);
    res.status(500).json({ error: "Failed to delete article" });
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
    const token = req.headers.authorization && req.headers.authorization.split(" ")[1];
    // Only admin calls this endpoint (isAdmin middleware), include interview note if present
    res.json(users.map(s => {
       const docs = {};
       if (s.documents && s.documents.hod) docs.hod = { filename: s.documents.hod.filename, url: `/api/soldier/${s._id}/documents/hod${token ? `?token=${token}` : ""}` };
       if (s.documents && s.documents.interview) docs.interview = { filename: s.documents.interview.filename, url: `/api/soldier/${s._id}/documents/interview${token ? `?token=${token}` : ""}` };
      if (s.documents && s.documents.interview && s.documents.interview.note) {
        docs.interview = docs.interview || {};
        docs.interview.note = {
          shimur: s.documents.interview.note.shimur ?? undefined,
          shipur: s.documents.interview.note.shipur ?? undefined
        };
      }
       return {
         _id: s._id,
         displayName: s.displayName,
         email: s.email,
         avatar: s.avatar && s.avatar.data
          ? {
              data: Buffer.isBuffer(s.avatar.data) ? s.avatar.data.toString("base64") : s.avatar.data,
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
        motivationForm: s.motivationQuestions || null,
        documents: Object.keys(docs).length ? docs : undefined
      };
    }));
  } catch (err) {
    res.status(500).json({ error: "Server error" });
  }
});

// GET /api/all-units - קבלת כל היחידות (admin only)
app.get("/api/all-units", authMiddleware, isAdmin, async (req, res) => {
  try {
    const units = await User.distinct("unitId");
    const result = units
      .filter(u => u != null && u !== "")
      .map(unitId => ({ unitId, unitName: unitId }));
    res.json(result);
  } catch (err) {
    console.error("Error fetching units:", err);
    res.status(500).json({ error: "Failed to fetch units" });
  }
});

// Helper: verify token (used for optional token in query)
const verifyToken = (token) => {
  try {
    return jwt.verify(token, JWT_SECRET || "dev-secret");
  } catch (e) {
    return null;
  }
};

/*
  Save uploaded PDF to the user's document fields (stored in DB).
  Expected form-data: file=<file>, type=hod|interview
  Only the owner (same user) or admin can upload to a soldier's record.
*/
/*
  Save uploaded PDF to the user's document fields (stored in DB).
  Expected form-data: file=<file>, type=hod|interview
  Only the owner (same user) or admin can upload to a soldier's record.
*/
app.post(
  "/api/soldier/:id/documents",
  authMiddleware,
  upload.single("file"),
  async (req, res) => {
    try {
      const targetId = req.params.id;
      const requester = req.user;
      const allowed = await canManageOrViewDocs(requester, targetId);
      if (!allowed) return res.status(403).json({ error: "Unauthorized" });

      if (!req.file) return res.status(400).json({ error: "No file uploaded" });
      const type = req.body.type;
      if (!["hod", "interview"].includes(type)) {
        return res.status(400).json({ error: "Invalid document type" });
      }
      const user = await User.findById(targetId);
      if (!user) return res.status(404).json({ error: "User not found" });

      user.documents = user.documents || {};
      const finalFilename = req.body && req.body.filename ? req.body.filename : req.file.originalname;
      user.documents[type] = {
        data: req.file.buffer,
        contentType: req.file.mimetype,
        filename: finalFilename,
        uploadedAt: new Date()
      };
      await user.save();

      const authHeader = req.headers.authorization;
      const token = authHeader && authHeader.split(" ")[1] ? authHeader.split(" ")[1] : undefined;
      const url = `/api/soldier/${user._id}/documents/${type}${token ? `?token=${token}` : ""}`;

      res.json({ filename: finalFilename, url });
    } catch (err) {
      res.status(500).json({ error: "Failed to save document" });
    }
  }
);

/*
  Return metadata for soldier documents (filenames + accessible URL).
  Requires authentication (admin or owner).
*/
app.get("/api/soldier/:id/documents", authMiddleware, async (req, res) => {
  try {
    const targetId = req.params.id;
    const requester = req.user;
    const allowed = await canManageOrViewDocs(requester, targetId);
    if (!allowed) return res.status(403).json({ error: "Unauthorized" });

    const user = await User.findById(targetId);
    if (!user) return res.status(404).json({ error: "User not found" });

    const tokenHeader = req.headers.authorization;
    const token = tokenHeader && tokenHeader.split(" ")[1] ? tokenHeader.split(" ")[1] : undefined;

    const out = {};
    if (user.documents && user.documents.hod) {
      out.hod = {
        filename: user.documents.hod.filename,
        url: `/api/soldier/${targetId}/documents/hod${token ? `?token=${token}` : ""}`
      };
    }
    if (user.documents && user.documents.interview) {
      out.interview = {
        filename: user.documents.interview.filename,
        url: `/api/soldier/${targetId}/documents/interview${token ? `?token=${token}` : ""}`
      };

      // include commander note object for admin OR for the owner (soldier) themself
      if (user.documents.interview.note) {
        const isOwner = requester && String(requester.userId) === String(targetId);
        const isAdmin = requester && requester.role === "admin";
        const isCommander = requester && requester.role === "commander";
        // canManageOrViewDocs already ensured 'commander' here is same-unit when allowed
        if (isAdmin || isOwner || isCommander) {
          out.interview.note = {
            shimur: user.documents.interview.note.shimur ?? undefined,
            shipur: user.documents.interview.note.shipur ?? undefined
          };
        }
      }
    }

    res.json(out);
  } catch (err) {
    res.status(500).json({ error: "Server error" });
  }
});

/*
  Serve the stored PDF bytes.
  Accepts either:
    - Authorization: Bearer <token> header
    - ?token=<token> query param (useful for iframe viewing when client cannot set header)
  Access allowed for owner, admin or commander from same unit.
*/
app.get("/api/soldier/:id/documents/:type", async (req, res) => {
  const { id, type } = req.params;

  // accept Authorization header or ?token=...
  const tokenFromHeader = req.headers.authorization && req.headers.authorization.split(" ")[1];
  const token = tokenFromHeader || (req.query && req.query.token);
  const decoded = token ? verifyToken(String(token)) : null;
  if (!decoded) return res.status(401).json({ error: "Unauthorized - missing or invalid token" });

  // load target user and requester to allow commander access only for same unit
  const requester = await User.findById(decoded.userId).lean();
  const targetUser = await User.findById(id).lean();
  if (!targetUser) return res.status(404).json({ error: "Not found" });

  const isOwner = String(decoded.userId) === String(id);
  const isAdmin = decoded.role === "admin";
  const isCommanderSameUnit = decoded.role === "commander" && requester && requester.unitId && requester.unitId === targetUser.unitId;

  if (!isOwner && !isAdmin && !isCommanderSameUnit) {
    return res.status(403).json({ error: "Forbidden" });
  }

  const doc = targetUser.documents[type];

  // convert various stored formats into a Buffer
  let dataBuffer;
  if (Buffer.isBuffer(doc.data)) {
    dataBuffer = doc.data;
  } else if (doc.data && typeof doc.data === "object" && doc.data._bsontype === "Binary" && doc.data.buffer) {
    dataBuffer = Buffer.from(doc.data.buffer);
  } else if (doc.data && typeof doc.data === "object" && doc.data.buffer) {
    dataBuffer = Buffer.from(doc.data.buffer);
  } else if (typeof doc.data === "string") {
    try {
      dataBuffer = Buffer.from(doc.data, "base64");
    } catch (e) {
      return res.status(500).json({ error: "Document data corrupted" });
    }
  } else {
    return res.status(500).json({ error: "Unsupported document data format" });
  }

  res.set("Content-Type", doc.contentType || "application/pdf");
  const rawName = String(doc.filename || `${type}.pdf`);
  const asciiFallback = rawName
    .replace(/[\u0000-\u001F\u007F]/g, "")
    .replace(/["\\]/g, "'")
    .replace(/[^\x20-\x7E]/g, "_")
    .trim() || `${type}.pdf`;
  const encodedOriginal = encodeURIComponent(rawName);
  res.set("Content-Disposition", `inline; filename="${asciiFallback}"; filename*=UTF-8''${encodedOriginal}`);
  res.set("Content-Length", String(dataBuffer.length));

  return res.send(dataBuffer);
});

/* Helper to allow owner, admin or commander from same unit */
async function canManageOrViewDocs(requester, targetUserId) {
  if (!requester) return false;
  if (String(requester.userId) === String(targetUserId)) return true;
  if (requester.role === "admin") return true;
  if (requester.role === "commander") {
    const commander = await User.findById(requester.userId).lean();
    if (!commander) return false;
    const target = await User.findById(targetUserId).lean();
    return !!(target && commander.unitId && commander.unitId === target.unitId);
  }
  return false;
}

/* PATCH update document filename (owner, admin or commander-same-unit) */
app.patch("/api/soldier/:id/documents/:type", authMiddleware, async (req, res) => {
  try {
    const { id, type } = req.params;
    if (!["hod", "interview"].includes(type)) return res.status(404).json({ error: "Invalid document type" });

    const requester = req.user;
    const allowed = await canManageOrViewDocs(requester, id);
    if (!allowed) return res.status(403).json({ error: "Unauthorized" });

    const { filename } = req.body;
    if (!filename || typeof filename !== "string") return res.status(400).json({ error: "Missing filename" });

    const user = await User.findById(id);
    if (!user) return res.status(404).json({ error: "User not found" });

    if (!user.documents || !user.documents[type] || !user.documents[type].data) {
      return res.status(404).json({ error: "Document not found" });
    }

    // update filename and save
    user.documents[type].filename = filename;
    await user.save();

    // return metadata + access URL (preserve token if sent via Authorization header)
    const authHeader = req.headers.authorization;
    const token = authHeader && authHeader.split(" ")[1] ? authHeader.split(" ")[1] : undefined;
    const url = `/api/soldier/${id}/documents/${type}${token ? `?token=${token}` : ""}`;

    res.json({ filename, url });
  } catch (err) {
    res.status(500).json({ error: "Server error" });
  }
});

// Save / update interview note (commander from same unit only)
app.patch("/api/soldier/:id/interview-note", authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    const { shimur, shipur } = req.body;
    // at least one of shimur/shipur required
    if (shimur == null && shipur == null) return res.status(400).json({ error: "Missing note fields" });

    // requester must be commander and belong to same unit as target
    const requester = req.user;
    if (requester.role !== "commander") return res.status(403).json({ error: "Only commanders can add interview notes" });

    const commander = await User.findById(requester.userId).lean();
    const target = await User.findById(id).lean();
    if (!commander || !target || !commander.unitId || commander.unitId !== target.unitId) {
      return res.status(403).json({ error: "Unauthorized" });
    }

    const user = await User.findById(id);
    user.documents = user.documents || {};
    user.documents.interview = user.documents.interview || {};
    user.documents.interview.note = user.documents.interview.note || {};
    if (typeof shimur === "string") user.documents.interview.note.shimur = shimur;
    if (typeof shipur === "string") user.documents.interview.note.shipur = shipur;
    user.documents.interview.note.authorId = requester.userId;
    user.documents.interview.note.createdAt = new Date();
    await user.save();

    res.json({ success: true, note: { shimur: user.documents.interview.note.shimur, shipur: user.documents.interview.note.shipur } });
  } catch (err) {
    console.error("Failed to save interview note:", err);
    res.status(500).json({ error: "Server error" });
  }
});

// Save professional test result (requires JWT)
app.post("/api/professional-tests", authMiddleware, async (req, res) => {
  try {
    const { score, percent, correctCount, total, details } = req.body;
    if (percent == null) return res.status(400).json({ error: "Missing percent" });

    const doc = await ProfessionalTest.create({
      userId: req.user.userId,
      score: score ?? null,
      percent,
      correctCount: correctCount ?? null,
      total: total ?? null,
      details: details ?? null,
    });

    // update user's quick stats
    try {
      const user = await User.findById(req.user.userId);
      if (user) {
        user.stats = user.stats || {};
        user.stats.lastScores = user.stats.lastScores || {};
        user.stats.lastScores.professional = percent;
        user.stats.testsTaken = (user.stats.testsTaken || 0) + 1;
        user.stats.lastTestAt = new Date();
        await user.save();
      }
    } catch (e) {
      console.warn("Failed to update user stats:", e);
    }

    res.status(201).json(doc);
  } catch (err) {
    console.error("Failed to save professional test:", err);
    res.status(500).json({ error: "Failed to save professional test" });
  }
});

// Get professional test results
// - ?mine=1 -> return current user's tests (newest first)
// - ?userId=<id> -> admin-only: return tests for specific user
// - no query + admin -> return recent tests (newest first, capped)
app.get("/api/professional-tests", authMiddleware, async (req, res) => {
  try {
    const { mine, userId } = req.query;

    // return current user's tests
    if (mine === "1" || mine === "true") {
      const tests = await ProfessionalTest.find({ userId: req.user.userId }).sort({ createdAt: -1 });
      return res.json(tests);
    }

    // admin request for a specific user's tests
    if (userId) {
      if (req.user.role !== "admin") return res.status(403).json({ error: "Unauthorized" });
      const tests = await ProfessionalTest.find({ userId }).sort({ createdAt: -1 });
      return res.json(tests);
    }

    // admin: return recent tests
    if (req.user.role === "admin") {
      const tests = await ProfessionalTest.find().sort({ createdAt: -1 }).limit(200);
      return res.json(tests);
    }

    return res.status(403).json({ error: "Unauthorized" });
  } catch (err) {
    console.error("Failed to load professional tests:", err);
    res.status(500).json({ error: "Failed to load professional tests" });
  }
});

// Get single professional test by id (owner or admin)
app.get("/api/professional-tests/:id", authMiddleware, async (req, res) => {
  try {
    const doc = await ProfessionalTest.findById(req.params.id);
    if (!doc) return res.status(404).json({ error: "Not found" });

    // allow owner or admin
    if (String(doc.userId) !== String(req.user.userId) && req.user.role !== "admin") {
      return res.status(403).json({ error: "Unauthorized" });
    }

    res.json(doc);
  } catch (err) {
    console.error("Failed to load professional test:", err);
    res.status(500).json({ error: "Failed to load professional test" });
  }
});

// Save mikrahot test result (requires JWT) - new endpoint
app.post("/api/mikrahot-tests", authMiddleware, async (req, res) => {
  try {
    const { score = null, percent, correctCount, total, details } = req.body || {};
    if (typeof percent !== "number" || typeof total !== "number") {
      return res.status(400).json({ error: "invalid_payload" });
    }

    const doc = await MikrahotTest.create({
      userId: req.user.userId,
      score,
      percent,
      correctCount,
      total,
      details: details || null
    });

    return res.status(201).json(doc);
  } catch (err) {
    console.error("Save mikrahot test failed:", err);
    return res.status(500).json({ error: "failed_to_save" });
  }
});

// Get mikrahot test results (newest first)
// - ?mine=1 -> return current user's tests (newest first)
// - ?userId=<id> -> admin-only: return tests for specific user
// - no query + admin -> return recent tests (newest first, capped)
app.get("/api/mikrahot-tests", authMiddleware, async (req, res) => {
  try {
    const { mine, userId } = req.query;

    // return current user's tests (newest first)
    if (mine === "1" || mine === "true") {
      const tests = await MikrahotTest.find({ userId: req.user.userId }).sort({ createdAt: -1 });
      return res.json(tests);
    }

    // admin request for a specific user's tests
    if (userId) {
      if (req.user.role !== "admin") return res.status(403).json({ error: "Unauthorized" });
      const tests = await MikrahotTest.find({ userId }).sort({ createdAt: -1 });
      return res.json(tests);
    }

    // admin: return recent tests newest-first
    if (req.user.role === "admin") {
      const tests = await MikrahotTest.find().sort({ createdAt: -1 }).limit(200);
      return res.json(tests);
    }

    return res.status(403).json({ error: "Unauthorized" });
  } catch (err) {
    console.error("Failed to load mikrahot tests:", err);
    res.status(500).json({ error: "Failed to load mikrahot tests" });
  }
});

// compute data folder relative to this file (works regardless of CWD)
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.join(__dirname, "..", "react", "src", "data");

// use the already-imported `fs` (ESM import at top). expose its promises as `fsp`
const fsp = (fs && fs.promises) ? fs.promises : require('fs').promises;

app.get("/api/question-bank/:name", async (req, res) => {
  const name = req.params.name;
  const dirCandidates = [
    path.resolve(__dirname, "..", "react", "src", "data"),
    path.resolve(process.cwd(), "react", "src", "data"),
    path.resolve(process.cwd(), "src", "data"),
  ];

  const candidateFiles = [`${name}.json`, `${name}.jsonl`, `question_bank_${name}.json`, `question_bank_${name}.jsonl`];
  const tryPaths = [];
  for (const d of dirCandidates) for (const f of candidateFiles) tryPaths.push(path.join(d, f));

  for (const p of tryPaths) {
    try {
      const stat = await fsp.stat(p).catch(() => null);
      if (!stat) continue;

      const txt = await fsp.readFile(p, "utf8");
      const content = txt.trim();

      // 1) Try direct JSON.parse (array or object)
      try {
        const parsed = JSON.parse(content);
        return res.json(Array.isArray(parsed) ? parsed : [parsed]);
      } catch (err) {
      }

      // 2) If content looks like many objects separated by commas (single-line), normalize and split
      try {
        let working = content;

        // Remove surrounding brackets if present (so "[{...},{...},]" becomes {...},{...},)
        if (working.startsWith("[")) working = working.replace(/^\s*\[/, "");
        if (working.endsWith("]")) working = working.replace(/\]\s*$/, "");

        // Replace occurrences of "},{", possibly with spaces/newlines, with a clear separator
        working = working.replace(/}\s*,\s*{/g, "}@@@{");

        // Also replace "},\n{" and similar already handled; now split
        const parts = working.split("@@@").map(s => s.trim()).filter(Boolean).map(s => {
          // ensure each part is a valid object string (trim leading/trailing commas/brackets)
          s = s.replace(/^[,\[\]]+/, "").replace(/[,\[\]]+$/, "").trim();
          return s;
        }).filter(Boolean);

        const items = [];
        for (const part of parts) {
          try {
            items.push(JSON.parse(part));
          } catch (e) {
            // try to recover by stripping leading/trailing commas/brackets and whitespace then parse
            const recovered = part.replace(/^[,\[\]\s]+|[,\[\]\s]+$/g, "");
            try {
              items.push(JSON.parse(recovered));
            } catch (ee) {
              console.warn(`[question-bank] failed to parse part from ${p}:`, ee.message);
              throw ee;
            }
          }
        }

        if (items.length) {
          return res.json(items);
        }
      } catch (err) {
        console.warn(`[question-bank] splitting parse failed for ${p}:`, err.message);
        // continue to next path
      }

      // 3) Last resort: try to find all {...} occurrences (best-effort)
      try {
        const objMatches = [];
        // manual brace-scanning fallback (no unsupported regex)
        let buf = "";
        let depth = 0;
        for (let i = 0; i < content.length; i++) {
          const ch = content[i];
          if (ch === "{") {
            depth++;
            buf += ch;
          } else if (ch === "}") {
            buf += ch;
            depth--;
            if (depth === 0) {
              objMatches.push(buf);
              buf = "";
            }
          } else {
            if (depth > 0) buf += ch;
          }
        }
        const items = [];
        for (const m of objMatches) {
          try { items.push(JSON.parse(m)); } catch (e) { /* skip unparsable */ }
        }
        if (items.length) {
          return res.json(items);
        }
      } catch (err) {
        console.warn(`[question-bank] recovery parse failed for ${p}:`, err.message);
      }

    } catch (err) {
      console.warn(`[question-bank] access error ${p}:`, err.message || err);
      continue;
    }
  }

  console.error("[question-bank] not found / failed to parse. tried:", tryPaths);
  return res.status(404).json({ error: "question bank not found", tried: tryPaths });
});

// Add this new endpoint before the existing /api/question-bank/:name route
app.get("/api/mikrahot-questions", async (req, res) => {
  // Delegate to the question-bank endpoint
  req.params.name = "question_bank_mikrahot";
  // Call the existing handler or redirect
  return res.redirect(`/api/question-bank/question_bank_mikrahot?t=${Date.now()}`);
});

app.listen(3001, () => {
  console.log("Server running on http://localhost:3001");
});

