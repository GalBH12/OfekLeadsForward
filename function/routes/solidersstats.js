// server/routes/stats.js
import express from "express";
import authMiddleware from "../Middleware/auth.js";
import User from "../models/usershema.js";
import SportTest from "../models/SportTest.js";
import MikrahotTest from "../models/MikrahotTest.js";
import ProfessionalTest from "../models/ProfessionalTest.js";

const router = express.Router();

/**
 * GET /api/stats/soldiers
 * -----------------------
 * Returns statistics for all soldiers (excluding admins and commanders).
 * For each soldier, the response includes:
 * - Basic user info (id, displayName, unitId)
 * - Booklets progress (professional and mikrahot)
 * - Test scores and details for sport, mikrahot, and professional tests
 *
 * Steps:
 * 1. Fetch all users with role not in ["admin", "commander"]
 * 2. Fetch all tests (sport, mikrahot, professional) for these users
 * 3. Map tests by userId for efficient lookup
 * 4. Build the result array for the frontend, including:
 *    - Booklets progress (professional and mikrahot)
 *    - Arrays of scores for each test type
 *    - Full test objects for mikrahot and professional tests
 *
 * Returns:
 * [
 *   {
 *     id: string,
 *     name: string,
 *     unit: string,
 *     booklets: [
 *       { id: number, name: string, watched: boolean, quizAnswered: boolean }
 *     ],
 *     mikraotBooklets: [
 *       { id: number, name: string, watched: boolean, quizAnswered: boolean }
 *     ],
 *     sportsScores: number[],
 *     mikraotScores: number[],
 *     professionalScores: number[],
 *     mikraotTests: object[],
 *     professionalTests: object[]
 *   },
 *   ...
 * ]
 */
router.get("/soldiers", authMiddleware, async (req, res) => {
  try {
    // Fetch all soldiers (excluding admins and commanders)
    const soldiers = await User.find({
      role: { $nin: ["admin", "commander"] },
    }).select("_id displayName unitId stats.bookletsProgress");

    const userIds = soldiers.map((s) => s._id);

    // Fetch all tests for these users
    const [sportTests, mikraTests, profTests] = await Promise.all([
      SportTest.find({ userId: { $in: userIds } }),
      MikrahotTest.find({ userId: { $in: userIds } }),
      ProfessionalTest.find({ userId: { $in: userIds } }),
    ]);

    // Helper: map array of tests by userId
    const byUser = (arr) =>
      arr.reduce((acc, item) => {
        const id = item.userId.toString();
        if (!acc[id]) acc[id] = [];
        acc[id].push(item);
        return acc;
      }, {});

    const sportByUser = byUser(sportTests);
    const mikraByUser = byUser(mikraTests);
    const profByUser = byUser(profTests);

    // Build result array for frontend
    const result = soldiers.map((s) => {
      const id = s._id.toString();

      const sports = sportByUser[id] || [];
      const mikras = mikraByUser[id] || [];
      const profs = profByUser[id] || [];

      const sportsScores = sports.map((t) => t.percent || t.score || 0);
      const mikraotScores = mikras.map((t) => t.percent || t.score || 0);
      const professionalScores = profs.map((t) => t.percent || t.score || 0);

      // Extract booklets progress from user stats
      const progress = s.stats?.bookletsProgress || {};
      const professionalBooklets = progress.professional || {};
      const mikrahotBooklets = progress.mikrahot || {};

      const booklets = Object.entries(professionalBooklets).map(([bid, b]) => ({
        id: Number(bid),
        name: b.name || "",
        watched: !!b.watched,
        quizAnswered: !!b.quizAnswered,
      }));

      const mikraotBookletsArr = Object.entries(mikrahotBooklets).map(([bid, b]) => ({
        id: Number(bid),
        name: b.name || "",
        watched: !!b.watched,
        quizAnswered: !!b.quizAnswered,
      }));

      return {
        id,
        name: s.displayName,
        unit: s.unitId,
        booklets,
        mikraotBooklets: mikraotBookletsArr,
        sportsScores,
        mikraotScores,
        professionalScores,
        mikraotTests: mikras,
        professionalTests: profs,
      };
    });

    res.json(result);
  } catch (err) {
    console.error("Error in /api/stats/soldiers", err);
    res.status(500).json({ error: "Failed to load soldier stats" });
  }
});

export default router;