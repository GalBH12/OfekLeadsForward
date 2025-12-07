import mongoose from "mongoose";
import dotenv from "dotenv";
dotenv.config();
import Article from "./models/Article.js";
import router from "./routes/auth.js";

// Load MongoDB connection string from environment variables, or use default local URI
const MONGO_URI = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/map-app";

/**
 * Connects to MongoDB, finds all Article documents where the 'slot' field is a string "0" or "1",
 * converts the 'slot' field to a number, and saves the updated documents.
 * Finally, disconnects from MongoDB.
 */
async function fixSlots() {
  // Establish connection to MongoDB
  await mongoose.connect(MONGO_URI);
  
  // Find all articles where 'slot' is the string "0" or "1"
  const articlesWithStringSlots = await Article.find({ 
    slot: { $in: ["0", "1"] } 
  });
  
  // Iterate over each article and convert 'slot' to a number
  for (const article of articlesWithStringSlots) {
    const newSlot = Number(article.slot);
    article.slot = newSlot;
    await article.save();
  }
  
  // Disconnect from MongoDB
  await mongoose.disconnect();
}

// Run the fixSlots function and log any errors
fixSlots().catch(console.error);