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
import { seedForNewUser } from "./seedDefaults.js";
import { onRequest } from "firebase-functions/v2/https";

// הגדר משתני סביבה מ־Firebase Functions
const MONGO_URI = process.env.MONGO_URI || functions.config().mongo.uri;
const JWT_SECRET = process.env.JWT_SECRET || functions.config().jwt.secret;
const FRONTEND_ORIGIN = process.env.FRONTEND_ORIGIN || functions.config().frontend.origin;
const FRONTEND_ORIGIN_2 = process.env.FRONTEND_ORIGIN_2 || functions.config().frontend.origin2;
const GMAIL_USER = process.env.GMAIL_USER || functions.config().gmail.user;
const GMAIL_PASS = process.env.GMAIL_PASS || functions.config().gmail.pass;

const app = express();
app.use(express.json());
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
    const { email, password, displayName, unitId, gender, role } = req.body;

    if (!email || !password || !displayName) {
      return res.status(400).json({ error: "Missing required fields" });
    }

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(409).json({ error: "User already exists" });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    
    // 👇 הוסף username - השתמש ב-email או ב-displayName
    const username = email.split('@')[0]; // או displayName אם אתה מעדיף
    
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

    // 👇 הרץ seed אוטומטית אחרי רישום משתמש חדש
    try {
      await seedForNewUser();
    } catch (seedErr) {
      console.error("⚠️  Seed failed after user registration:", seedErr);
      // לא עוצרים את הרישום אם ה-seed נכשל
    }

    const token = jwt.sign(
      { userId: newUser._id, email: newUser.email, role: newUser.role },
      JWT_SECRET,
      { expiresIn: "7d" }
    );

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

// GET /api/me - מידע על המשתמש המחובר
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
      motivationCompleted: user.motivationCompleted || false,
      // 👇 הוסף את השדות שחסרים!
      shiper: user.shiper || "",
      shimur: user.shimur || "",
      documents: user.documents || []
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
  if (!req.params.userId || req.params.userId === "undefined") {
    return res.redirect("/default-avatar.png");
  }

  const user = await User.findById(req.params.userId);
  if (user && user.avatar && user.avatar.data) {
    res.set("Content-Type", user.avatar.contentType || "image/jpeg");
    // Fix: handle both Buffer and base64 string
    const data = Buffer.isBuffer(user.avatar.data)
      ? user.avatar.data
      : Buffer.from(user.avatar.data, "base64");
    res.send(data);
  } else {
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

// Get sport test results for a specific user (admin/commander only)
app.get("/api/sport-tests/user/:userId", authMiddleware, async (req, res) => {
  try {
    const { userId } = req.params;
    const requester = req.user;

    // Check permissions
    const isAdmin = requester.role === "admin";
    const isCommander = requester.role === "commander";
    const isOwner = String(requester.userId) === String(userId);

    if (!isOwner && !isAdmin && !isCommander) {
      return res.status(403).json({ error: "Unauthorized" });
    }

    // If commander, verify same unit
    if (isCommander && !isOwner) {
      const commander = await User.findById(requester.userId).lean();
      const targetUser = await User.findById(userId).lean();
      if (!commander || !targetUser || commander.unitId !== targetUser.unitId) {
        return res.status(403).json({ error: "אין הרשאה - חייל לא ביחידה שלך" });
      }
    }

    const tests = await SportTest.find({ userId }).sort({ date: -1 }).lean();
    res.json(tests);
  } catch (err) {
    console.error("Error fetching sport tests:", err);
    res.status(500).json({ error: "Failed to fetch sport tests" });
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

// Get the current message
app.get("/api/important-message", async (req, res) => {
  try {
    const doc = await ImportantMessage.findOne().sort({ createdAt: -1 });
    
    let imageUrl = null;
    if (doc && doc.image && doc.image.data) {
      imageUrl = `data:${doc.image.contentType};base64,${doc.image.data.toString('base64')}`;
    }
    
    res.json({ 
      message: doc ? doc.message : "",
      image: imageUrl,
      imageButtonText: doc ? doc.imageButtonText : "צפה בתמונה",  // 👈 החזר טקסט כפתור
      _id: doc ? doc._id : null
    });
  } catch (err) {
    console.error("Failed to fetch important message:", err);
    res.status(500).json({ message: "", image: null, imageButtonText: "צפה בתמונה" });
  }
});

// Update the message (admin only)
app.post("/api/important-message", authMiddleware, isAdmin, upload.single("image"), async (req, res) => {
  try {
    if (!req.body.message) {
      return res.status(400).json({ error: "Missing message" });
    }

    const newMsg = new ImportantMessage({ 
      message: req.body.message,
      imageButtonText: req.body.imageButtonText || "צפה בתמונה",
      pinActive: req.body.pinActive === "true" || req.body.pinActive === true,
      pinUntil: req.body.pinUntil ? new Date(req.body.pinUntil) : null
    });
    
    if (req.file) {
      newMsg.image = {
        data: req.file.buffer,
        contentType: req.file.mimetype
      };
    }
    
    await newMsg.save();
    
    let imageUrl = null;
    if (newMsg.image && newMsg.image.data) {
      imageUrl = `data:${newMsg.image.contentType};base64,${newMsg.image.data.toString('base64')}`;
    }
    
    res.json({ 
      success: true, 
      message: newMsg,
      image: imageUrl
    });
  } catch (err) {
    console.error("Failed to save important message:", err);
    res.status(500).json({ error: "Failed to save message" });
  }
});

// Get unseen important messages
app.get("/api/important-message/unseen", authMiddleware, async (req, res) => {
  try {
    const userId = req.user.userId;
    const allMsgs = await ImportantMessage.find().sort({ createdAt: -1 });
    const seenMsgs = await ImportantMessageSeen.find({ userId });
    const seenIds = seenMsgs.map(s => s.messageId.toString());
    const unseen = allMsgs.filter(msg => !seenIds.includes(msg._id.toString()));
    
    const unseenWithImages = unseen.map(m => {
      let imageUrl = null;
      if (m.image && m.image.data) {
        imageUrl = `data:${m.image.contentType};base64,${m.image.data.toString('base64')}`;
      }
      
      return {
        _id: m._id,
        message: m.message,
        image: imageUrl,
        imageButtonText: m.imageButtonText || "צפה בתמונה",
        createdAt: m.createdAt,
        pinActive: m.pinActive,      // 👈 add this
        pinUntil: m.pinUntil         // 👈 add this
      };
    });
    
    res.json({ unseen: unseenWithImages });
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

    const user = await User.findById(targetId);
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    const isOwner = String(requester.userId) === String(targetId);
    const isAdmin = requester.role === "admin";
    const isCommander = requester.role === "commander";

    if (!isOwner && !isAdmin && !isCommander) {
      return res.status(403).json({ error: "Unauthorized" });
    }

    if (isCommander && !isOwner) {
      const commander = await User.findById(requester.userId);
      if (!commander.unitId || commander.unitId !== user.unitId) {
        return res.status(403).json({ error: "Unauthorized - different unit" });
      }
    }

    const tokenHeader = req.headers.authorization;
    const token = tokenHeader && tokenHeader.split(" ")[1] ? tokenHeader.split(" ")[1] : undefined;

    const out = { hod: [], interview: [] };

    // Handle hod as array
    if (user.documents?.hod && Array.isArray(user.documents.hod)) {
      out.hod = user.documents.hod.map((doc, idx) => ({
        filename: doc.filename,
        url: `/api/soldier/${targetId}/documents/hod/${idx}${token ? `?token=${token}` : ""}`,
        uploadedAt: doc.uploadedAt,
        uploadedBy: doc.uploadedBy
      }));
    }

    // Handle interview as array
    if (user.documents?.interview && Array.isArray(user.documents.interview)) {
      out.interview = user.documents.interview.map((doc, idx) => ({
        filename: doc.filename,
        url: `/api/soldier/${targetId}/documents/interview/${idx}${token ? `?token=${token}` : ""}`,
        uploadedAt: doc.uploadedAt,
        uploadedBy: doc.uploadedBy,
        note: doc.note || undefined
      }));
    }

    res.json(out);
  } catch (err) {
    console.error("❌ Error fetching documents:", err);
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

    // return current user's tests (newest first)
    if (mine === "1" || mine === "true") {
      const tests = await ProfessionalTest.find({ userId: req.user.userId }).sort({ createdAt: -1 });
      return res.json(tests);
    }

    // request for a specific user's tests
    if (userId) {
      // admin can view anyone's tests
      if (req.user.role === "admin") {
        const tests = await ProfessionalTest.find({ userId }).sort({ createdAt: -1 });
        return res.json(tests);
      }
      
      // commander can view tests of soldiers in their unit
      if (req.user.role === "commander") {
        const commander = await User.findById(req.user.userId).lean();
        const targetUser = await User.findById(userId).lean();
        
        if (commander && targetUser && commander.unitId && commander.unitId === targetUser.unitId) {
          const tests = await ProfessionalTest.find({ userId }).sort({ createdAt: -1 });
          return res.json(tests);
        }
        
        return res.status(403).json({ error: "אין הרשאה - חייל לא ביחידה שלך" });
      }
      
      return res.status(403).json({ error: "Unauthorized" });
    }

    // admin: return recent tests newest-first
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
// - ?userId=<id> -> admin OR commander (same unit) can view specific user tests
// - no query + admin -> return recent tests (newest first, capped)
app.get("/api/mikrahot-tests", authMiddleware, async (req, res) => {
  try {
    const { mine, userId } = req.query;

    // return current user's tests (newest first)
    if (mine === "1" || mine === "true") {
      const tests = await MikrahotTest.find({ userId: req.user.userId }).sort({ createdAt: -1 }).lean();
      return res.json(tests);
    }

    // request for a specific user's tests
    if (userId) {
      // admin can view anyone's tests
      if (req.user.role === "admin") {
        const tests = await MikrahotTest.find({ userId }).sort({ createdAt: -1 });
        return res.json(tests);
      }
      
      // commander can view tests of soldiers in their unit
      if (req.user.role === "commander") {
        const commander = await User.findById(req.user.userId).lean();
        const targetUser = await User.findById(userId).lean();
        
        if (commander && targetUser && commander.unitId && commander.unitId === targetUser.unitId) {
          const tests = await MikrahotTest.find({ userId }).sort({ createdAt: -1 });
          return res.json(tests);
        }
        
        return res.status(403).json({ error: "אין הרשאה - חייל לא ביחידה שלך" });
      }
      
      return res.status(403).json({ error: "Unauthorized" });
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

      // 👇 NEW: Check if it's a JSONL file first (line-by-line JSON)
      if (p.endsWith('.jsonl')) {
        try {
          const lines = content
            .split('\n')
            .map(line => line.trim())
            .filter(line => line && !line.startsWith('//'));  // Skip empty lines and comments
          
          const items = [];
          for (const line of lines) {
            try {
              const obj = JSON.parse(line);
              items.push(obj);
            } catch (err) {
              console.warn(`[question-bank] Failed to parse JSONL line:`, line.substring(0, 80));
            }
          }
          
          if (items.length > 0) {
            console.log(`[question-bank] ✅ Loaded ${items.length} items from JSONL: ${p}`);
            return res.json(items);
          }
        } catch (err) {
          console.warn(`[question-bank] JSONL parse failed for ${p}:`, err.message);
          continue;
        }
      }

      // 1) Try direct JSON.parse (array or object) for .json files
      try {
        const parsed = JSON.parse(content);
        return res.json(Array.isArray(parsed) ? parsed : [parsed]);
      } catch (err) {
        // Not valid JSON, continue to fallback methods
      }

      // 2) If content looks like many objects separated by commas (single-line), normalize and split
      try {
        let working = content;

        // Remove surrounding brackets if present
        if (working.startsWith("[")) working = working.replace(/^\s*\[/, "");
        if (working.endsWith("]")) working = working.replace(/\]\s*$/, "");

        // Replace occurrences of "},{" with separator
        working = working.replace(/}\s*,\s*{/g, "}@@@{");

        const parts = working.split("@@@").map(s => s.trim()).filter(Boolean).map(s => {
          s = s.replace(/^[,\[\]]+/, "").replace(/[,\[\]]+$/, "").trim();
          return s;
        }).filter(Boolean);

        const items = [];
        for (const part of parts) {
          try {
            items.push(JSON.parse(part));
          } catch (e) {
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
      }

      // 3) Last resort: try to find all {...} occurrences
      try {
        const objMatches = [];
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

// Replace the /api/mikrahot-questions endpoint (around line 1244)
app.get("/api/mikrahot-questions", authMiddleware, async (req, res) => {
  // Forward to /api/quiz instead of redirecting to non-existent /api/data/...
  try {
    const userId = req.user.userId;
    
    // Load questions from JSONL
    const jsonlPath = path.join(__dirname, "..", "react", "src", "data", "question_bank_mikrahot.jsonl");
    const fileContent = await fsp.readFile(jsonlPath, "utf8");
    
    const lines = fileContent
      .split('\n')
      .map(line => line.trim())
      .filter(line => line && !line.startsWith('//'));
    
    const allQuestions = [];
    for (const line of lines) {
      try {
        allQuestions.push(JSON.parse(line));
      } catch (err) {
        console.warn(`Failed to parse line:`, line.substring(0, 80));
      }
    }

    // Get user's test history
    const userTests = await MikrahotTest.find({ userId }).select('details').lean();
    
    const answeredQuestionIds = new Set();
    const wrongQuestionIds = new Set();
    
    userTests.forEach((test) => {
      if (test.details && Array.isArray(test.details)) {
        test.details.forEach(d => {
          if (!d.qid) return;
          const qid = String(d.qid);
          answeredQuestionIds.add(qid);
          
          const givenIds = (d.givenIds || []).map(String).sort();
          const correctIds = (d.correctIds || []).map(String).sort();
          
          const isCorrect = 
            givenIds.length === correctIds.length &&
            givenIds.every((id, idx) => id === correctIds[idx]);
          
          if (!isCorrect) {
            wrongQuestionIds.add(qid);
          }
        });
      }
    });

    // Prioritize: new questions first
    const newQuestions = allQuestions.filter(q => !answeredQuestionIds.has(String(q.id)));
    let finalQuestions = [...newQuestions].slice(0, 50);

    // Fill with wrong answers
    if (finalQuestions.length < 50 && wrongQuestionIds.size > 0) {
      const needed = 50 - finalQuestions.length;
      let wrongQuestions = allQuestions.filter(q => wrongQuestionIds.has(String(q.id)));
      wrongQuestions = wrongQuestions.sort(() => Math.random() - 0.5);
      finalQuestions = [...finalQuestions, ...wrongQuestions.slice(0, needed)];
    }

    // Fill with random if still needed
    if (finalQuestions.length < 50) {
      const stillNeeded = 50 - finalQuestions.length;
      const alreadyIncludedIds = new Set(finalQuestions.map(q => String(q.id)));
      let remainingQuestions = allQuestions.filter(q => !alreadyIncludedIds.has(String(q.id)));
      remainingQuestions = remainingQuestions.sort(() => Math.random() - 0.5);
      finalQuestions = [...finalQuestions, ...remainingQuestions.slice(0, stillNeeded)];
    }

    // Shuffle
    const shuffled = finalQuestions.sort(() => Math.random() - 0.5);
    
    console.log(`✅ Returning ${shuffled.length} questions (${wrongQuestionIds.size} were wrong)`);
    res.json(shuffled);

  } catch (err) {
    console.error("❌ Error in /api/mikrahot-questions:", err);
    res.status(500).json({ error: "Failed to fetch questions" });
  }
});

// GET /api/quiz - מחזיר 50 שאלות לחידון
app.get("/api/quiz", authMiddleware, async (req, res) => {
  try {
    const userId = req.user.userId;
    
    console.log(`\n📝 GET /api/quiz - User: ${userId}`);
    
    // 1. טען את כל השאלות מה-JSONL
    const jsonlPath = path.join(__dirname, "..", "react", "src", "data", "question_bank_mikrahot.jsonl");
    let allQuestionsFromFile = [];
    
    try {
      console.log(`   📂 Loading from: ${jsonlPath}`);
      const fileContent = await fsp.readFile(jsonlPath, "utf8");
      
      const lines = fileContent
        .split('\n')
        .map(line => line.trim())
        .filter(line => line && !line.startsWith('//'));
      
      console.log(`   📊 Found ${lines.length} non-empty lines`);
      
      for (const line of lines) {
        try {
          const question = JSON.parse(line);
          allQuestionsFromFile.push(question);
        } catch (err) {
          console.error(`   ⚠️  Failed to parse line:`, line.substring(0, 80), err.message);
        }
      }
      
      console.log(`   📚 Loaded ${allQuestionsFromFile.length} questions from JSONL file`);
    } catch (err) {
      console.error("   ❌ Failed to load questions file:", err.message);
      return res.status(500).json({ error: "Failed to load questions" });
    }

    // 2. מצא שאלות שהמשתמש כבר ענה עליהן + שאלות שטעה בהן
    const userTests = await MikrahotTest.find({ userId }).select('details').lean();
    console.log(`   📊 Found ${userTests.length} tests for user`);
    
    const answeredQuestionIds = new Set();
    const wrongQuestionIds = new Set();
    
    userTests.forEach((test) => {
      if (test.details && Array.isArray(test.details)) {
        test.details.forEach(d => {
          if (!d.qid) return;
          
          const qid = String(d.qid);
          answeredQuestionIds.add(qid);
          
          // 👇 בדוק אם התשובה שגויה - תמיכה ב-single ו-multiple
          const givenIds = (d.givenIds || []).map(String).sort();
          const correctIds = (d.correctIds || []).map(String).sort();
          
          console.log(`      Q ${qid}: given=[${givenIds}], correct=[${correctIds}]`);
          
          // השווה arrays
          const isCorrect = 
            givenIds.length === correctIds.length &&
            givenIds.every((id, idx) => id === correctIds[idx]);
          
          if (!isCorrect) {
            wrongQuestionIds.add(qid);
            console.log(`      ❌ Wrong answer for Q ${qid}`);
          }
        });
      }
    });
    
    console.log(`   📊 Total answered: ${answeredQuestionIds.size} questions`);
    console.log(`   ❌ Total wrong: ${wrongQuestionIds.size} questions`);
    console.log(`   ❌ Wrong IDs:`, Array.from(wrongQuestionIds));

    // 3. מצא שאלות חדשות
    const newQuestions = allQuestionsFromFile.filter(q => !answeredQuestionIds.has(String(q.id)));
    console.log(`   ✨ Found ${newQuestions.length} new (unanswered) questions`);

    let finalQuestions = [...newQuestions].slice(0, 50);
    console.log(`   📝 Starting with ${finalQuestions.length} new questions`);

    // 4. השלם משאלות שטעה בהן
    if (finalQuestions.length < 50 && wrongQuestionIds.size > 0) {
      const needed = 50 - finalQuestions.length;
      console.log(`   ⚠️  Need ${needed} more questions - adding from wrong answers`);

      let wrongQuestions = allQuestionsFromFile.filter(q => wrongQuestionIds.has(String(q.id)));
      console.log(`   🔍 Found ${wrongQuestions.length} questions with wrong answers`);
      
      wrongQuestions = wrongQuestions.sort(() => Math.random() - 0.5);
      const toAdd = wrongQuestions.slice(0, needed);
      finalQuestions = [...finalQuestions, ...toAdd];
      console.log(`   ✅ Added ${toAdd.length} questions from wrong answers`);
      console.log(`   📝 Now have ${finalQuestions.length} questions total`);
    }

    // 5. השלם מהמאגר (אם עדיין חסר)
    if (finalQuestions.length < 50) {
      const stillNeeded = 50 - finalQuestions.length;
      console.log(`   ⚠️  Still need ${stillNeeded} more - adding random`);

      const alreadyIncludedIds = new Set(finalQuestions.map(q => String(q.id)));
      let remainingQuestions = allQuestionsFromFile.filter(q => !alreadyIncludedIds.has(String(q.id)));
      console.log(`   🔍 Found ${remainingQuestions.length} remaining questions`);
      
      remainingQuestions = remainingQuestions.sort(() => Math.random() - 0.5);
      const toAdd = remainingQuestions.slice(0, stillNeeded);
      finalQuestions = [...finalQuestions, ...toAdd];
    }

    // 6. ערבב
    const shuffled = finalQuestions.sort(() => Math.random() - 0.5);

    console.log(`   🎯 Returning ${shuffled.length} questions\n`);
    res.json(shuffled);

  } catch (err) {
    console.error("❌ Error fetching quiz questions:", err);
    res.status(500).json({ error: "Failed to fetch quiz questions" });
  }
});

// Upload document endpoint - allow admin and commander
app.post("/api/soldier/:soldierId/upload/:type", authMiddleware, upload.single("file"), async (req, res) => {
  try {
    const { soldierId, type } = req.params;
    const file = req.file;
    
    // Check permissions: admin or commander
    if (req.user.role !== "admin" && req.user.role !== "commander") {
      return res.status(403).json({ error: "Unauthorized" });
    }

    // If commander, verify same unit
    if (req.user.role === "commander") {
      const commander = await User.findById(req.user.userId).lean();
      const soldier = await User.findById(soldierId).lean();
      if (!commander || !soldier || commander.unitId !== soldier.unitId) {
        return res.status(403).json({ error: "אין הרשאה - חייל לא ביחידה שלך" });
      }
    }

    if (!file || (type !== "hod" && type !== "interview")) {
      return res.status(400).json({ error: "Invalid request" });
    }

    const filename = file.originalname;
    
    // Find the user and add document to array
    const user = await User.findById(soldierId);
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    // Initialize documents structure
    if (!user.documents) user.documents = {};
    
    // Convert old single document format to array format
    if (user.documents[type] && !Array.isArray(user.documents[type])) {
      const oldDoc = user.documents[type];
      // If it has data property, it's an old single document - convert to array
      if (oldDoc.data) {
        user.documents[type] = [oldDoc];
      } else {
        // Otherwise start fresh
        user.documents[type] = [];
      }
    }
    
    // Ensure it's an array
    if (!Array.isArray(user.documents[type])) {
      user.documents[type] = [];
    }

    // Add new document
    const newDoc = {
      filename,
      data: file.buffer,
      contentType: file.mimetype,
      uploadedAt: new Date(),
      uploadedBy: req.user.userId
    };

    user.documents[type].push(newDoc);
    await user.save();

    const token = req.headers.authorization?.split(" ")[1];
    const url = `/api/soldier/${soldierId}/documents/${type}/${user.documents[type].length - 1}${token ? `?token=${token}` : ""}`;

    res.json({ filename, url, uploadedAt: newDoc.uploadedAt });
  } catch (err) {
    console.error("Upload error:", err);
    res.status(500).json({ error: "Upload failed: " + err.message });
  }
});

// Get all documents for a user - ARRAY BASED
app.get("/api/soldier/:soldierId/documents", authMiddleware, async (req, res) => {
  try {
    const { soldierId } = req.params;
    const user = await User.findById(soldierId).lean();
    
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    // Check permissions
    const isAdmin = req.user.role === "admin";
    const isCommander = req.user.role === "commander";
    const isOwner = req.user.userId === soldierId;

    if (!isAdmin && !isCommander && !isOwner) {
      return res.status(403).json({ error: "Unauthorized" });
    }

    // Commander: verify same unit
    if (isCommander && !isOwner) {
      const commander = await User.findById(req.user.userId).lean();
      if (!commander || commander.unitId !== user.unitId) {
        return res.status(403).json({ error: "Unauthorized" });
      }
    }

    const token = req.headers.authorization?.split(" ")[1];
    const result = { hod: [], interview: [] };

    // Format HOD documents - handle both old single doc and new array format
    if (user.documents?.hod) {
      if (Array.isArray(user.documents.hod)) {
        result.hod = user.documents.hod.map((doc, index) => ({
          filename: doc.filename,
          url: `/api/soldier/${soldierId}/documents/hod/${index}${token ? `?token=${token}` : ""}`,
          uploadedAt: doc.uploadedAt,
          uploadedBy: doc.uploadedBy
        }));
      } else if (user.documents.hod.data) {
        // Old single document format - convert to array format
        result.hod = [{
          filename: user.documents.hod.filename,
          url: `/api/soldier/${soldierId}/documents/hod/0${token ? `?token=${token}` : ""}`,
          uploadedAt: user.documents.hod.uploadedAt,
          uploadedBy: user.documents.hod.uploadedBy
        }];
      }
    }

    // Format Interview documents - handle both formats
    if (user.documents?.interview) {
      if (Array.isArray(user.documents.interview)) {
        result.interview = user.documents.interview.map((doc, index) => ({
          filename: doc.filename,
          url: `/api/soldier/${soldierId}/documents/interview/${index}${token ? `?token=${token}` : ""}`,
          uploadedAt: doc.uploadedAt,
          uploadedBy: doc.uploadedBy,
          note: doc.note || undefined
        }));
      } else if (user.documents.interview.data) {
        // Old single document format - convert to array format
        result.interview = [{
          filename: user.documents.interview.filename,
          url: `/api/soldier/${soldierId}/documents/interview/0${token ? `?token=${token}` : ""}`,
          uploadedAt: user.documents.interview.uploadedAt,
          uploadedBy: user.documents.interview.uploadedBy,
          note: user.documents.interview.note || undefined
        }];
      }
    }

    res.json(result);
  } catch (err) {
    console.error("Get documents error:", err);
    res.status(500).json({ error: "Failed to get documents" });
  }
});

// Serve document by index (REPLACE the route with :index? around line 1699)
app.get("/api/soldier/:id/documents/:type/:index", async (req, res) => {
  try {
    const { id, type, index } = req.params;

    const tokenFromHeader = req.headers.authorization && req.headers.authorization.split(" ")[1];
    const token = tokenFromHeader || (req.query && req.query.token);
    const decoded = token ? verifyToken(String(token)) : null;
    
    if (!decoded) {
      return res.status(401).json({ error: "Unauthorized - missing or invalid token" });
    }

    const requester = await User.findById(decoded.userId).lean();
    const targetUser = await User.findById(id).lean();
    
    if (!targetUser) {
      return res.status(404).json({ error: "Not found" });
    }

    const isOwner = String(decoded.userId) === String(id);
    const isAdmin = decoded.role === "admin";
    const isCommanderSameUnit = decoded.role === "commander" && requester && requester.unitId && requester.unitId === targetUser.unitId;

    if (!isOwner && !isAdmin && !isCommanderSameUnit) {
      return res.status(403).json({ error: "Forbidden" });
    }

    const docsArray = targetUser.documents?.[type];
    if (!Array.isArray(docsArray) || docsArray.length === 0) {
      return res.status(404).json({ error: "No documents found" });
    }

    const idx = parseInt(index, 10);
    if (isNaN(idx) || idx < 0 || idx >= docsArray.length) {
      return res.status(404).json({ error: "Document index out of range" });
    }

    const doc = docsArray[idx];
    
    if (!doc || !doc.data) {
      return res.status(404).json({ error: "Document not found" });
    }

    let dataBuffer;
    if (Buffer.isBuffer(doc.data)) {
      dataBuffer = doc.data;
    } else if (doc.data?.buffer) {
      dataBuffer = Buffer.from(doc.data.buffer);
    } else if (typeof doc.data === "string") {
      dataBuffer = Buffer.from(doc.data, "base64");
    } else {
      return res.status(500).json({ error: "Document data corrupted" });
    }

    res.set("Content-Type", doc.contentType || "application/pdf");
    
    const rawName = doc.filename || `${type}.pdf`;
    const asciiFallback = rawName
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[\u0000-\u001F\u007F]/g, "")
      .replace(/["\\]/g, "'")
      .replace(/[^\x20-\x7E]/g, "_")
      .trim() || `${type}.pdf`;
    const encodedOriginal = encodeURIComponent(rawName);
    
    res.set("Content-Disposition", `inline; filename="${asciiFallback}"; filename*=UTF-8''${encodedOriginal}`);
    res.set("Content-Length", String(dataBuffer.length));

    return res.send(dataBuffer);
  } catch (err) {
    console.error("Serve document error:", err);
    res.status(500).json({ error: "Failed to serve document" });
  }
});

// Delete a specific document
app.delete("/api/soldier/:soldierId/documents/:type/:index", authMiddleware, async (req, res) => {
  try {
    const { soldierId, type, index } = req.params;
    
    // Only admin and commander can delete
    if (req.user.role !== "admin" && req.user.role !== "commander") {
      return res.status(403).json({ error: "Unauthorized" });
    }

    // If commander, verify same unit
    if (req.user.role === "commander") {
      const commander = await User.findById(req.user.userId).lean();
      const soldier = await User.findById(soldierId).lean();
      if (!commander || !soldier || commander.unitId !== soldier.unitId) {
        return res.status(403).json({ error: "אין הרשאה" });
      }
    }

    const user = await User.findById(soldierId);
    if (!user || !user.documents?.[type]) {
      return res.status(404).json({ error: "Document not found" });
    }

    const docs = user.documents[type];
    if (!Array.isArray(docs) || parseInt(index) >= docs.length) {
      return res.status(404).json({ error: "Document not found" });
    }

    docs.splice(parseInt(index), 1);
    await user.save();

    res.json({ success: true });
  } catch (err) {
    console.error("Delete document error:", err);
    res.status(500).json({ error: "Failed to delete document" });
  }
});

// Update document filename
app.patch("/api/soldier/:soldierId/documents/:type/:index", authMiddleware, async (req, res) => {
  try {
    const { soldierId, type, index } = req.params;
    const { filename } = req.body;

    if (req.user.role !== "admin" && req.user.role !== "commander") {
      return res.status(403).json({ error: "Unauthorized" });
    }

    // If commander, verify same unit
    if (req.user.role === "commander") {
      const commander = await User.findById(req.user.userId).lean();
      const soldier = await User.findById(soldierId).lean();
      if (!commander || !soldier || commander.unitId !== soldier.unitId) {
        return res.status(403).json({ error: "אין הרשאה" });
      }
    }

    const user = await User.findById(soldierId);
    if (!user || !user.documents?.[type]) {
      return res.status(404).json({ error: "Document not found" });
    }

    const docs = user.documents[type];
    if (!Array.isArray(docs) || parseInt(index) >= docs.length) {
      return res.status(404).json({ error: "Document not found" });
    }

    docs[parseInt(index)].filename = filename;
    await user.save();

    res.json(docs[parseInt(index)]);
  } catch (err) {
    console.error("Update filename error:", err);
    res.status(500).json({ error: "Failed to update filename" });
  }
});

// Update interview note
app.patch("/api/soldier/:soldierId/interview-note/:index", authMiddleware, async (req, res) => {
  try {
    const { soldierId, index } = req.params;
    const { shimur, shipur } = req.body;

    if (req.user.role !== "admin" && req.user.role !== "commander") {
      return res.status(403).json({ error: "Unauthorized" });
    }

    // If commander, verify same unit
    if (req.user.role === "commander") {
      const commander = await User.findById(req.user.userId).lean();
      const soldier = await User.findById(soldierId).lean();
      if (!commander || !soldier || commander.unitId !== soldier.unitId) {
        return res.status(403).json({ error: "אין הרשאה" });
      }
    }

    const user = await User.findById(soldierId);
    if (!user || !user.documents?.interview) {
      return res.status(404).json({ error: "Interview document not found" });
    }

    const docs = user.documents.interview;
    if (!Array.isArray(docs) || parseInt(index) >= docs.length) {
      return res.status(404).json({ error: "Document not found" });
    }

    if (!docs[parseInt(index)].note) {
      docs[parseInt(index)].note = {};
    }

    docs[parseInt(index)].note.shimur = shimur;
    docs[parseInt(index)].note.shipur = shipur;
    await user.save();

    res.json(docs[parseInt(index)]);
  } catch (err) {
    console.error("Update interview note error:", err);
    res.status(500).json({ error: "Failed to update interview note" });
  }
});

// Helper: ensure nested path exists
const ensure = (obj, key, defVal) => {
  if (!obj[key]) obj[key] = defVal;
  return obj[key];
};

// Save (mark) booklet progress for current user
app.post("/api/booklet-progress", authMiddleware, async (req, res) => {
  try {
    const { category, episodeId, title, name, watched, quizAnswered } = req.body || {};
    const bookletTitle = title || name;
    if (!category || !episodeId || !bookletTitle) {
      return res.status(400).json({ error: "missing_fields" });
    }
    const allowedCats = ["professional", "mikrahot"];
    if (!allowedCats.includes(category)) {
      return res.status(400).json({ error: "invalid_category" });
    }

    const user = await User.findById(req.user.userId);
    if (!user) {
      return res.status(404).json({ error: "user_not_found" });
    }

    user.stats = user.stats || {};
    user.stats.bookletsProgress = user.stats.bookletsProgress || {};
    user.stats.bookletsProgress[category] = user.stats.bookletsProgress[category] || {};
    const key = String(episodeId);

    const current = user.stats.bookletsProgress[category][key] || { name: bookletTitle, watched: false, quizAnswered: false };
    user.stats.bookletsProgress[category][key] = {
      name: bookletTitle,
      watched: typeof watched === "boolean" ? watched : current.watched,
      quizAnswered: typeof quizAnswered === "boolean" ? quizAnswered : current.quizAnswered
    };
    await user.save();

    // Fetch again to confirm
    const updatedUser = await User.findById(req.user.userId);
    "DB after save:", updatedUser.stats.bookletsProgress[category][key];

    return res.json(user.stats.bookletsProgress[category][key]);
  } catch (err) {
    console.error("booklet-progress save failed:", err);
    return res.status(500).json({ error: "server_error" });
  }
});
// Get booklet progress (mine or for a specific user - admin/commander)
app.get("/api/booklet-progress", authMiddleware, async (req, res) => {
  try {
    const { mine, userId } = req.query;

    let targetUserId = req.user.userId;
    if (mine === "1" || mine === "true") {
      // keep current user
    } else if (userId) {
      // admin can view anyone
      if (req.user.role === "admin") {
        targetUserId = String(userId);
      } else if (req.user.role === "commander") {
        // commander only same unit
        const commander = await User.findById(req.user.userId).lean();
        const target = await User.findById(userId).lean();
        if (!commander || !target || String(commander.unitId) !== String(target.unitId)) {
          return res.status(403).json({ error: "אין הרשאה - חייל לא ביחידה שלך" });
        }
        targetUserId = String(userId);
      } else {
        return res.status(403).json({ error: "Unauthorized" });
      }
    }

    const user = await User.findById(targetUserId).lean();
    if (!user) return res.status(404).json({ error: "user_not_found" });

    const bp = (user.stats && user.stats.bookletsProgress) || {};
    "GET /api/booklet-progress for user", targetUserId, "->", {
      professional: bp.professional,
      mikrahot: bp.mikrahot
    };

    return res.json({
      professional: bp.professional || {},
      mikrahot: bp.mikrahot || {}
    });
  } catch (err) {
    console.error("booklet-progress get failed:", err);
    return res.status(500).json({ error: "server_error" });
  }
});

app.post("/api/booklet-progress/reset", authMiddleware, async (req, res) => {
  const user = await User.findById(req.user.userId);
if (!(user.stats.bookletsProgress[category] instanceof Map)) {
  user.stats.bookletsProgress[category] = new Map(Object.entries(user.stats.bookletsProgress[category] || {}));
}
user.stats.bookletsProgress[category].set(String(episodeId), {
  name: bookletTitle,
  watched: typeof watched === "boolean" ? watched : current.watched,
  quizAnswered: typeof quizAnswered === "boolean" ? quizAnswered : current.quizAnswered
});
user.markModified("stats.bookletsProgress");
  await user.save();
  res.json({ ok: true });
});

// New endpoint: Get my checklist
app.get("/api/my-checklist", authMiddleware, async (req, res) => {
  const userId = req.user.userId;
  const user = await User.findById(userId);

  const tasks = [];

  // רעיונות אישיים (דוגמה)
  const ideas = await ImportantMessage.find({ forUser: userId });
  ideas.forEach(async idea => {
    const seen = await ImportantMessageSeen.findOne({ user: userId, message: idea._id });
    tasks.push({
      title: `רעיונות אישיים: ${idea.title}`,
      done: !!seen,
      details: idea.content
    });
  });

  // סטטוס קריאה בחוברות מקצועיות
  const professionalTests = await ProfessionalTest.find({ user: userId });
  professionalTests.forEach(test => {
    tasks.push({
      title: `חוברת מקצועית: ${test.bookletName}`,
      done: test.read,
      details: test.read ? "נקרא" : "טרם נקרא"
    });
  });

  // סטטוס קריאה בחוברות מקראות
  const mikrahotTests = await MikrahotTest.find({ user: userId });
  mikrahotTests.forEach(test => {
    tasks.push({
      title: `חוברת מקראות: ${test.bookletName}`,
      done: test.read,
      details: test.read ? "נקרא" : "טרם נקרא"
    });
  });

  // סטטוס מבחני ספורט
  const sportTest = await SportTest.findOne({ user: userId });
  if (sportTest) {
    tasks.push({
      title: "מבחן ספורט",
      done: sportTest.passed,
      details: sportTest.passed ? "עבר" : "לא עבר"
    });
  }

  // סטטוס מבחן מקצועי
  const profTest = await ProfessionalTest.findOne({ user: userId });
  if (profTest) {
    tasks.push({
      title: "מבחן מקצועי",
      done: profTest.passed,
      details: profTest.passed ? "עבר" : "לא עבר"
    });
  }

  // סטטוס מבחן מקראות
  const mikrahotTest = await MikrahotTest.findOne({ user: userId });
  if (mikrahotTest) {
    tasks.push({
      title: "מבחן מקראות",
      done: mikrahotTest.passed,
      details: mikrahotTest.passed ? "עבר" : "לא עבר"
    });
  }

  res.json({ tasks });
});

export const api = onRequest(app);