// server/routes/stats.js
import express from "express";
import authMiddleware from "../Middleware/auth.js";

// ייבוא בסיס הנתונים המשותף
import { db } from "../config/db.js";

// ייבוא המודלים/קובצי המקור בפורמט מלא כדי למנוע בעיות של Named vs Default Export
import * as userModule from "../models/usershema.js";
import * as sportTestModule from "../models/SportTest.js";
import * as mikrahotTestModule from "../models/MikrahotTest.js";
import * as professionalTestModule from "../models/ProfessionalTest.js";

const router = express.Router();

// חילוץ בטוח ודינמי של הקונברטרים מתוך המודלים המיובאים (מונע שגיאות כפל הצהרות)
const finalUserConverter = userModule.userConverter || userModule.default?.userConverter || userModule.default;
const finalSportConverter = sportTestModule.sportTestConverter || sportTestModule.default?.sportTestConverter || sportTestModule.default;
const finalMikrahotConverter = mikrahotTestModule.mikrahotTestConverter || mikrahotTestModule.default?.mikrahotTestConverter || mikrahotTestModule.default;
const finalProfessionalConverter = professionalTestModule.professionalTestConverter || professionalTestModule.default?.professionalTestConverter || professionalTestModule.default;

// יצירת הרפרנסים לקולקשנז ב-Firestore עם הקונברטרים שחולצו
const usersCollection = db.collection("users").withConverter(finalUserConverter);
const sportTestsCollection = db.collection("sportTests").withConverter(finalSportConverter);
const mikrahotTestsCollection = db.collection("mikrahotTests").withConverter(finalMikrahotConverter);
const professionalTestsCollection = db.collection("professionalTests").withConverter(finalProfessionalConverter);

/**
 * Helper: Chunk array into chunks of a specific size
 * Firestore 'in' query supports up to 30 elements maximum.
 */
const chunkArray = (array, size) => {
  const chunks = [];
  for (let i = 0; i < array.length; i += size) {
    chunks.push(array.slice(i, i + size));
  }
  return chunks;
};

/**
 * Helper: Perform batch Firestore 'where in' queries safely across chunks
 */
const fetchInChunks = async (collectionRef, field, values) => {
  if (!values.length) return [];
  const chunks = chunkArray(values, 30);
  const promises = chunks.map(chunk => collectionRef.where(field, "in", chunk).get());
  const snapshots = await Promise.all(promises);
  return snapshots.flatMap(snapshot => snapshot.docs.map(doc => doc.data()));
};

/**
 * GET /api/stats/soldiers
 * -----------------------
 */
router.get("/soldiers", authMiddleware, async (req, res) => {
  try {
    if (req.user.role !== "admin" && req.user.role !== "commander") {
      return res.status(403).json({ error: "Unauthorized" });
    }
    // Fetch all soldiers (excluding admins and commanders) using Firestore 'not-in'
    const soldiersSnapshot = await usersCollection.where("role", "not-in", ["admin", "commander"]).get();
    let soldiers = soldiersSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    if (req.user.role === "commander") {
      const commanderSnapshot = await usersCollection.doc(String(req.user.userId)).get();
      if (!commanderSnapshot.exists || !commanderSnapshot.data().unitId) {
        return res.status(403).json({ error: "Commander unit not found" });
      }
      const commanderUnit = String(commanderSnapshot.data().unitId);
      soldiers = soldiers.filter((soldier) => String(soldier.unitId) === commanderUnit);
    }

    const userIds = soldiers.map((s) => s.id);

    // Fetch all tests for these users safely dealing with Firestore's 30-item 'in' limit
    const [sportTests, mikraTests, profTests] = await Promise.all([
      fetchInChunks(sportTestsCollection, "userId", userIds),
      fetchInChunks(mikrahotTestsCollection, "userId", userIds),
      fetchInChunks(professionalTestsCollection, "userId", userIds),
    ]);

    // Helper: map array of tests by userId strings
    const byUser = (arr) =>
      arr.reduce((acc, item) => {
        const id = item.userId ? item.userId.toString() : "";
        if (!id) return acc;
        if (!acc[id]) acc[id] = [];
        acc[id].push(item);
        return acc;
      }, {});

    const sportByUser = byUser(sportTests);
    const mikraByUser = byUser(mikraTests);
    const profByUser = byUser(profTests);

    // Build result array for frontend
    const result = soldiers.map((s) => {
      const id = s.id.toString();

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
