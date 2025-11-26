// fixSlots.js – גרסה מותאמת ל-Firebase Functions v2 בלבד
// ---------------------------------------------------------
// ❗ אין dotenv
// ❗ אין process.env
// ❗ לא רץ לוקאלית
// ❗ לא מבצע connect לעצמו בלי לקבל URI מבחוץ
// ✔ עובד רק מתוך Firebase ומקבל mongoUri מהפונקציה הראשית

import mongoose from "mongoose";
import Article from "./models/Article.js";

// ---------------------------------------------------------
// פונקציה שמבצעת תיקון slot רק כאשר Firebase קורא לה
// ---------------------------------------------------------
export async function fixSlots(mongoUri) {
  console.log("🔧 Running fixSlots with MONGO_URI from Firebase Secret");

  await mongoose.connect(mongoUri);

  // מוצא כתבות שיש להן slot כתוב כמחרוזת "0" או "1"
  const articlesWithStringSlots = await Article.find({
    slot: { $in: ["0", "1"] }
  });

  console.log(`📦 Found ${articlesWithStringSlots.length} articles with string slots`);

  for (const article of articlesWithStringSlots) {
    const newSlot = Number(article.slot);
    article.slot = newSlot;
    await article.save();
    console.log(`✔ Updated article ${article._id} slot -> ${newSlot}`);
  }

  await mongoose.disconnect();

  console.log("✅ fixSlots completed");
}
