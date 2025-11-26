// server/routes/booklets.js
import express from "express";
import authMiddleware from "../Middleware/auth.js";
import User from "../models/usershema.js";

const router = express.Router();

// POST /api/booklet-progress
router.post("/booklet-progress", authMiddleware, async (req, res) => {
  try {
    const { category, episodeId, title, name, watched, quizAnswered } =
      req.body || {};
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
    user.stats.bookletsProgress[category] =
      user.stats.bookletsProgress[category] || {};
    const key = String(episodeId);

    const current =
      user.stats.bookletsProgress[category][key] || {
        name: bookletTitle,
        watched: false,
        quizAnswered: false,
      };
    user.stats.bookletsProgress[category][key] = {
      name: bookletTitle,
      watched:
        typeof watched === "boolean" ? watched : current.watched,
      quizAnswered:
        typeof quizAnswered === "boolean"
          ? quizAnswered
          : current.quizAnswered,
    };
    await user.save();

    return res.json(user.stats.bookletsProgress[category][key]);
  } catch (err) {
    console.error("booklet-progress save failed:", err);
    return res.status(500).json({ error: "server_error" });
  }
});

// GET /api/booklet-progress
router.get("/booklet-progress", authMiddleware, async (req, res) => {
  try {
    const { mine, userId } = req.query;

    let targetUserId = req.user.userId;
    if (mine === "1" || mine === "true") {
      // נשאר current user
    } else if (userId) {
      if (req.user.role === "admin") {
        targetUserId = String(userId);
      } else if (req.user.role === "commander") {
        const commander = await User.findById(req.user.userId).lean();
        const target = await User.findById(userId).lean();
        if (
          !commander ||
          !target ||
          String(commander.unitId) !== String(target.unitId)
        ) {
          return res
            .status(403)
            .json({ error: "אין הרשאה - חייל לא ביחידה שלך" });
        }
        targetUserId = String(userId);
      } else {
        return res.status(403).json({ error: "Unauthorized" });
      }
    }

    const user = await User.findById(targetUserId).lean();
    if (!user) return res.status(404).json({ error: "user_not_found" });

    const bp = (user.stats && user.stats.bookletsProgress) || {};

    return res.json({
      professional: bp.professional || {},
      mikrahot: bp.mikrahot || {},
    });
  } catch (err) {
    console.error("booklet-progress get failed:", err);
    return res.status(500).json({ error: "server_error" });
  }
});

// POST /api/booklet-progress/reset – איפוס למשתמש הנוכחי
router.post(
  "/booklet-progress/reset",
  authMiddleware,
  async (req, res) => {
    try {
      const user = await User.findById(req.user.userId);
      if (!user) {
        return res.status(404).json({ error: "user_not_found" });
      }
      user.stats = user.stats || {};
      user.stats.bookletsProgress = { professional: {}, mikrahot: {} };
      await user.save();
      res.json({ ok: true });
    } catch (err) {
      console.error("reset booklet-progress failed:", err);
      res.status(500).json({ error: "server_error" });
    }
  }
);

export default router;