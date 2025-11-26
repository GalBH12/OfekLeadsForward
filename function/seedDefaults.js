// seed.js – גרסה מותאמת ל-Firebase Functions v2 בלבד
// -----------------------------------------------
import mongoose from "mongoose";
import Article from "./models/Article.js";
import ImportantMessage from "./models/ImportantMessage.js";

// -----------------------------------------------
//  USER MODEL (בנוי מחדש כי אין גישה ל-authModels כאן)
// -----------------------------------------------

const UserSchema = new mongoose.Schema(
  {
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
  },
  { timestamps: true }
);

const User = mongoose.models.User || mongoose.model("User", UserSchema);

// -----------------------------------------------
//  בסיס כתבות
// -----------------------------------------------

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
    link: "https://www.idf.il/אתרי-יחידות/יומן-המלחה/כל-הכתבות/הפצות/אותר-תוואי..."
  },
  {
    title: "3 מבצעים חטיבתיים, כ-35 אמצעי לחימה מוחרמים ו-60 עצורים",
    text: "",
    image: "https://i.imgur.com/NWxHz9O.png",
    link: "https://www.idf.il/אתרי-יחידות/פיקוד-המרכז/..."
  }
];

// -----------------------------------------------
// פונקציות עזר – נשארות עם אותה לוגיקה
// -----------------------------------------------

async function getArticlesForSlot(slot, userRole = "soldier") {
  const unitId = String(slot).replace("_1", "");
  const isSet2 = String(slot).endsWith("_1");

  let slotsToCheck;

  if (userRole === "commander") {
    slotsToCheck = isSet2 ? [1] : [0];
  } else {
    slotsToCheck = isSet2 ? [1, `${unitId}_1`] : [0, unitId];
  }

  let mostRecentArticles = null;
  let mostRecentDate = null;

  for (const checkSlot of slotsToCheck) {
    const articles = await Article.find({ slot: checkSlot })
      .sort({ articleGroupId: 1 })
      .limit(3)
      .lean();

    if (articles.length > 0) {
      const latestUpdate = articles.reduce(
        (latest, article) => (article.updatedAt > latest ? article.updatedAt : latest),
        articles[0].updatedAt
      );

      if (!mostRecentDate || latestUpdate > mostRecentDate) {
        mostRecentDate = latestUpdate;
        mostRecentArticles = articles;
      }
    }
  }

  if (!mostRecentArticles) return baseArticles;

  return mostRecentArticles.map(a => ({
    title: a.title,
    text: a.text || "",
    image: a.image || "",
    link: a.link || "",
    articleGroupId: a.articleGroupId
  }));
}

// 🔥 פונקציה קטנה ליצירת map של מחלקה → role
function buildUnitRoleMap(allUsers) {
  const unitRoleMap = new Map();
  for (const user of allUsers) {
    if (!user.unitId) continue;
    const unitIdStr = String(user.unitId);
    // פעם ראשונה שרואים את המחלקה – שומרים role
    if (!unitRoleMap.has(unitIdStr) && user.role) {
      unitRoleMap.set(unitIdStr, user.role);
    }
  }
  return unitRoleMap;
}

// -----------------------------------------------
// updateExistingSlots – בלי User.findOne בכל איטרציה
// -----------------------------------------------

async function updateExistingSlots(allUsers) {
  const uniqueUnits = [...new Set(allUsers.map(u => u.unitId))];
  const unitRoleMap = buildUnitRoleMap(allUsers);

  const unitSlots = [];
  for (const unitId of uniqueUnits) {
    if (!unitId) continue;
    const unitIdStr = String(unitId);
    unitSlots.push(unitIdStr, `${unitIdStr}_1`);
  }

  for (const slot of unitSlots) {
    const existingArticles = await Article.find({ slot }).lean();
    if (existingArticles.length === 0) continue;

    const unitId = String(slot).replace("_1", "");
    const userRole = unitRoleMap.get(unitId) || "soldier";

    const bestArticles = await getArticlesForSlot(slot, userRole);

    const needsUpdate = existingArticles.some((existing, idx) => {
      const best = bestArticles[idx];
      return !best || existing.title !== best.title;
    });

    if (needsUpdate) {
      await Article.deleteMany({ slot });

      for (let i = 0; i < bestArticles.length; i++) {
        const base = bestArticles[i];
        await Article.create({
          title: base.title,
          text: base.text,
          image: base.image,
          link: base.link,
          slot,
          articleGroupId: base.articleGroupId || `article_${i}`
        });
      }
    }
  }
}

// -----------------------------------------------
// seedForNewUser – חיפוש יעיל יותר
// -----------------------------------------------

export async function seedForNewUser() {
  // כל המשתמשים עם unitId – רק פעם אחת
  const allUsers = await User.find({
    unitId: { $exists: true, $ne: null, $ne: "" }
  }).lean();

  const uniqueUnits = [...new Set(allUsers.map(u => u.unitId))];
  const unitRoleMap = buildUnitRoleMap(allUsers);

  // כל הסלוטים הקיימים
  const existingSlotsRaw = await Article.distinct("slot");
  const existingSlots = existingSlotsRaw.map(s => String(s));

  const allPotentialSlots = [
    0,
    1,
    ...uniqueUnits,
    ...uniqueUnits.map(u => `${u}_1`)
  ];

  const newSlots = allPotentialSlots.filter(slot => {
    const s = String(slot);
    return !existingSlots.includes(s);
  });

  for (const slot of newSlots) {
    const slotStr = String(slot);

    let articles = baseArticles;

    if (slotStr !== "0" && slotStr !== "1") {
      const unitId = slotStr.replace("_1", "");
      const role = unitRoleMap.get(unitId) || "soldier";
      articles = await getArticlesForSlot(slotStr, role);
    }

    for (let i = 0; i < articles.length; i++) {
      const base = articles[i];
      await Article.create({
        title: base.title,
        text: base.text,
        image: base.image,
        link: base.link,
        slot: slotStr,
        articleGroupId: base.articleGroupId || `article_${i}`
      });
    }
  }

  await updateExistingSlots(allUsers);

  const currentMsg = await ImportantMessage.findOne().sort({ createdAt: -1 });
  if (!currentMsg) {
    await ImportantMessage.create({
      message: "ברוכים הבאים — עדכון חשוב יופיע כאן."
    });
  }
}

// -----------------------------------------------
// runSeed – כמו שהיה, רק משתמש ב-seedForNewUser המשודרג
// -----------------------------------------------

export async function runSeed(mongoUri) {
  console.log("📌 Running SEED with:", mongoUri);
  await mongoose.connect(mongoUri);
  await seedForNewUser();
  await mongoose.disconnect();
}