// server/routes/stats.js
import express from "express";
import authMiddleware from "../Middleware/auth.js";
import User from "../models/usershema.js";
import SportTest from "../models/SportTest.js";
import MikrahotTest from "../models/MikrahotTest.js";
import ProfessionalTest from "../models/ProfessionalTest.js";

const router = express.Router();

router.get("/soldiers", authMiddleware, async (req, res) => {
  try {
    // 1. שולפים את כל החיילים (בלי אדמין/מפקד)
    const soldiers = await User.find({
      role: { $nin: ["admin", "commander"] },
    }).select("_id displayName unitId stats.bookletsProgress");

    const userIds = soldiers.map((s) => s._id);

    // 2. שולפים את כל המבחנים בבת אחת
    const [sportTests, mikraTests, profTests] = await Promise.all([
      SportTest.find({ userId: { $in: userIds } }),
      MikrahotTest.find({ userId: { $in: userIds } }),
      ProfessionalTest.find({ userId: { $in: userIds } }),
    ]);

    // 3. עושים מיפוי לפי userId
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

    // 4. בונים את האובייקט שאתה מצפה לו בפרונט
    const result = soldiers.map((s) => {
      const id = s._id.toString();

      const sports = sportByUser[id] || [];
      const mikras = mikraByUser[id] || [];
      const profs = profByUser[id] || [];

      const sportsScores = sports.map((t) => t.percent || t.score || 0);
      const mikraotScores = mikras.map((t) => t.percent || t.score || 0);
      const professionalScores = profs.map((t) => t.percent || t.score || 0);

      // שליפת bookletsProgress מהמשתמש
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