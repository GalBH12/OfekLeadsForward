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

// 👇 פונקציה למצוא את הכתבות המעודכנות ביותר - עם הבחנה בין סט 1 וסט 2
async function getArticlesForSlot(slot, userRole = 'soldier') {
  console.log(`     🔍 Checking articles for slot ${slot} (user role: ${userRole})...`);
  
  const unitId = String(slot).replace('_1', '');
  const isSet2 = String(slot).endsWith('_1');
  
  // 👇 בדוק רק את ה-slots הרלוונטיים לסט הזה
  let slotsToCheck;
  
  if (userRole === 'commander') {
    // 👈 מפקד: בדוק רק את האדמין (לא את המפקד של היחידה)
    if (isSet2) {
      slotsToCheck = [1]; // רק אדמין כללי סט 2
      console.log(`     📋 Commander Set 2: Checking only admin slot: ${slotsToCheck.join(', ')}`);
    } else {
      slotsToCheck = [0]; // רק אדמין כללי סט 1
      console.log(`     📋 Commander Set 1: Checking only admin slot: ${slotsToCheck.join(', ')}`);
    }
  } else {
    // 👈 חייל: בדוק גם אדמין וגם מפקד
    if (isSet2) {
      slotsToCheck = [1, `${unitId}_1`];
      console.log(`     📋 Soldier Set 2: Checking slots: ${slotsToCheck.join(', ')}`);
    } else {
      slotsToCheck = [0, unitId];
      console.log(`     📋 Soldier Set 1: Checking slots: ${slotsToCheck.join(', ')}`);
    }
  }
  
  let mostRecentArticles = null;
  let mostRecentDate = null;
  let mostRecentSlot = null;

  // 👇 עבור על כל slot ומצא את המעודכן ביותר
  for (const checkSlot of slotsToCheck) {
    const articles = await Article.find({ slot: checkSlot })
      .sort({ articleGroupId: 1 })
      .limit(3)
      .lean();

    if (articles.length > 0) {
      const latestUpdate = articles.reduce((latest, article) => {
        return article.updatedAt > latest ? article.updatedAt : latest;
      }, articles[0].updatedAt);
      
      console.log(`     📅 Slot ${checkSlot}: ${articles.length} articles, latest update: ${latestUpdate?.toISOString().split('T')[0]}`);

      if (!mostRecentDate || latestUpdate > mostRecentDate) {
        mostRecentDate = latestUpdate;
        mostRecentArticles = articles;
        mostRecentSlot = checkSlot;
      }
    } else {
      console.log(`     ⚠️  Slot ${checkSlot}: No articles found`);
    }
  }

  if (!mostRecentArticles || mostRecentArticles.length === 0) {
    console.log(`     ℹ️  No articles found in any slot - using default articles`);
    return baseArticles;
  }

  console.log(`     ✅ Using ${mostRecentArticles.length} articles from slot ${mostRecentSlot} (updated: ${mostRecentDate?.toISOString().split('T')[0]})`);
  
  return mostRecentArticles.map(article => ({
    title: article.title,
    text: article.text || "",
    image: article.image || "",
    link: article.link || "",
    articleGroupId: article.articleGroupId
  }));
}

// 👇 פונקציה חדשה - מעדכנת slots קיימים
async function updateExistingSlots() {
  console.log("\n🔄 Checking if existing slots need updates...");

  const allUsers = await User.find({ unitId: { $exists: true, $ne: null, $ne: "" } });
  const uniqueUnits = [...new Set(allUsers.map(u => u.unitId))];
  
  const unitSlots = [];
  for (const unitId of uniqueUnits) {
    unitSlots.push(unitId, `${unitId}_1`);
  }

  let updatedCount = 0;

  for (const slot of unitSlots) {
    const existingArticles = await Article.find({ slot }).lean();
    
    if (existingArticles.length === 0) {
      continue;
    }

    // 👇 מצא את המשתמש כדי לדעת את ה-role שלו
    const unitId = String(slot).replace('_1', '');
    const user = await User.findOne({ unitId });
    const userRole = user?.role || 'soldier';

    const bestArticles = await getArticlesForSlot(slot, userRole);
    
    const needsUpdate = existingArticles.some((existing, idx) => {
      const best = bestArticles[idx];
      return !best || existing.title !== best.title;
    });

    if (needsUpdate) {
      console.log(`   🔄 Updating slot ${slot}...`);
      
      await Article.deleteMany({ slot });
      
      for (let idx = 0; idx < bestArticles.length; idx++) {
        const base = bestArticles[idx];
        const articleGroupId = base.articleGroupId || `article_${idx}`;
        
        await Article.create({ 
          title: base.title,
          text: base.text,
          image: base.image,
          link: base.link,
          slot, 
          articleGroupId 
        });
      }
      
      console.log(`   ✅ Updated slot ${slot} with latest articles`);
      updatedCount++;
    }
  }

  if (updatedCount === 0) {
    console.log("   ✓ All slots are up to date\n");
  } else {
    console.log(`   📊 Updated ${updatedCount} slots\n`);
  }
}

export async function seedForNewUser(newUser = null) {
  console.log("\n🌱 Running seed check for new user registration...");

  const existingArticlesCount = await Article.countDocuments();
  
  if (existingArticlesCount > 0) {
    console.log(`   ⚠️  Found ${existingArticlesCount} existing articles - checking for new units only`);
  } else {
    console.log("   ✓ No existing articles found. Will seed new articles.");
  }

  const allUsers = await User.find({ unitId: { $exists: true, $ne: null, $ne: "" } });
  const uniqueUnits = [...new Set(allUsers.map(u => u.unitId))];
  
  console.log(`   Found ${uniqueUnits.length} unique units:`, uniqueUnits);

  const existingSlots = await Article.distinct('slot');
  console.log(`   Existing slots:`, existingSlots);

  const allPotentialSlots = [
    0,
    1,
    ...uniqueUnits,
    ...uniqueUnits.map(u => `${u}_1`)
  ];

  const newSlots = allPotentialSlots.filter(slot => !existingSlots.includes(slot));
  
  if (newSlots.length === 0) {
    console.log("   ✓ All slots already exist. Nothing to seed.\n");
    await updateExistingSlots();
    return;
  }

  console.log(`   📝 Found ${newSlots.length} new slots to seed:`, newSlots);

  let insertedCount = 0;

  for (const slot of newSlots) {
    console.log(`\n   --- New Slot: ${slot} ---`);
    
    let articlesToUse = baseArticles;
    
    if (slot !== 0 && slot !== 1) {
      // 👇 מצא את ה-role של המשתמש החדש
      const unitId = String(slot).replace('_1', '');
      const user = newUser || await User.findOne({ unitId });
      const userRole = user?.role || 'soldier';
      
      console.log(`     👤 User role: ${userRole}`);
      
      // 👇 קריאה לפונקציה עם ה-role
      articlesToUse = await getArticlesForSlot(slot, userRole);
    } else {
      console.log(`     ℹ️  Using default articles for general slot ${slot}`);
    }
    
    for (let idx = 0; idx < articlesToUse.length; idx++) {
      const base = articlesToUse[idx];
      const articleGroupId = base.articleGroupId || `article_${idx}`;
      
      await Article.create({ 
        title: base.title,
        text: base.text,
        image: base.image,
        link: base.link,
        slot, 
        articleGroupId 
      });
      console.log(`     ✓ Inserted [${articleGroupId}]:`, base.title);
      insertedCount++;
    }
  }

  console.log(`\n   📊 Summary: ${insertedCount} new articles inserted\n`);
  
  await updateExistingSlots();

  const currentMsg = await ImportantMessage.findOne().sort({ createdAt: -1 });
  if (!currentMsg) {
    await ImportantMessage.create({ message: "ברוכים הבאים — עדכון חשוב יופיע כאן." });
    console.log("   ✓ Inserted default important message\n");
  }
}

async function seed() {
  console.log("Using MONGO_URI =", MONGO_URI);
  await mongoose.connect(MONGO_URI);
  
  await seedForNewUser();
  
  await mongoose.disconnect();
  console.log("✅ Seeding complete!");
}

if (import.meta.url === `file://${process.argv[1].replace(/\\/g, '/')}`) {
  seed().catch(err => {
    console.error("❌ Seed error:", err);
    process.exit(1);
  });
}