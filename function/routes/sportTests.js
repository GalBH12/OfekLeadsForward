// server/routes/sportTests.js
import express from "express";
import authMiddleware from "../Middleware/auth.js";

// Import the shared Firestore instance and converter
import { db } from "../config/db.js";
import { sportTestConverter } from "../models/SportTest.js";

const router = express.Router();

// Reference to the collection with converter applied
const sportTestsCollection = db.collection("sportTests").withConverter(sportTestConverter);

router.post("/", authMiddleware, async (req, res) => {
  try {
    const distance = Number(req.body.distance);
    const pushUps = Number(req.body.pushUps ?? 0);
    const time = String(req.body.time || "");
    if (!Number.isFinite(distance) || distance <= 0 || !/^\d{1,3}:\d{2}$/.test(time)) {
      return res.status(400).json({ error: "Invalid sport test payload" });
    }
    const ref = await sportTestsCollection.add({
      userId: String(req.user.userId),
      gender: req.body.gender,
      distance,
      time,
      pushUps: Number.isFinite(pushUps) ? pushUps : 0,
      passed: Boolean(req.body.passed),
      date: new Date(),
      createdAt: new Date(),
    });
    return res.status(201).json({ ...(await ref.get()).data(), id: ref.id, _id: ref.id });
  } catch (err) {
    console.error("Error saving sport test:", err);
    return res.status(500).json({ error: "Failed to save sport test" });
  }
});

/**
 * GET /api/sport-tests/user/:userId
 * ---------------------------------
 */
router.get("/user/:userId", authMiddleware, async (req, res) => {
  try {
    // Firestore equivalent to SportTest.find({ userId })
    const snapshot = await sportTestsCollection.where("userId", "==", req.params.userId).get();
    const tests = snapshot.docs.map(doc => doc.data());
    
    res.json(tests);
  } catch (err) {
    console.error("Error loading sport tests:", err);
    res.status(500).json({ error: "Failed to load sport tests" });
  }
});

/**
 * GET /api/sport-tests/me
 * -----------------------
 */
router.get("/me", authMiddleware, async (req, res) => {
  try {
    const currentUserId = req.user.userId || req.user._id;

    // Fetch tests matching the currently authenticated user's ID
    const snapshot = await sportTestsCollection.where("userId", "==", String(currentUserId)).get();
    const tests = snapshot.docs.map(doc => doc.data());
    
    res.json(tests);
  } catch (err) {
    console.error("Error loading sport tests for current user:", err);
    res.status(500).json({ error: "Failed to load sport tests" });
  }
});

/**
 * GET /api/sport-tests/:userId
 * ----------------------------
 */
router.get("/:userId", authMiddleware, async (req, res) => {
  try {
    const snapshot = await sportTestsCollection.where("userId", "==", req.params.userId).get();
    const tests = snapshot.docs.map(doc => doc.data());
    
    res.json(tests);
  } catch (err) {
    console.error("Error loading sport tests:", err);
    res.status(500).json({ error: "Failed to load sport tests" });
  }
});

export default router;
