// server/fixSlots.js
import dotenv from "dotenv";
dotenv.config();

// ייבוא רכיבי ה-Firestore שלכם
import { db, connectDB } from "./config/db.js";
import articleModule from "./models/Article.js";

// חילוץ הקונברטר בצורה בטוחה
const articleConverter = articleModule.articleConverter || articleModule;
const articlesCollection = db.collection("articles").withConverter(articleConverter);

/**
 * מזהה את כל הכתבות שבהן שדה ה-slot הוא מחרוזת "0" או "1"
 * וממיר אותן למספרים 0 או 1 באמצעות Batch.
 */
async function fixSlots() {
  // התחברות ל-Firestore
  await connectDB();
  
  console.log("🔍 [Migration] Fetching articles with string slots '0' or '1'...");

  // שליפת מסמכים שבהם ה-slot הוא "0" או "1" (כסטרינג)
  const snapshot = await articlesCollection.where("slot", "in", ["0", "1"]).get();

  if (snapshot.empty) {
    console.log("✅ [Migration] No articles found with string slots '0' or '1'.");
    return;
  }

  console.log(`📦 [Migration] Found ${snapshot.size} articles to update. Processing batch...`);

  const batch = db.batch();

  snapshot.docs.forEach((doc) => {
    const articleData = doc.data();
    const newSlot = Number(articleData.slot); // המרה למספר 0 או 1

    batch.update(doc.ref, {
      slot: newSlot,
      updatedAt: new Date()
    });
  });

  await batch.commit();
  console.log("🎉 [Migration] Successfully converted all matching slots to numbers!");
}

// הרצה וטיפול בשגיאות
fixSlots().catch((err) => {
  console.error("❌ [Migration] Critical error during script execution:", err);
  process.exit(1);
});