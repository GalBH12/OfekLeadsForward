// server/seedDefaults.js
import dotenv from "dotenv";
dotenv.config();

// ייבוא רכיבי ה-Firestore שלכם
import { db, connectDB } from "./config/db.js";

// ייבוא המודלים/קונברטרים
import articleModule from "./models/Article.js";
import userModule from "./models/usershema.js";
import importantMessageModule from "./models/ImportantMessage.js";

// חילוץ בטוח של הקונברטרים (תואם למבנה ה-Firestore החדש)
const articleConverter = articleModule.articleConverter || articleModule;
const userConverter = userModule.userConverter || userModule;
const importantMessageConverter = importantMessageModule.importantMessageConverter || importantMessageModule;

// יצירת רפרנסים לאוספים ב-Firestore עם הקונברטרים
const articlesCollection = db.collection("articles").withConverter(articleConverter);
const usersCollection = db.collection("users").withConverter(userConverter);
const importantMessagesCollection = db.collection("importantMessages").withConverter(importantMessageConverter);

/**
 * כתבות ברירת מחדל
 */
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

/**
 * שליפת הכתבות הכי עדכניות עבור סלוט ותפקיד משתמש
 */
async function getArticlesForSlot(slot, userRole = 'soldier') {
  console.log(`     🔍 Checking articles for slot ${slot} (user role: ${userRole})...`);
  
  const unitId = String(slot).replace('_1', '');
  const isSet2 = String(slot).endsWith('_1');
  
  let slotsToCheck;
  
  if (userRole === 'commander') {
    slotsToCheck = isSet2 ? [1] : [0];
    console.log(`     📋 Commander Set ${isSet2 ? 2 : 1}: Checking only admin slot: ${slotsToCheck.join(', ')}`);
  } else {
    slotsToCheck = isSet2 ? [1, `${unitId}_1`] : [0, unitId];
    console.log(`     📋 Soldier Set ${isSet2 ? 2 : 1}: Checking slots: ${slotsToCheck.join(', ')}`);
  }
  
  let mostRecentArticles = null;
  let mostRecentDate = null;
  let mostRecentSlot = null;

  for (const checkSlot of slotsToCheck) {
    const snapshot = await articlesCollection.where("slot", "==", checkSlot).get();

    const articles = snapshot.docs
      .map(doc => doc.data())
      .sort((a, b) => {
        const idA = String(a.articleGroupId || '');
        const idB = String(b.articleGroupId || '');
        return idA.localeCompare(idB);
      })
      .slice(0, 3);

    if (articles.length > 0) {
      const latestUpdate = articles.reduce((latest, article) => {
        const artDate = article.updatedAt || article.createdAt;
        return artDate > latest ? artDate : latest;
      }, articles[0].updatedAt || articles[0].createdAt);
      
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

/**
 * עדכון סלוטים קיימים במידה וזוהה שינוי בכותרות
 */
async function updateExistingSlots() {
  console.log("\n🔄 Checking if existing slots need updates...");

  const allUsersSnapshot = await usersCollection.get();
  const allUsers = allUsersSnapshot.docs.map(doc => doc.data());
  const uniqueUnits = [...new Set(allUsers.map(u => u.unitId).filter(uid => uid))];
  
  const unitSlots = [];
  for (const unitId of uniqueUnits) {
    unitSlots.push(unitId, `${unitId}_1`);
  }

  let updatedCount = 0;

  for (const slot of unitSlots) {
    const existingArticlesSnapshot = await articlesCollection.where("slot", "==", slot).get();
    const existingArticles = existingArticlesSnapshot.docs.map(doc => doc.data());
    
    if (existingArticles.length === 0) {
      continue;
    }

    const unitId = String(slot).replace('_1', '');
    const userSnapshot = await usersCollection.where("unitId", "==", unitId).limit(1).get();
    const user = !userSnapshot.empty ? userSnapshot.docs[0].data() : null;
    const userRole = user?.role || 'soldier';

    const bestArticles = await getArticlesForSlot(slot, userRole);
    
    const needsUpdate = existingArticles.some((existing, idx) => {
      const best = bestArticles[idx];
      return !best || existing.title !== best.title;
    });

    if (needsUpdate) {
      console.log(`    🔄 Updating slot ${slot}...`);
      
      const deleteBatch = db.batch();
      existingArticlesSnapshot.docs.forEach(doc => deleteBatch.delete(doc.ref));
      await deleteBatch.commit();
      
      const createBatch = db.batch();
      for (let idx = 0; idx < bestArticles.length; idx++) {
        const base = bestArticles[idx];
        const articleGroupId = base.articleGroupId || `article_${idx}`;
        const newDocRef = articlesCollection.doc();
        
        createBatch.set(newDocRef, { 
          title: base.title,
          text: base.text,
          image: base.image,
          link: base.link,
          slot, 
          articleGroupId,
          createdAt: new Date(),
          updatedAt: new Date()
        });
      }
      await createBatch.commit();
      
      console.log(`    ✅ Updated slot ${slot} with latest articles`);
      updatedCount++;
    }
  }

  if (updatedCount === 0) {
    console.log("   ✓ All slots are up to date\n");
  } else {
    console.log(`   📊 Updated ${updatedCount} slots\n`);
  }
}

/**
 * יצירת סיד ראשוני בעת הרשמה של משתמש חדש
 */
export async function seedForNewUser(newUser = null) {
  console.log("\n🌱 Running seed check for new user registration...");

  const allArticlesSnapshot = await articlesCollection.get();
  const existingArticlesCount = allArticlesSnapshot.size;
  
  if (existingArticlesCount > 0) {
    console.log(`   ⚠️  Found ${existingArticlesCount} existing articles - checking for new units only`);
  } else {
    console.log("   ✓ No existing articles found. Will seed new articles.");
  }

  const allUsersSnapshot = await usersCollection.get();
  const allUsers = allUsersSnapshot.docs.map(doc => doc.data());
  const uniqueUnits = [...new Set(allUsers.map(u => u.unitId).filter(uid => uid))];
  
  console.log(`   Found ${uniqueUnits.length} unique units:`, uniqueUnits);

  const existingSlots = [...new Set(allArticlesSnapshot.docs.map(doc => doc.data().slot))];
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
      const unitId = String(slot).replace('_1', '');
      let user = newUser;
      
      if (!user) {
        const userSnapshot = await usersCollection.where("unitId", "==", unitId).limit(1).get();
        user = !userSnapshot.empty ? userSnapshot.docs[0].data() : null;
      }
      
      const userRole = user?.role || 'soldier';
      console.log(`     👤 User role: ${userRole}`);
      
      articlesToUse = await getArticlesForSlot(slot, userRole);
    } else {
      console.log(`     ℹ️  Using default articles for general slot ${slot}`);
    }
    
    const insertBatch = db.batch();
    for (let idx = 0; idx < articlesToUse.length; idx++) {
      const base = articlesToUse[idx];
      const articleGroupId = base.articleGroupId || `article_${idx}`;
      const newDocRef = articlesCollection.doc();
      
      insertBatch.set(newDocRef, { 
        title: base.title,
        text: base.text,
        image: base.image,
        link: base.link,
        slot, 
        articleGroupId,
        createdAt: new Date(),
        updatedAt: new Date()
      });
      console.log(`     ✓ Queued doc [${articleGroupId}]:`, base.title);
      insertedCount++;
    }
    await insertBatch.commit();
  }

  console.log(`\n   📊 Summary: ${insertedCount} new articles inserted\n`);
  
  await updateExistingSlots();

  // לוודא קיום של הודעה חשובה דיפולטיבית
  const msgSnapshot = await importantMessagesCollection.orderBy("createdAt", "desc").limit(1).get();
  if (msgSnapshot.empty) {
    await importantMessagesCollection.add({ 
      message: "ברוכים הבאים — עדכון חשוב יופיע כאן.",
      createdAt: new Date()
    });
    console.log("   ✓ Inserted default important message\n");
  }
}

/**
 * פונקציית ה-Seed הראשית
 */
async function seed() {
  console.log("Initializing Cloud Firestore connection for Seeding...");
  await connectDB();
  
  await seedForNewUser();
  console.log("✅ Seeding complete!");
}

// נקודת כניסה להרצה ישירה מהטרמינל
const executedFile = process.argv[1]?.replace(/\\/g, "/");
if (executedFile && import.meta.url === `file://${executedFile}`) {
  seed().catch(err => {
    console.error("❌ Seed error:", err);
    process.exit(1);
  });
}
