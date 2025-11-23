// server/routes/users.js
import express from "express";
import multer from "multer";
import jwt from "jsonwebtoken";

import User from "../models/usershema.js";
import authMiddleware from "../Middleware/auth.js";
import { JWT_SECRET } from "../config/jwt.js";
import { isAdmin } from "../utils/permissions.js";

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage() });

// GET /api/me
router.get("/me", authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.user.userId).select("-passwordHash");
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
      shiper: user.shiper || "",
      shimur: user.shimur || "",
      documents: user.documents || [],
    });
  } catch (err) {
    console.error("Error fetching user:", err);
    res.status(500).json({ error: "Failed to fetch user" });
  }
});

// GET /api/profile/:nickname
router.get("/profile/:nickname", async (req, res) => {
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
      testTaken: user.testTaken || false,
    });
  } catch (err) {
    res.status(500).json({ error: "Server error" });
  }
});

// Upload avatar
router.post(
  "/profile/avatar",
  authMiddleware,
  upload.single("avatar"),
  async (req, res) => {
    try {
      const user = await User.findById(req.user.userId);
      if (!user) return res.status(404).json({ error: "User not found" });

      user.avatar = {
        data: req.file.buffer,
        contentType: req.file.mimetype,
      };
      await user.save();

      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ error: "Server error" });
    }
  }
);

// Get avatar
router.get("/profile/avatar/:userId", async (req, res) => {
  if (!req.params.userId || req.params.userId === "undefined") {
    return res.redirect("/default-avatar.png");
  }

  const user = await User.findById(req.params.userId);
  if (user && user.avatar && user.avatar.data) {
    res.set("Content-Type", user.avatar.contentType || "image/jpeg");
    const data = Buffer.isBuffer(user.avatar.data)
      ? user.avatar.data
      : Buffer.from(user.avatar.data, "base64");
    res.send(data);
  } else {
    res.redirect("/default-avatar.png");
  }
});

// POST /api/profile/motivation
router.post(
  "/profile/motivation",
  authMiddleware,
  async (req, res) => {
    try {
      const answers = req.body;
      const userId = req.user.userId;

      const user = await User.findByIdAndUpdate(
        userId,
        {
          motivationQuestions: answers,
          motivationCompleted: true,
        },
        { new: true }
      ).select("-passwordHash");

      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      res.json({ success: true, user });
    } catch (err) {
      console.error("Error saving motivation:", err);
      res.status(500).json({ error: "Failed to save motivation" });
    }
  }
);

// POST /api/user/motivational-message
router.post(
  "/user/motivational-message",
  authMiddleware,
  async (req, res) => {
    try {
      const { motivationQuestions } = req.body;
      const userId = req.user.userId;

      const user = await User.findByIdAndUpdate(
        userId,
        {
          motivationQuestions,
          motivationCompleted: true,
        },
        { new: true }
      ).select("-passwordHash");

      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      res.json({ success: true, user });
    } catch (err) {
      console.error("Error saving motivational questions:", err);
      res.status(500).json({ error: "Failed to save motivational questions" });
    }
  }
);

// GET /api/unit/:unitId/soldiers
router.get(
  "/unit/:unitId/soldiers",
  authMiddleware,
  async (req, res) => {
    try {
      const soldiers = await User.find({
        unitId: req.params.unitId,
        role: "soldier",
      });

      const token =
        req.headers.authorization &&
        req.headers.authorization.split(" ")[1];

      let decoded = null;
      try {
        if (token) decoded = jwt.verify(token, JWT_SECRET);
      } catch {
        decoded = null;
      }

      let allowCommanderView = false;
      if (decoded && decoded.role === "commander") {
        try {
          const commander = await User.findById(decoded.userId).lean();
          if (
            commander &&
            commander.unitId &&
            commander.unitId === req.params.unitId
          )
            allowCommanderView = true;
        } catch {
          /* ignore */
        }
      }

      res.json(
        soldiers.map((s) => {
          const docs = {};
          if (s.documents && s.documents.hod) {
            docs.hod = {
              filename: s.documents.hod.filename,
              url: `/api/soldier/${s._id}/documents/hod${
                token ? `?token=${token}` : ""
              }`,
            };
          }
          if (s.documents && s.documents.interview) {
            const interviewObj = {
              filename: s.documents.interview.filename,
              url: `/api/soldier/${s._id}/documents/interview${
                token ? `?token=${token}` : ""
              }`,
            };
            if (
              (decoded && decoded.role === "admin") ||
              allowCommanderView
            ) {
              if (s.documents.interview.note) {
                interviewObj.note = {
                  shimur: s.documents.interview.note.shimur ?? undefined,
                  shipur: s.documents.interview.note.shipur ?? undefined,
                };
              }
            }
            docs.interview = interviewObj;
          }
          return {
            _id: s._id,
            displayName: s.displayName,
            email: s.email,
            avatar:
              s.avatar && s.avatar.data
                ? {
                    data: Buffer.isBuffer(s.avatar.data)
                      ? s.avatar.data.toString("base64")
                      : s.avatar.data,
                    contentType: s.avatar.contentType,
                  }
                : undefined,
            unitId: s.unitId || "",
            rank: s.rank || "",
            serviceYears: s.serviceYears || "",
            kaba: s.kaba || "",
            gender: s.gender || "",
            stats: s.stats || { testTaken: 0 },
            motivationForm: s.motivationQuestions || null,
            documents: Object.keys(docs).length ? docs : undefined,
          };
        })
      );
    } catch (err) {
      res.status(500).json({ error: "Server error" });
    }
  }
);

// GET /api/unit/:unitId/commander
router.get(
  "/unit/:unitId/commander",
  authMiddleware,
  async (req, res) => {
    const commander = await User.findOne({
      unitId: req.params.unitId,
      role: "commander",
    });
    if (commander) {
      res.json({
        _id: commander._id,
        displayName: commander.displayName,
        email: commander.email,
        avatar: commander.avatar,
        rank: commander.rank,
        unitId: commander.unitId,
        gender: commander.gender,
      });
    } else {
      res.json(null);
    }
  }
);

// GET /api/all-users (admin)
router.get("/all-users", authMiddleware, isAdmin, async (req, res) => {
  try {
    const users = await User.find({});
    const token =
      req.headers.authorization &&
      req.headers.authorization.split(" ")[1];

    res.json(
      users.map((s) => {
        const docs = {};
        if (s.documents && s.documents.hod)
          docs.hod = {
            filename: s.documents.hod.filename,
            url: `/api/soldier/${s._id}/documents/hod${
              token ? `?token=${token}` : ""
            }`,
          };
        if (s.documents && s.documents.interview)
          docs.interview = {
            filename: s.documents.interview.filename,
            url: `/api/soldier/${s._id}/documents/interview${
              token ? `?token=${token}` : ""
            }`,
          };
        if (
          s.documents &&
          s.documents.interview &&
          s.documents.interview.note
        ) {
          docs.interview = docs.interview || {};
          docs.interview.note = {
            shimur: s.documents.interview.note.shimur ?? undefined,
            shipur: s.documents.interview.note.shipur ?? undefined,
          };
        }
        return {
          _id: s._id,
          displayName: s.displayName,
          email: s.email,
          avatar:
            s.avatar && s.avatar.data
              ? {
                  data: Buffer.isBuffer(s.avatar.data)
                    ? s.avatar.data.toString("base64")
                    : s.avatar.data,
                  contentType: s.avatar.contentType,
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
          documents: Object.keys(docs).length ? docs : undefined,
        };
      })
    );
  } catch (err) {
    res.status(500).json({ error: "Server error" });
  }
});

// GET /api/all-units (admin)
router.get("/all-units", authMiddleware, isAdmin, async (req, res) => {
  try {
    const units = await User.distinct("unitId");
    const result = units
      .filter((u) => u != null && u !== "")
      .map((unitId) => ({ unitId, unitName: unitId }));
    res.json(result);
  } catch (err) {
    console.error("Error fetching units:", err);
    res.status(500).json({ error: "Failed to fetch units" });
  }
});

export default router;
