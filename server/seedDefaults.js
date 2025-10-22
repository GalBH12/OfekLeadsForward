import mongoose from "mongoose";
import dotenv from "dotenv";
dotenv.config();
import Article from "./models/Article.js";
import ImportantMessage from "./models/ImportantMessage.js";

const MONGO_URI = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/map-app";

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

const slotsToSeed = [0, 1]; // add any other slot ids you want seeded

async function seed() {
  console.log("Using MONGO_URI =", MONGO_URI);
  await mongoose.connect(MONGO_URI);

  for (const slot of slotsToSeed) {
    for (const base of baseArticles) {
      const exists = await Article.findOne({ title: base.title, slot });
      if (!exists) {
        await Article.create({ ...base, slot });
        console.log("Inserted default article:", base.title, "slot", slot);
      } else {
        console.log("Already exists:", base.title, "slot", slot);
      }
    }
  }

  const currentMsg = await ImportantMessage.findOne().sort({ createdAt: -1 });
  if (!currentMsg) {
    await ImportantMessage.create({ message: "ברוכים הבאים — עדכון חשוב יופיע כאן." });
    console.log("Inserted default important message");
  } else {
    console.log("Important message exists, skipping.");
  }

  await mongoose.disconnect();
  console.log("Seeding complete");
}

seed().catch(err => {
  console.error("Seed error:", err);
  process.exit(1);
});