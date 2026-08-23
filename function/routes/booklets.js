/**
 * Booklets Progress Routes
 * ------------------------
 * This file manages API endpoints related to user progress in booklets (learning modules) mofied for Cloud Firestore.
 */

import express from "express";
import authMiddleware from "../Middleware/auth.js";

// Import the shared Firestore instance and the user converter
import { db } from "../config/db.js";
import { userConverter } from "../models/usershema.js";

const router = express.Router();

// Reference to the users collection with converter applied
const usersCollection = db.collection("users").withConverter(userConverter);

/**
 * POST /api/booklet-progress
 * --------------------------
 * Saves or updates the user's progress for a specific booklet episode.
 */
router.post("/booklet-progress", authMiddleware, async (req, res) => {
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

    const userDocRef = usersCollection.doc(req.user.userId);
    const userSnapshot = await userDocRef.get();
    
    if (!userSnapshot.exists) {
      return res.status(404).json({ error: "user_not_found" });
    }

    const user = userSnapshot.data();
    const key = String(episodeId);

    // Navigate safely through the object structure to find current values
    const currentProgress = user.stats?.bookletsProgress?.[category]?.[key] || {
      name: bookletTitle,
      watched: false,
      quizAnswered: false,
    };

    const updatedEpisodeProgress = {
      name: bookletTitle,
      watched: typeof watched === "boolean" ? watched : currentProgress.watched,
      quizAnswered: typeof quizAnswered === "boolean" ? quizAnswered : currentProgress.quizAnswered,
      watchedAt: watched === true ? new Date() : currentProgress.watchedAt || null,
      quizDate: quizAnswered === true ? new Date() : currentProgress.quizDate || null,
    };

    // Construct precise dot notation path to avoid overriding other nested stats fields
    const updatePath = `stats.bookletsProgress.${category}.${key}`;

    await userDocRef.update({
      [updatePath]: updatedEpisodeProgress,
      updatedAt: new Date()
    });

    return res.json(updatedEpisodeProgress);
  } catch (err) {
    console.error("booklet-progress save failed:", err);
    return res.status(500).json({ error: "server_error" });
  }
});

/**
 * GET /api/booklet-progress
 * -------------------------
 * Retrieves booklet progress for a user.
 */
router.get("/booklet-progress", authMiddleware, async (req, res) => {
  try {
    const { mine, userId } = req.query;

    let targetUserId = req.user.userId;
    if (mine === "1" || mine === "true") {
      // Stay with current user
    } else if (userId) {
      if (req.user.role === "admin") {
        targetUserId = String(userId);
      } else if (req.user.role === "commander") {
        const commanderSnapshot = await usersCollection.doc(req.user.userId).get();
        const targetSnapshot = await usersCollection.doc(String(userId)).get();

        if (!commanderSnapshot.exists || !targetSnapshot.exists) {
          return res.status(403).json({ error: "אין הרשאה - חייל לא ביחידה שלך" });
        }

        const commander = commanderSnapshot.data();
        const target = targetSnapshot.data();

        if (String(commander.unitId) !== String(target.unitId)) {
          return res.status(403).json({ error: "אין הרשאה - חייל לא ביחידה שלך" });
        }
        targetUserId = String(userId);
      } else {
        return res.status(403).json({ error: "Unauthorized" });
      }
    }

    const userSnapshot = await usersCollection.doc(targetUserId).get();
    if (!userSnapshot.exists) return res.status(404).json({ error: "user_not_found" });

    const user = userSnapshot.data();
    const bp = user.stats?.bookletsProgress || {};

    return res.json({
      professional: bp.professional || {},
      mikrahot: bp.mikrahot || {},
    });
  } catch (err) {
    console.error("booklet-progress get failed:", err);
    return res.status(500).json({ error: "server_error" });
  }
});

/**
 * POST /api/booklet-progress/reset
 * --------------------------------
 * Resets the booklet progress for the current user.
 */
router.post("/booklet-progress/reset", authMiddleware, async (req, res) => {
  try {
    const userDocRef = usersCollection.doc(req.user.userId);
    const userSnapshot = await userDocRef.get();
    
    if (!userSnapshot.exists) {
      return res.status(404).json({ error: "user_not_found" });
    }

    // Reset bookletsProgress using direct path updates
    await userDocRef.update({
      "stats.bookletsProgress": { professional: {}, mikrahot: {} },
      updatedAt: new Date()
    });

    res.json({ ok: true });
  } catch (err) {
    console.error("reset booklet-progress failed:", err);
    res.status(500).json({ error: "server_error" });
  }
});

export default router;
