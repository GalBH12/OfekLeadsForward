// server/routes/articles.js

import express from "express";
// Import the shared Firestore instance we configured
import { db } from "../config/db.js"; 

// Import your Firestore models/converters safely
import articleModule from "../models/Article.js";
import * as userModule from "../models/usershema.js"; // מייבא את כל ה-exports של המשתמשים
import authMiddleware from "../Middleware/auth.js";

const router = express.Router();

// חילוץ בטוח של הקונברטרים
const articleConverter = articleModule.articleConverter || articleModule;
const userConverter = userModule.userConverter || userModule.default?.userConverter || userModule.default;

// Helper references with converters applied
const articlesCollection = db.collection("articles").withConverter(articleConverter);
const usersCollection = db.collection("users").withConverter(userConverter);

// Same-origin proxy restricted to the article image host.
router.get("/image", async (req, res) => {
  try {
    const imageUrl = new URL(String(req.query.url || ""));
    if (imageUrl.protocol !== "https:" || imageUrl.hostname !== "i.imgur.com") {
      return res.status(400).json({ error: "Unsupported image host" });
    }
    const response = await fetch(imageUrl, { redirect: "error" });
    const contentType = response.headers.get("content-type") || "";
    const allowedType = ["image/jpeg", "image/png", "image/webp", "image/gif"]
      .some((type) => contentType.startsWith(type));
    if (!response.ok || !allowedType) return res.status(502).json({ error: "Image source unavailable" });
    const bytes = Buffer.from(await response.arrayBuffer());
    if (!bytes.length || bytes.length > 3 * 1024 * 1024) return res.status(413).json({ error: "Image is too large" });
    res.setHeader("Content-Type", contentType);
    res.setHeader("Cache-Control", "public, max-age=3600, stale-while-revalidate=86400");
    return res.send(bytes);
  } catch {
    return res.status(400).json({ error: "Invalid image URL" });
  }
});

// ===============================
// POST /api/articles
// ===============================
router.post("/", authMiddleware, async (req, res) => {
  try {
    const user = req.user; // Assumes middleware sets user (with userId and role)
    const { title, text, image, link, slot = 0 } = req.body;

    if (!title || !image || !link) {
      return res.status(400).json({ error: "Missing required fields" });
    }

    // Find the next global articleGroupId
    const allArticlesSnapshot = await articlesCollection.orderBy("createdAt", "asc").get();
    const allArticles = allArticlesSnapshot.docs.map(doc => doc.data());
    
    const existingGroupIds = allArticles
      .map((a) => a.articleGroupId)
      .filter((id) => id && id.startsWith("article_"))
      .map((id) => parseInt(id.replace("article_", ""), 10))
      .filter((num) => !isNaN(num));

    const nextIndex = existingGroupIds.length > 0 ? Math.max(...existingGroupIds) + 1 : 0;
    const articleGroupId = `article_${nextIndex}`;

    const slotStr = String(slot);
    const isGlobalSlot = slotStr === "0" || slotStr === "1";

    if (user.role === "admin") {
      const normalizedSlot = isGlobalSlot ? Number(slotStr) : slot;

      const newArticleData = {
        title,
        text,
        image,
        link,
        slot: normalizedSlot,
        articleGroupId,
      };
      
      const docRef = await articlesCollection.add(newArticleData);
      const createdArticle = { id: docRef.id, ...newArticleData, createdAt: new Date(), updatedAt: new Date() };

      if (isGlobalSlot) {
        const allUsersSnapshot = await usersCollection.get();
        const allUsers = allUsersSnapshot.docs.map(doc => doc.data());
        
        const uniqueUnits = [...new Set(allUsers.map((u) => u.unitId).filter(id => id !== undefined && id !== null && id !== ""))];

        for (const unitId of uniqueUnits) {
          const unitSlot = slotStr === "0" ? unitId : `${unitId}_1`;

          const existsSnapshot = await articlesCollection
            .where("articleGroupId", "==", articleGroupId)
            .where("slot", "==", unitSlot)
            .limit(1)
            .get();

          if (existsSnapshot.empty) {
            await articlesCollection.add({
              title,
              text,
              image,
              link,
              slot: unitSlot,
              articleGroupId,
            });
          }
        }
      }

      return res.status(201).json({ success: true, article: createdArticle });
    }

    if (user.role === "commander") {
      const commanderSnapshot = await usersCollection.doc(user.userId).get();
      const commander = commanderSnapshot.data();
      
      if (!commanderSnapshot.exists || !commander || !commander.unitId) {
        return res.status(403).json({ error: "No permission - unitId not found" });
      }

      const commanderUnit = String(commander.unitId);

      if (slotStr !== commanderUnit && !slotStr.startsWith(commanderUnit + "_")) {
        return res.status(403).json({ error: "No permission to add article to this unit" });
      }

      const newArticleData = {
        title,
        text,
        image,
        link,
        slot, 
        articleGroupId,
      };

      const docRef = await articlesCollection.add(newArticleData);
      const createdArticle = { id: docRef.id, ...newArticleData, createdAt: new Date(), updatedAt: new Date() };
      
      return res.status(201).json({ success: true, article: createdArticle });
    }

    return res.status(403).json({ error: "No permission" });
  } catch (err) {
    console.error("Failed to upload article:", err);
    res.status(500).json({ error: "Failed to upload article" });
  }
});

// ===============================
// GET /api/articles
// ===============================
router.get("/", async (req, res) => {
  try {
    const { slot } = req.query;
    let articles = [];

    if (slot !== undefined) {
      const slotStr = String(slot);      
      const slotNum = Number(slotStr);   

      const articlesMap = new Map();

      const snapshotStr = await articlesCollection.where("slot", "==", slotStr).get();
      snapshotStr.docs.forEach(doc => articlesMap.set(doc.id, doc.data()));

      if (!Number.isNaN(slotNum)) {
        const snapshotNum = await articlesCollection.where("slot", "==", slotNum).get();
        snapshotNum.docs.forEach(doc => articlesMap.set(doc.id, doc.data()));
      }
      
      articles = Array.from(articlesMap.values());

      articles.sort((a, b) => {
        const dateA = a.createdAt ? new Date(a.createdAt) : 0;
        const dateB = b.createdAt ? new Date(b.createdAt) : 0;
        return dateA - dateB;
      });

    } else {
      const snapshot = await articlesCollection.orderBy("createdAt", "asc").get();
      articles = snapshot.docs.map(doc => doc.data());
    }

    res.json(articles);
  } catch (err) {
    console.error("❌ Error fetching articles:", err);
    res.status(500).json({ error: "Failed to fetch articles" });
  }
});

// ===============================
// PUT /api/articles/:id
// ===============================
router.put("/:id", authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    const { title, text, image, link } = req.body;
    const user = req.user;

    const articleDocRef = articlesCollection.doc(id);
    const articleSnapshot = await articleDocRef.get();
    const article = articleSnapshot.data();

    if (!articleSnapshot.exists || !article) {
      return res.status(404).json({ error: "Article not found" });
    }

    const articleGroupId = article.articleGroupId;
    const originalSlot = article.slot;
    const originalSlotStr = String(originalSlot);
    const isGlobalSlot = originalSlotStr === "0" || originalSlotStr === "1";

    if (user.role === "admin") {
      if (isGlobalSlot && articleGroupId) {
        const allUsersSnapshot = await usersCollection.get();
        const allUsers = allUsersSnapshot.docs.map(doc => doc.data());
        const uniqueUnits = [...new Set(allUsers.map((u) => u.unitId).filter(uid => uid))];

        for (const unitId of uniqueUnits) {
          const unitSlot = originalSlotStr === "0" ? unitId : `${unitId}_1`;

          const copiesSnapshot = await articlesCollection
            .where("articleGroupId", "==", articleGroupId)
            .where("slot", "==", unitSlot)
            .get();

          const batch = db.batch();
          copiesSnapshot.docs.forEach((doc) => {
            batch.update(doc.ref, { title, text, image, link, updatedAt: new Date() });
          });
          await batch.commit();
        }
      }

      await articleDocRef.update({
        title,
        text,
        image,
        link,
        updatedAt: new Date()
      });

      const updatedArticle = { ...article, title, text, image, link, updatedAt: new Date() };
      return res.json({ success: true, article: updatedArticle });
    }

    if (user.role === "commander") {
      const commanderSnapshot = await usersCollection.doc(user.userId).get();
      const commander = commanderSnapshot.data();
      
      if (!commanderSnapshot.exists || !commander || !commander.unitId) {
        return res.status(403).json({ error: "No permission - unitId not found" });
      }

      const articleSlotStr = String(article.slot);
      const commanderUnit = String(commander.unitId);

      if (articleSlotStr !== commanderUnit && !articleSlotStr.startsWith(commanderUnit + "_")) {
        return res.status(403).json({ error: "No permission to edit this article" });
      }

      await articleDocRef.update({
        title,
        text,
        image,
        link,
        updatedAt: new Date()
      });

      const updatedArticle = { ...article, title, text, image, link, updatedAt: new Date() };
      return res.json({ success: true, article: updatedArticle });
    }

    return res.status(403).json({ error: "No permission" });
  } catch (err) {
    console.error("Failed to update article:", err);
    res.status(500).json({ error: "Failed to update article" });
  }
});

// ===============================
// DELETE /api/articles/:id
// ===============================
router.delete("/:id", authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    const user = req.user;

    const articleDocRef = articlesCollection.doc(id);
    const articleSnapshot = await articleDocRef.get();
    const article = articleSnapshot.data();

    if (!articleSnapshot.exists || !article) {
      return res.status(404).json({ error: "Article not found" });
    }

    const articleGroupId = article.articleGroupId;
    const originalSlot = article.slot;
    const originalSlotStr = String(originalSlot);
    const isGlobalSlot = originalSlotStr === "0" || originalSlotStr === "1";

    if (user.role === "admin") {
      await articleDocRef.delete();

      if (isGlobalSlot && articleGroupId) {
        const allUsersSnapshot = await usersCollection.get();
        const allUsers = allUsersSnapshot.docs.map(doc => doc.data());
        const uniqueUnits = [...new Set(allUsers.map((u) => u.unitId).filter(uid => uid))];

        for (const unitId of uniqueUnits) {
          const unitSlot = originalSlotStr === "0" ? unitId : `${unitId}_1`;
          
          const copiesSnapshot = await articlesCollection
            .where("articleGroupId", "==", articleGroupId)
            .where("slot", "==", unitSlot)
            .get();

          const batch = db.batch();
          copiesSnapshot.docs.forEach((doc) => {
            batch.delete(doc.ref);
          });
          await batch.commit();
        }
      }

      return res.json({
        success: true,
        message: "Article deleted successfully",
      });
    }

    if (user.role === "commander") {
      const commanderSnapshot = await usersCollection.doc(user.userId).get();
      const commander = commanderSnapshot.data();
      
      if (!commanderSnapshot.exists || !commander || !commander.unitId) {
        return res.status(403).json({ error: "No permission - unitId not found" });
      }

      const articleSlotStr = String(article.slot);
      const commanderUnit = String(commander.unitId);

      if (articleSlotStr !== commanderUnit && !articleSlotStr.startsWith(commanderUnit + "_")) {
        return res.status(403).json({ error: "No permission to delete this article" });
      }

      await articleDocRef.delete();
      return res.json({
        success: true,
        message: "Article deleted successfully",
      });
    }

    return res.status(403).json({ error: "No permission" });
  } catch (err) {
    console.error("Failed to delete article:", err);
    res.status(500).json({ error: "Failed to delete article" });
  }
});

export default router;
