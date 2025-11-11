import mongoose from "mongoose";
import dotenv from "dotenv";
dotenv.config();
import Article from "./models/Article.js";

const MONGO_URI = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/map-app";

async function fixSlots() {
  await mongoose.connect(MONGO_URI);
  
  // תקן slots שהם strings "0" או "1" למספרים
  const articlesWithStringSlots = await Article.find({ 
    slot: { $in: ["0", "1"] } 
  });
  
  console.log(`Found ${articlesWithStringSlots.length} articles with string slots`);
  
  for (const article of articlesWithStringSlots) {
    const newSlot = Number(article.slot);
    article.slot = newSlot;
    await article.save();
    console.log(`✓ Fixed article ${article._id}: "${article.slot}" → ${newSlot}`);
  }
  
  await mongoose.disconnect();
  console.log("✅ Done!");
}

fixSlots().catch(console.error);