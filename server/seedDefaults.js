import mongoose from "mongoose";
import dotenv from "dotenv";
dotenv.config();
import Article from "./models/Article.js";
import ImportantMessage from "./models/ImportantMessage.js";

const MONGO_URI = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/map-app";

// Define User schema inline if model doesn't exist
const UserSchema = new mongoose.Schema({
  email: String,
  username: String,
  passwordHash: String,
  displayName: String,
  unitId: mongoose.Schema.Types.Mixed,
  gender: String,
  role: String,
  motivationalMessage: String,
  avatar: Buffer,
  avatarContentType: String
}, { timestamps: true });

const User = mongoose.models.User || mongoose.model("User", UserSchema);

const baseArticles = [
  {
    title: "לאור ההתפתחויות - הרמטכל כינס הערכת מצב מיוחדת.",
    text: "",
    image: "https://i.imgur.com/2xZ6s5X.png",
    link: "https://www.idf.il/אתרי-יחידות/יומן-המלחמה/יומן-המלחמה-כל-העדכונים-והתיעודים/"
  },
  {
    title: "אותר תוואי תתק ובתוכו מחרטה לייצור אמלח. תיעוד מבפנים",
    text: "",
    image: "https://i.imgur.com/qAkIi4r.png",
    link: "https://www.idf.il/אתרי-יחידות/יומן-המלחמה/כל-הכתבות/הפצות/אותר-תוואי-תת-ק-ובתוכו-מחרטה-לייצור-אמל-ח-בעיר-עזה/"
  },
  {
    title: "3 מבצעים חטיבתיים, כ-35 אמצעי לחימה מוחרמים ו-60 עצורים",
    text: "",
    image: "https://i.imgur.com/NWxHz9O.png",
    link: "https://www.idf.il/אתרי-יחידות/פיקוד-המרכז/כל-הכתבות/2025/סיכום-פעילות-כוחות-צה-ל-במהלך-השבוע-בפיקוד-המרכז/"
  }
];

async function seed() {
  console.log("Using MONGO_URI =", MONGO_URI);
  await mongoose.connect(MONGO_URI);

  // שלב 1: מצא את כל היחידות הייחודיות מכל המשתמשים (חיילים, מפקדים, אדמינים)
  const allUsers = await User.find({ unitId: { $exists: true, $ne: null, $ne: "" } });
  const uniqueUnits = [...new Set(allUsers.map(u => u.unitId))];
  
  console.log(`\nFound ${uniqueUnits.length} unique units from all users:`, uniqueUnits);

  // שלב 2: הוסף slots כלליים (0, 1) ו-slots ליחידות (כולל _1)
  const slotsToSeed = [
    0,
    1,
    ...uniqueUnits,
    ...uniqueUnits.map(u => `${u}_1`)  // slot נוסף לכל יחידה
  ];
  
  console.log(`\nSeeding articles for ${slotsToSeed.length} slots...\n`);

  // שלב 3: זרע כתבות לכל slot
  let insertedCount = 0;
  let existsCount = 0;

  for (const slot of slotsToSeed) {
    console.log(`--- Slot: ${slot} ---`);
    for (let idx = 0; idx < baseArticles.length; idx++) {
      const base = baseArticles[idx];
      const articleGroupId = `article_${idx}`;  // 👈 מזהה ייחודי לכל כתבה
      
      const exists = await Article.findOne({ articleGroupId, slot });
      if (!exists) {
        await Article.create({ ...base, slot, articleGroupId });
        console.log("  ✓ Inserted:", base.title);
        insertedCount++;
      } else {
        console.log("  - Exists:", base.title);
        existsCount++;
      }
    }
  }

  console.log(`\n📊 Summary: ${insertedCount} inserted, ${existsCount} already existed`);

  // שלב 4: הודעה חשובה
  const currentMsg = await ImportantMessage.findOne().sort({ createdAt: -1 });
  if (!currentMsg) {
    await ImportantMessage.create({ message: "ברוכים הבאים — עדכון חשוב יופיע כאן." });
    console.log("\n✓ Inserted default important message");
  } else {
    console.log("\n- Important message exists, skipping.");
  }

  await mongoose.disconnect();
  console.log("\n✅ Seeding complete!");
}

seed().catch(err => {
  console.error("❌ Seed error:", err);
  process.exit(1);
});