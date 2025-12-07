import express from "express";
import SportTest from "../models/SportTest.js";
import authMiddleware from "../Middleware/auth.js";

const router = express.Router();

/**
 * Sport Tests Routes
 * ------------------
 * This file provides API endpoints for retrieving sport test results.
 * Features:
 * - Fetch sport tests for a specific user by userId (admin/commander access)
 * - Fetch sport tests for the authenticated user ("me" endpoint)
 * - All endpoints require authentication
 */

/**
 * GET /api/sport-tests/user/:userId
 * ---------------------------------
 * Returns all sport test records for the specified userId.
 * Requires authentication.
 */
router.get("/user/:userId", authMiddleware, async (req, res) => {
  try {
    const tests = await SportTest.find({ userId: req.params.userId });
    res.json(tests);
  } catch (err) {
    res.status(500).json({ error: "Failed to load sport tests" });
  }
});

/**
 * GET /api/sport-tests/me
 * -----------------------
 * Returns all sport test records for the currently authenticated user.
 * Requires authentication.
 */
router.get("/me", authMiddleware, async (req, res) => {
  try {
    const tests = await SportTest.find({ userId: req.user.userId });
    res.json(tests);
  } catch (err) {
    res.status(500).json({ error: "Failed to load sport tests" });
  }
});

/**
 * GET /api/sport-tests/:userId
 * ----------------------------
 * Returns all sport test records for the specified userId.
 * Requires authentication.
 */
router.get("/:userId", authMiddleware, async (req, res) => {
  try {
    const tests = await SportTest.find({ userId: req.params.userId });
    res.json(tests);
  } catch (err) {
    res.status(500).json({ error: "Failed to load sport tests" });
  }
});

export default router;