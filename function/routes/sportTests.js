import express from "express";
import SportTest from "../models/SportTest.js";
import authMiddleware from "../Middleware/auth.js";

const router = express.Router();

// קבלת מבחני ספורט לפי userId
router.get("/user/:userId", authMiddleware, async (req, res) => {
  try {
    const tests = await SportTest.find({ userId: req.params.userId });
    res.json(tests);
  } catch (err) {
    res.status(500).json({ error: "שגיאה בטעינה" });
  }
});

router.get("/me", authMiddleware, async (req, res) => {
  try {
    const tests = await SportTest.find({ userId: req.user.userId });
    res.json(tests);
  } catch (err) {
    res.status(500).json({ error: "שגיאה בטעינה" });
  }
});

router.get("/:userId", authMiddleware, async (req, res) => {
  try {
    const tests = await SportTest.find({ userId: req.params.userId });
    res.json(tests);
  } catch (err) {
    res.status(500).json({ error: "שגיאה בטעינה" });
  }
});

export default router;