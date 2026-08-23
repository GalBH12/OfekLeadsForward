// server/routes/users.js
import express from "express";
import jwt from "jsonwebtoken";
import bcrypt from "bcrypt";
import nodemailer from "nodemailer";

// ייבוא בסיס הנתונים וקונברטר המשתמש המעודכן
import { db } from "../config/db.js";
import { userConverter } from "../models/usershema.js";

import authMiddleware from "../Middleware/auth.js";
import { JWT_SECRET, verifyToken, signToken } from "../config/jwt.js";
import { isAdmin } from "../utils/permissions.js";
import { seedForNewUser } from "../seedDefaults.js";
import { GMAIL_USER, GMAIL_PASS } from "../config/params.js";

const router = express.Router();

// הגדרת חיבור לקולקשן משתמשים עם הקונברטר המאובטח ל-Buffers
const usersCollection = db.collection("users").withConverter(userConverter);

/**
 * Helper: Converts user.avatar to base64 and data URL format.
 */
function buildAvatarPayload(avatar) {
  if (!avatar || !avatar.data) return undefined;

  try {
    const buffer = Buffer.isBuffer(avatar.data)
      ? avatar.data
      : Buffer.from(avatar.data, "base64");

    const base64 = buffer.toString("base64");
    const contentType = avatar.contentType || "image/jpeg";
    const dataUrl = `data:${contentType};base64,${base64}`;

    return {
      base64,      // base64 string only
      contentType, // content type
      dataUrl,     // ready for use in <img src={dataUrl} />
    };
  } catch (e) {
    console.error("Error building avatar payload:", e);
    return undefined;
  }
}

/**
 * GET /api/me
 * -----------
 * Returns the authenticated user's profile information.
 */
router.get("/me", authMiddleware, async (req, res) => {
  res.setHeader("Content-Type", "application/json");
  try {
    const userSnapshot = await usersCollection.doc(req.user.userId).get();
    
    if (!userSnapshot.exists) {
      return res.status(404).json({ error: "User not found" });
    }

    const user = userSnapshot.data();

    return res.json({
      userId: user.id,
      email: user.email,
      username: user.username,
      displayName: user.displayName,
      unitId: user.unitId,
      gender: user.gender,
      role: user.role,
      motivationalMessage: user.motivationalMessage || "",
      motivationCompleted: user.motivationCompleted || false,
      shiper: user.shiper || "",
      shimur: user.shimur || "",
      documents: user.documents || { hod: [], interview: [] },
      avatar: buildAvatarPayload(user.avatar),
      stats: user.stats || { testsTaken: 0 },
    });
  } catch (err) {
    console.error("Error fetching user:", err);
    return res.status(500).json({ error: "Failed to fetch user" });
  }
});

/**
 * GET /api/soldier/:id/documents
 */
router.get("/soldier/:id/documents", authMiddleware, async (req, res) => {
  res.setHeader("Content-Type", "application/json");
  try {
    const { id } = req.params;
    const userSnapshot = await usersCollection.doc(id).get();

    if (!userSnapshot.exists) {
      return res.status(404).json({ error: "חייל לא נמצא" });
    }

    const user = userSnapshot.data();
    return res.json(user.documents || { hod: [], interview: [] });
  } catch (err) {
    console.error("❌ Error fetching soldier documents:", err);
    return res.status(500).json({ error: "Failed to fetch soldier documents" });
  }
});

/**
 * GET /api/soldier/:id/documents/hod
 */
router.get("/soldier/:id/documents/hod", async (req, res) => {
  try {
    const { id } = req.params;
    const userSnapshot = await usersCollection.doc(id).get();

    if (!userSnapshot.exists) return res.status(404).send("Soldier not found");
    const user = userSnapshot.data();

    if (Array.isArray(user.documents?.hod) && user.documents.hod.length > 0) {
      const lastHod = user.documents.hod[user.documents.hod.length - 1];
      if (lastHod.data) {
        res.set("Content-Type", lastHod.contentType || "application/pdf");
        res.set("Content-Disposition", `inline; filename="${lastHod.filename || 'hod.pdf'}"`);
        return res.send(lastHod.data);
      }
    }
    return res.status(404).send("No HOD document found");
  } catch (err) {
    console.error(err);
    return res.status(500).send("Server error");
  }
});

/**
 * GET /api/soldier/:id/documents/interview
 */
router.get("/soldier/:id/documents/interview", async (req, res) => {
  try {
    const { id } = req.params;
    const userSnapshot = await usersCollection.doc(id).get();

    if (!userSnapshot.exists) return res.status(404).send("Soldier not found");
    const user = userSnapshot.data();

    if (Array.isArray(user.documents?.interview) && user.documents.interview.length > 0) {
      const lastInterview = user.documents.interview[user.documents.interview.length - 1];
      if (lastInterview.data) {
        res.set("Content-Type", lastInterview.contentType || "application/pdf");
        res.set("Content-Disposition", `inline; filename="${lastInterview.filename || 'interview.pdf'}"`);
        return res.send(lastInterview.data);
      }
    }
    return res.status(404).send("No interview document found");
  } catch (err) {
    console.error(err);
    return res.status(500).send("Server error");
  }
});

/**
 * GET /api/profile/:nickname
 */
router.get("/profile/:nickname", async (req, res) => {
  res.setHeader("Content-Type", "application/json");
  try {
    const { nickname } = req.params;
    const snapshot = await usersCollection.where("displayName", "==", nickname).limit(1).get();

    if (snapshot.empty) {
      return res.status(404).json({ error: "User not found" });
    }

    const user = snapshot.docs[0].data();

    return res.json({
      _id: user.id,
      id: user.id,
      nickname: user.username || "",
      displayName: user.displayName,
      email: user.email,
      role: user.role,
      motivationCompleted: user.motivationCompleted || false,
      testTaken: !!(user.stats?.testsTaken),
      avatar: buildAvatarPayload(user.avatar),
    });
  } catch (err) {
    console.error("Error fetching profile:", err);
    return res.status(500).json({ error: "Server error" });
  }
});

/**
 * POST /api/profile/avatar
 */
router.post("/profile/avatar", authMiddleware, async (req, res) => {
  res.setHeader("Content-Type", "application/json");
  try {
    const { avatarBase64, avatarType } = req.body;

    if (!avatarBase64 || typeof avatarBase64 !== "string") {
      return res.status(400).json({ error: "avatarBase64 is required" });
    }

    const contentType = avatarType || "image/jpeg";
    const parts = avatarBase64.split(",");
    const base64Part = parts.length === 2 ? parts[1] : avatarBase64;
    const buffer = Buffer.from(base64Part, "base64");

    const userDocRef = usersCollection.doc(req.user.userId);
    const userSnapshot = await userDocRef.get();

    if (!userSnapshot.exists) {
      return res.status(404).json({ error: "User not found" });
    }

    const user = userSnapshot.data();
    user.avatar = {
      data: buffer,
      contentType,
    };

    await userDocRef.set(user, { merge: true });
    const avatarPayload = buildAvatarPayload(user.avatar);

    return res.json({
      success: true,
      avatar: avatarPayload,
    });
  } catch (err) {
    console.error("Error uploading avatar (base64):", err);
    return res.status(500).json({ error: "Server error" });
  }
});

/**
 * GET /api/profile/avatar/:userId
 */
router.get("/profile/avatar/:userId", async (req, res) => {
  try {
    const { userId } = req.params;

    if (!userId || userId === "undefined") {
      return res.redirect("/default-avatar.png");
    }

    const userSnapshot = await usersCollection.doc(userId).get();

    if (userSnapshot.exists) {
      const user = userSnapshot.data();
      if (user.avatar && user.avatar.data) {
        const contentType = user.avatar.contentType || "image/jpeg";
        res.set("Content-Type", contentType);

        const data = Buffer.isBuffer(user.avatar.data)
          ? user.avatar.data
          : Buffer.from(user.avatar.data, "base64");

        return res.send(data);
      }
    }
    
    return res.redirect("/default-avatar.png");
  } catch (err) {
    console.error("Error fetching avatar:", err);
    return res.redirect("/default-avatar.png");
  }
});

/**
 * POST /api/profile/motivation
 */
router.post("/profile/motivation", authMiddleware, async (req, res) => {
  res.setHeader("Content-Type", "application/json");
  try {
    const answers = req.body;
    const userId = req.user.userId;
    const userDocRef = usersCollection.doc(userId);

    const userSnapshot = await userDocRef.get();
    if (!userSnapshot.exists) {
      return res.status(404).json({ error: "User not found" });
    }

    await userDocRef.update({
      motivationQuestions: answers,
      motivationCompleted: true,
      motivationCompletedDate: new Date(),
      updatedAt: new Date(),
    });

    return res.json({ success: true });
  } catch (err) {
    console.error("Error saving motivation:", err);
    return res.status(500).json({ error: "Failed to save motivation" });
  }
});

/**
 * POST /api/user/motivational-message
 */
router.post("/user/motivational-message", authMiddleware, async (req, res) => {
  res.setHeader("Content-Type", "application/json");
  try {
    const { motivationQuestions } = req.body;
    const userId = req.user.userId;
    const userDocRef = usersCollection.doc(userId);

    const userSnapshot = await userDocRef.get();
    if (!userSnapshot.exists) {
      return res.status(404).json({ error: "User not found" });
    }

    await userDocRef.update({
      motivationQuestions,
      motivationCompleted: true,
      motivationCompletedDate: new Date(),
      updatedAt: new Date(),
    });

    return res.json({ success: true });
  } catch (err) {
    console.error("Error saving motivational questions:", err);
    return res.status(500).json({ error: "Failed to save motivational questions" });
  }
});

/**
 * GET /api/unit/:unitId/soldiers
 */
router.get("/unit/:unitId/soldiers", authMiddleware, async (req, res) => {
  res.setHeader("Content-Type", "application/json");
  try {
    const unitId = req.params.unitId;
    
    const snapshot = await usersCollection
      .where("unitId", "==", unitId)
      .where("role", "==", "soldier")
      .get();

    const soldiers = snapshot.docs.map(doc => doc.data());

    const authHeader = req.headers.authorization;
    const token = authHeader && authHeader.split(" ")[1];

    let decoded = null;
    try {
      if (token) decoded = jwt.verify(token, JWT_SECRET);
    } catch {
      decoded = null;
    }

    let allowCommanderView = false;
    if (decoded && decoded.role === "commander") {
      try {
        const commanderSnapshot = await usersCollection.doc(decoded.userId).get();
        if (commanderSnapshot.exists) {
          const commander = commanderSnapshot.data();
          if (commander.unitId && commander.unitId === unitId) {
            allowCommanderView = true;
          }
        }
      } catch {
        /* ignore */
      }
    }

    return res.json(
      soldiers.map((s) => {
        const docs = {};

        if (Array.isArray(s.documents?.hod) && s.documents.hod.length > 0) {
          const lastHod = s.documents.hod[s.documents.hod.length - 1];
          docs.hod = {
            filename: lastHod.filename,
            uploadedAt: lastHod.uploadedAt,
            url: `/api/soldier/${s.id}/documents/hod${token ? `?token=${token}` : ""}`,
          };
        }

        if (Array.isArray(s.documents?.interview) && s.documents.interview.length > 0) {
          const lastInterview = s.documents.interview[s.documents.interview.length - 1];
          const interviewObj = {
            filename: lastInterview.filename,
            uploadedAt: lastInterview.uploadedAt,
            url: `/api/soldier/${s.id}/documents/interview${token ? `?token=${token}` : ""}`,
          };

          if (((decoded && decoded.role === "admin") || allowCommanderView) && lastInterview.note) {
            interviewObj.note = {
              shimur: lastInterview.note.shimur ?? undefined,
              shipur: lastInterview.note.shipur ?? undefined,
            };
          }

          docs.interview = interviewObj;
        }

        const stats = s.stats || {};
        const mergedStats = {
          ...stats,
          testsTaken: typeof stats.testsTaken === "number" ? stats.testsTaken : 0,
          testTaken: typeof stats.testsTaken === "number" ? stats.testsTaken : 0,
        };

        return {
          _id: s.id,
          displayName: s.displayName,
          email: s.email,
          avatar: buildAvatarPayload(s.avatar),
          unitId: s.unitId || "",
          rank: s.rank || "",
          serviceYears: s.serviceYears || "",
          kaba: s.kaba || "",
          gender: s.gender || "",
          stats: mergedStats,
          motivationForm: s.motivationQuestions || null,
          documents: Object.keys(docs).length ? docs : undefined,
        };
      })
    );
  } catch (err) {
    console.error("Error fetching unit soldiers:", err);
    return res.status(500).json({ error: "Server error" });
  }
});

/**
 * GET /api/unit/:unitId/commander
 */
router.get("/unit/:unitId/commander", authMiddleware, async (req, res) => {
  res.setHeader("Content-Type", "application/json");
  try {
    const snapshot = await usersCollection
      .where("unitId", "==", req.params.unitId)
      .where("role", "==", "commander")
      .get();

    if (snapshot.empty) {
      return res.json(null);
    }

    const commander = snapshot.docs[0].data();

    return res.json({
      _id: commander.id,
      displayName: commander.displayName,
      email: commander.email,
      avatar: buildAvatarPayload(commander.avatar),
      rank: commander.rank,
      unitId: commander.unitId,
      gender: commander.gender,
    });
  } catch (err) {
    console.error("Error fetching commander:", err);
    return res.status(500).json({ error: "Server error" });
  }
});

/**
 * GET /api/all-users (admin only)
 */
router.get("/all-users", authMiddleware, isAdmin, async (req, res) => {
  res.setHeader("Content-Type", "application/json");
  try {
    const snapshot = await usersCollection.get();
    const users = snapshot.docs.map(doc => doc.data());
    
    const authHeader = req.headers.authorization;
    const token = authHeader && authHeader.split(" ")[1];

    return res.json(
      users.map((s) => {
        const docs = {};

        if (Array.isArray(s.documents?.hod) && s.documents.hod.length > 0) {
          const lastHod = s.documents.hod[s.documents.hod.length - 1];
          docs.hod = {
            filename: lastHod.filename,
            uploadedAt: lastHod.uploadedAt,
            url: `/api/soldier/${s.id}/documents/hod${token ? `?token=${token}` : ""}`,
          };
        }

        if (Array.isArray(s.documents?.interview) && s.documents.interview.length > 0) {
          const lastInterview = s.documents.interview[s.documents.interview.length - 1];
          docs.interview = {
            filename: lastInterview.filename,
            uploadedAt: lastInterview.uploadedAt,
            url: `/api/soldier/${s.id}/documents/interview${token ? `?token=${token}` : ""}`,
          };

          if (lastInterview.note) {
            docs.interview.note = {
              shimur: lastInterview.note.shimur ?? undefined,
              shipur: lastInterview.note.shipur ?? undefined,
            };
          }
        }

        const stats = s.stats || {};
        const mergedStats = {
          ...stats,
          testsTaken: typeof stats.testsTaken === "number" ? stats.testsTaken : 0,
          testTaken: typeof stats.testsTaken === "number" ? stats.testsTaken : 0,
        };

        return {
          _id: s.id,
          displayName: s.displayName,
          email: s.email,
          avatar: buildAvatarPayload(s.avatar),
          unitId: s.unitId || "",
          rank: s.rank || "",
          serviceYears: s.serviceYears || "",
          kaba: s.kaba || "",
          gender: s.gender || "",
          role: s.role || "",
          stats: mergedStats,
          motivationForm: s.motivationQuestions || null,
          documents: Object.keys(docs).length ? docs : undefined,
        };
      })
    );
  } catch (err) {
    console.error("Error fetching all users:", err);
    return res.status(500).json({ error: "Server error" });
  }
});

/**
 * GET /api/all-units (admin only)
 */
router.get("/all-units", authMiddleware, isAdmin, async (req, res) => {
  res.setHeader("Content-Type", "application/json");
  try {
    const snapshot = await usersCollection.get();
    const allUsers = snapshot.docs.map(doc => doc.data());
    
    const uniqueUnits = [...new Set(allUsers.map(u => u.unitId))];

    const result = uniqueUnits
      .filter((u) => u != null && u !== "")
      .map((unitId) => ({ unitId, unitName: unitId }));
      
    return res.json(result);
  } catch (err) {
    console.error("Error fetching units:", err);
    return res.status(500).json({ error: "Failed to fetch units" });
  }
});


/**
 * =======================================================
 * AUTHENTICATION ENDPOINTS (ראוטי התחברות והרשמה)
 * =======================================================
 */

/**
 * POST /api/register
 */
router.post("/register", async (req, res) => {
  res.setHeader("Content-Type", "application/json");
  try {
    const { email, password, displayName, unitId, gender, role } = req.body;

    if (!email || !password || !displayName) {
      return res.status(400).json({ error: "Missing required fields" });
    }

    const existingUserSnapshot = await usersCollection.where("email", "==", email).limit(1).get();
    if (!existingUserSnapshot.empty) {
      return res.status(409).json({ error: "User already exists" });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const username = req.body.username;

    const newUserData = {
      email,
      username,
      passwordHash,
      displayName,
      unitId: unitId || null,
      gender: gender || null,
      role: role || "soldier",
      motivationalMessage: "",
    };

    const docRef = await usersCollection.add(newUserData);

    try {
      await seedForNewUser();
    } catch (seedErr) {
      console.error("⚠️ Seed failed after user registration:", seedErr);
    }

    const token = signToken({
      userId: docRef.id,
      email: newUserData.email,
      role: newUserData.role,
      unitId: newUserData.unitId,
      username: newUserData.username,
      displayName: newUserData.displayName,
      gender: newUserData.gender,
    });

    return res.json({
      token,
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
    return res.status(500).json({ error: "Internal server error" });
  }
});

/**
 * POST /api/login
 */
router.post("/login", async (req, res) => {
  res.setHeader("Content-Type", "application/json");
  try {
    const { emailOrUsername, password } = req.body;

    if (!emailOrUsername || !password) {
      return res.status(400).json({ message: "יש להזין אימייל/שם משתמש וסיסמה" });
    }
    
    let userSnapshot = await usersCollection.where("email", "==", emailOrUsername).limit(1).get();
    
    if (userSnapshot.empty) {
      userSnapshot = await usersCollection.where("username", "==", emailOrUsername).limit(1).get();
    }

    if (userSnapshot.empty) {
      return res.status(400).json({ message: "שם המשתמש או הסיסמה שגויים" });
    }

    const userDoc = userSnapshot.docs[0];
    const user = userDoc.data();

    const match = await bcrypt.compare(password, user.passwordHash);

    if (!match) {
      return res.status(400).json({ message: "שם המשתמש או הסיסמה שגויים" });
    }

    const token = signToken({
      userId: userDoc.id,
      email: user.email,
      role: user.role,
      unitId: user.unitId,
      username: user.username,
      displayName: user.displayName,
      gender: user.gender,
    });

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
    return res.status(500).json({ message: "שגיאת שרת פנימית" });
  }
});

/**
 * POST /api/request-reset-code
 */
router.post("/request-reset-code", async (req, res) => {
  res.setHeader("Content-Type", "application/json");
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({ error: "חסר אימייל" });
    }

    const snapshot = await usersCollection.where("email", "==", email).limit(1).get();

    if (snapshot.empty) {
      return res.json({ message: "אם המשתמש קיים, נשלח קוד איפוס" });
    }

    const userDocRef = snapshot.docs[0].ref;
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    
    await userDocRef.update({
      resetCode: code,
      resetCodeExpires: new Date(Date.now() + 1000 * 60 * 10)
    });

    const gmailUser = process.env.GMAIL_USER || (typeof GMAIL_USER?.value === 'function' ? GMAIL_USER.value() : GMAIL_USER);
    const gmailPass = process.env.GMAIL_PASS || (typeof GMAIL_PASS?.value === 'function' ? GMAIL_PASS.value() : GMAIL_PASS);

    if (!gmailUser || !gmailPass) {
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
    return res.status(500).json({ error: "Server error", details: String(err) });
  }
});

/**
 * POST /api/reset-password-with-code
 */
router.post("/reset-password-with-code", async (req, res) => {
  res.setHeader("Content-Type", "application/json");
  try {
    const { email, code, password } = req.body;

    if (!email || !code || !password) {
      return res.status(400).json({ error: "שדות חסרים" });
    }

    const snapshot = await usersCollection
      .where("email", "==", email)
      .where("resetCode", "==", code)
      .where("resetCodeExpires", ">", new Date())
      .limit(1)
      .get();

    if (snapshot.empty) {
      return res.status(400).json({ error: "קוד לא תקין או פג תוקף" });
    }

    const userDocRef = snapshot.docs[0].ref;
    const newPasswordHash = await bcrypt.hash(password, 10);

    await userDocRef.update({
      passwordHash: newPasswordHash,
      resetCode: null,
      resetCodeExpires: null
    });

    return res.json({ success: true });
  } catch (err) {
    console.error("Reset password with code error:", err);
    return res.status(500).json({ error: "Server error" });
  }
});

/**
 * GET /api/protected
 */
router.get("/protected", (req, res) => {
  res.setHeader("Content-Type", "application/json");
  const authHeader = req.headers.authorization;
  if (!authHeader) return res.status(401).json({ error: "Missing token" });

  const token = authHeader.replace("Bearer ", "");
  const payload = verifyToken(token);
  if (!payload) return res.status(401).json({ error: "Invalid token" });

  return res.json({ message: "Protected data", user: payload });
});

export default router;
