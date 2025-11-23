// server/routes/tests.js
import express from "express";
import authMiddleware from "../Middleware/auth.js";
import ProfessionalTest from "../models/ProfessionalTest.js";
import MikrahotTest from "../models/MikrahotTest.js";
import User from "../models/usershema.js";

const router = express.Router();

/* =========================
   מקצועי – שמירת תוצאה
   POST /api/professional-tests
   ========================= */
router.post("/professional-tests", authMiddleware, async (req, res) => {
  try {
    const { score, percent, correctCount, total, details } = req.body;
    if (percent == null) {
      return res.status(400).json({ error: "Missing percent" });
    }

    const doc = await ProfessionalTest.create({
      userId: req.user.userId,
      score: score ?? null,
      percent,
      correctCount: correctCount ?? null,
      total: total ?? null,
      details: details ?? null,
    });

    // עדכון סטטיסטיקות מהירות על המשתמש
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

/* =========================
   מקצועי – קריאת תוצאות
   GET /api/professional-tests
   - ?mine=1 → של המשתמש הנוכחי
   - ?userId=... → אדמין/מפקד (אותה יחידה)
   ========================= */
router.get("/professional-tests", authMiddleware, async (req, res) => {
  try {
    const { mine, userId } = req.query;

    if (mine === "1" || mine === "true") {
      const tests = await ProfessionalTest.find({
        userId: req.user.userId,
      }).sort({ createdAt: -1 });
      return res.json(tests);
    }

    if (userId) {
      if (req.user.role === "admin") {
        const tests = await ProfessionalTest.find({ userId }).sort({
          createdAt: -1,
        });
        return res.json(tests);
      }

      if (req.user.role === "commander") {
        const commander = await User.findById(req.user.userId).lean();
        const targetUser = await User.findById(userId).lean();

        if (
          commander &&
          targetUser &&
          commander.unitId &&
          commander.unitId === targetUser.unitId
        ) {
          const tests = await ProfessionalTest.find({ userId }).sort({
            createdAt: -1,
          });
          return res.json(tests);
        }

        return res
          .status(403)
          .json({ error: "אין הרשאה - חייל לא ביחידה שלך" });
      }

      return res.status(403).json({ error: "Unauthorized" });
    }

    if (req.user.role === "admin") {
      const tests = await ProfessionalTest.find()
        .sort({ createdAt: -1 })
        .limit(200);
      return res.json(tests);
    }

    return res.status(403).json({ error: "Unauthorized" });
  } catch (err) {
    console.error("Failed to load professional tests:", err);
    res.status(500).json({ error: "Failed to load professional tests" });
  }
});

/* =========================
   מקצועי – מבחן בודד לפי ID
   GET /api/professional-tests/:id
   ========================= */
router.get("/professional-tests/:id", authMiddleware, async (req, res) => {
  try {
    const doc = await ProfessionalTest.findById(req.params.id);
    if (!doc) return res.status(404).json({ error: "Not found" });

    if (
      String(doc.userId) !== String(req.user.userId) &&
      req.user.role !== "admin"
    ) {
      return res.status(403).json({ error: "Unauthorized" });
    }

    res.json(doc);
  } catch (err) {
    console.error("Failed to load professional test:", err);
    res.status(500).json({ error: "Failed to load professional test" });
  }
});

/* =========================
   מקראות – שמירת תוצאה
   POST /api/mikrahot-tests
   ========================= */
router.post("/mikrahot-tests", authMiddleware, async (req, res) => {
  try {
    const { score = null, percent, correctCount, total, details } =
      req.body || {};
    if (typeof percent !== "number" || typeof total !== "number") {
      return res.status(400).json({ error: "invalid_payload" });
    }

    const doc = await MikrahotTest.create({
      userId: req.user.userId,
      score,
      percent,
      correctCount,
      total,
      details: details || null,
    });

    return res.status(201).json(doc);
  } catch (err) {
    console.error("Save mikrahot test failed:", err);
    return res.status(500).json({ error: "failed_to_save" });
  }
});

/* =========================
   מקראות – קריאת תוצאות
   GET /api/mikrahot-tests
   ========================= */
router.get("/mikrahot-tests", authMiddleware, async (req, res) => {
  try {
    const { mine, userId } = req.query;

    if (mine === "1" || mine === "true") {
      const tests = await MikrahotTest.find({
        userId: req.user.userId,
      })
        .sort({ createdAt: -1 })
        .lean();
      return res.json(tests);
    }

    if (userId) {
      if (req.user.role === "admin") {
        const tests = await MikrahotTest.find({ userId }).sort({
          createdAt: -1,
        });
        return res.json(tests);
      }

      if (req.user.role === "commander") {
        const commander = await User.findById(req.user.userId).lean();
        const targetUser = await User.findById(userId).lean();

        if (
          commander &&
          targetUser &&
          commander.unitId &&
          commander.unitId === targetUser.unitId
        ) {
          const tests = await MikrahotTest.find({ userId }).sort({
            createdAt: -1,
          });
          return res.json(tests);
        }

        return res
          .status(403)
          .json({ error: "אין הרשאה - חייל לא ביחידה שלך" });
      }

      return res.status(403).json({ error: "Unauthorized" });
    }

    if (req.user.role === "admin") {
      const tests = await MikrahotTest.find()
        .sort({ createdAt: -1 })
        .limit(200);
      return res.json(tests);
    }

    return res.status(403).json({ error: "Unauthorized" });
  } catch (err) {
    console.error("Failed to load mikrahot tests:", err);
    res.status(500).json({ error: "Failed to load mikrahot tests" });
  }
});

export default router;
