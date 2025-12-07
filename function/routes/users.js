// server/routes/users.js
import express from "express";
import jwt from "jsonwebtoken";

import User from "../models/usershema.js";
import authMiddleware from "../Middleware/auth.js";
import { JWT_SECRET } from "../config/jwt.js";
import { isAdmin } from "../utils/permissions.js";

const router = express.Router();

/**
 * Helper: Converts user.avatar to base64 and data URL format.
 * Avatar model:
 * {
 *   data: <Buffer | base64 string>,
 *   contentType: "image/jpeg" | "image/png" | ...
 * }
 * Returns an object with base64 string, content type, and data URL for use in <img src={dataUrl} />.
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
 * Excludes password hash.
 * Includes avatar as base64/data URL, stats, and documents.
 */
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
      avatar: buildAvatarPayload(user.avatar),
      stats: user.stats || { testsTaken: 0 },
    });
  } catch (err) {
    console.error("Error fetching user:", err);
    res.status(500).json({ error: "Failed to fetch user" });
  }
});

/**
 * GET /api/profile/:nickname
 * --------------------------
 * Returns public profile information for a user by nickname.
 * Includes avatar, motivation status, and basic info.
 */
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
      avatar: buildAvatarPayload(user.avatar),
    });
  } catch (err) {
    console.error("Error fetching profile:", err);
    res.status(500).json({ error: "Server error" });
  }
});

/**
 * POST /api/profile/avatar
 * ------------------------
 * Uploads a new avatar for the authenticated user.
 * Accepts base64 image data and content type.
 * Stores avatar as buffer and returns the avatar payload.
 */
router.post("/profile/avatar", authMiddleware, async (req, res) => {
  try {
    const { avatarBase64, avatarType } = req.body;

    if (!avatarBase64 || typeof avatarBase64 !== "string") {
      console.error("❌ /profile/avatar missing avatarBase64");
      return res.status(400).json({ error: "avatarBase64 is required" });
    }

    const contentType = avatarType || "image/jpeg";

    // Expects data URL: data:image/png;base64,XXXX...
    const parts = avatarBase64.split(",");
    const base64Part = parts.length === 2 ? parts[1] : avatarBase64;

    const buffer = Buffer.from(base64Part, "base64");

    const user = await User.findById(req.user.userId);
    if (!user) {
      console.error("❌ /profile/avatar user not found", req.user.userId);
      return res.status(404).json({ error: "User not found" });
    }

    user.avatar = {
      data: buffer,
      contentType,
    };

    await user.save();

    const avatarPayload = buildAvatarPayload(user.avatar);

    return res.json({
      success: true,
      avatar: avatarPayload, // { base64, contentType, dataUrl }
    });
  } catch (err) {
    console.error("Error uploading avatar (base64):", err);
    return res.status(500).json({ error: "Server error" });
  }
});

/**
 * GET /api/profile/avatar/:userId
 * -------------------------------
 * Returns the avatar image for a user by userId.
 * If not found, redirects to the default avatar image.
 */
router.get("/profile/avatar/:userId", async (req, res) => {
  try {
    const { userId } = req.params;

    if (!userId || userId === "undefined") {
      return res.redirect("/default-avatar.png");
    }

    const user = await User.findById(userId);

    if (user && user.avatar && user.avatar.data) {
      const contentType = user.avatar.contentType || "image/jpeg";
      res.set("Content-Type", contentType);

      const data = Buffer.isBuffer(user.avatar.data)
        ? user.avatar.data
        : Buffer.from(user.avatar.data, "base64");

      return res.send(data);
    } else {
      return res.redirect("/default-avatar.png");
    }
  } catch (err) {
    console.error("Error fetching avatar:", err);
    return res.redirect("/default-avatar.png");
  }
});

/**
 * POST /api/profile/motivation
 * ----------------------------
 * Saves motivation answers for the authenticated user.
 * Marks motivation as completed.
 * Returns updated user object.
 */
router.post("/profile/motivation", authMiddleware, async (req, res) => {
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
});

/**
 * POST /api/user/motivational-message
 * -----------------------------------
 * Saves motivational questions for the authenticated user.
 * Marks motivation as completed.
 * Returns updated user object.
 */
router.post("/user/motivational-message", authMiddleware, async (req, res) => {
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
});

/**
 * GET /api/unit/:unitId/soldiers
 * ------------------------------
 * Returns all soldiers in a specific unit.
 * Includes document info (hod, interview), avatar, stats, and motivation form.
 * Commanders can view interview notes for their own unit.
 */
router.get("/unit/:unitId/soldiers", authMiddleware, async (req, res) => {
  try {
    const unitId = req.params.unitId;
    const soldiers = await User.find({
      unitId,
      role: "soldier",
    });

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
        const commander = await User.findById(decoded.userId).lean();
        if (commander && commander.unitId && commander.unitId === unitId) {
          allowCommanderView = true;
        }
      } catch {
        /* ignore */
      }
    }

    res.json(
      soldiers.map((s) => {
        const docs = {};

        // hod document: take the latest
        if (Array.isArray(s.documents?.hod) && s.documents.hod.length > 0) {
          const lastHod = s.documents.hod[s.documents.hod.length - 1];
          docs.hod = {
            filename: lastHod.filename,
            uploadedAt: lastHod.uploadedAt,
            url: `/api/soldier/${s._id}/documents/hod${
              token ? `?token=${token}` : ""
            }`,
          };
        }

        // interview document: take the latest
        if (
          Array.isArray(s.documents?.interview) &&
          s.documents.interview.length > 0
        ) {
          const lastInterview =
            s.documents.interview[s.documents.interview.length - 1];
          const interviewObj = {
            filename: lastInterview.filename,
            uploadedAt: lastInterview.uploadedAt,
            url: `/api/soldier/${s._id}/documents/interview${
              token ? `?token=${token}` : ""
            }`,
          };

          // Admins and commanders of the unit can view interview notes
          if (
            ((decoded && decoded.role === "admin") || allowCommanderView) &&
            lastInterview.note
          ) {
            interviewObj.note = {
              shimur: lastInterview.note.shimur ?? undefined,
              shipur: lastInterview.note.shipur ?? undefined,
            };
          }

          docs.interview = interviewObj;
        }

        // Merge stats: supports both testsTaken and testTaken fields
        const stats = s.stats || {};
        const mergedStats = {
          ...stats,
          testsTaken:
            typeof stats.testsTaken === "number"
              ? stats.testsTaken
              : typeof stats.testTaken === "number"
              ? stats.testTaken
              : 0,
          testTaken:
            typeof stats.testTaken === "number"
              ? stats.testTaken
              : typeof stats.testsTaken === "number"
              ? stats.testsTaken
              : 0,
        };

        return {
          _id: s._id,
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
    res.status(500).json({ error: "Server error" });
  }
});

/**
 * GET /api/unit/:unitId/commander
 * -------------------------------
 * Returns commander information for a specific unit.
 * Includes avatar and basic info.
 */
router.get("/unit/:unitId/commander", authMiddleware, async (req, res) => {
  try {
    const commander = await User.findOne({
      unitId: req.params.unitId,
      role: "commander",
    });

    if (!commander) {
      return res.json(null);
    }

    res.json({
      _id: commander._id,
      displayName: commander.displayName,
      email: commander.email,
      avatar: buildAvatarPayload(commander.avatar),
      rank: commander.rank,
      unitId: commander.unitId,
      gender: commander.gender,
    });
  } catch (err) {
    console.error("Error fetching commander:", err);
    res.status(500).json({ error: "Server error" });
  }
});

/**
 * GET /api/all-users (admin only)
 * -------------------------------
 * Returns all users in the system.
 * Includes avatar, stats, motivation form, and document info.
 * Admin access required.
 */
router.get("/all-users", authMiddleware, isAdmin, async (req, res) => {
  try {
    const users = await User.find({});
    const authHeader = req.headers.authorization;
    const token = authHeader && authHeader.split(" ")[1];

    res.json(
      users.map((s) => {
        const docs = {};

        if (Array.isArray(s.documents?.hod) && s.documents.hod.length > 0) {
          const lastHod = s.documents.hod[s.documents.hod.length - 1];
          docs.hod = {
            filename: lastHod.filename,
            uploadedAt: lastHod.uploadedAt,
            url: `/api/soldier/${s._id}/documents/hod${
              token ? `?token=${token}` : ""
            }`,
          };
        }

        if (
          Array.isArray(s.documents?.interview) &&
          s.documents.interview.length > 0
        ) {
          const lastInterview =
            s.documents.interview[s.documents.interview.length - 1];
          docs.interview = {
            filename: lastInterview.filename,
            uploadedAt: lastInterview.uploadedAt,
            url: `/api/soldier/${s._id}/documents/interview${
              token ? `?token=${token}` : ""
            }`,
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
          testsTaken:
            typeof stats.testsTaken === "number"
              ? stats.testsTaken
              : typeof stats.testTaken === "number"
              ? stats.testTaken
              : 0,
          testTaken:
            typeof stats.testTaken === "number"
              ? stats.testTaken
              : typeof stats.testsTaken === "number"
              ? stats.testsTaken
              : 0,
        };

        return {
          _id: s._id,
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
    res.status(500).json({ error: "Server error" });
  }
});

/**
 * GET /api/all-units (admin only)
 * -------------------------------
 * Returns all distinct unit IDs in the system.
 * Admin access required.
 */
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