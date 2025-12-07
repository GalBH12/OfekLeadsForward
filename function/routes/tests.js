// server/routes/tests.js
import express from "express";
import authMiddleware from "../Middleware/auth.js";
import ProfessionalTest from "../models/ProfessionalTest.js";
import MikrahotTest from "../models/MikrahotTest.js";
import User from "../models/usershema.js";

const router = express.Router();

/**
 * Professional Tests API
 * ----------------------
 * Endpoints for saving and retrieving professional test results.
 * Features:
 * - Save a new professional test result for the authenticated user.
 * - Retrieve professional test results for the authenticated user, a specific user, or all users (admin only).
 * - Retrieve a single professional test result by its ID.
 * - Updates user statistics after saving a new test result.
 */

/**
 * POST /api/professional-tests
 * ----------------------------
 * Save a new professional test result for the authenticated user.
 * Request body must include:
 * - percent (required)
 * - score, correctCount, total, details (optional)
 * Also updates user statistics (last score, tests taken, last test date).
 * Returns the created test document.
 */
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

    // Update user statistics after saving a test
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

/**
 * GET /api/professional-tests
 * ---------------------------
 * Retrieve professional test results.
 * Query parameters:
 * - mine=1 or mine=true: Get results for the authenticated user.
 * - userId: Get results for a specific user (admin or commander of same unit).
 * - No parameters: Admins can get up to 200 recent results for all users.
 * Access control:
 * - Admins can access all results.
 * - Commanders can access results for users in their unit.
 * - Other users can only access their own results.
 */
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
          .json({ error: "Unauthorized - user not in your unit" });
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

/**
 * GET /api/professional-tests/:id
 * -------------------------------
 * Retrieve a single professional test result by its ID.
 * Only the test owner or an admin can access the result.
 * Returns 404 if not found, 403 if unauthorized.
 */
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

/**
 * Mikrahot Tests API
 * ------------------
 * Endpoints for saving and retrieving mikrahot test results.
 * Features:
 * - Save a new mikrahot test result for the authenticated user.
 * - Retrieve mikrahot test results for the authenticated user, a specific user, or all users (admin only).
 */

/**
 * POST /api/mikrahot-tests
 * ------------------------
 * Save a new mikrahot test result for the authenticated user.
 * Request body must include:
 * - percent (number, required)
 * - total (number, required)
 * - score, correctCount, details (optional)
 * Returns the created test document.
 */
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

/**
 * GET /api/mikrahot-tests
 * -----------------------
 * Retrieve mikrahot test results.
 * Query parameters:
 * - mine=1 or mine=true: Get results for the authenticated user.
 * - userId: Get results for a specific user (admin or commander of same unit).
 * - No parameters: Admins can get up to 200 recent results for all users.
 * Access control:
 * - Admins can access all results.
 * - Commanders can access results for users in their unit.
 * - Other users can only access their own results.
 */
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
          .json({ error: "Unauthorized - user not in your unit" });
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
