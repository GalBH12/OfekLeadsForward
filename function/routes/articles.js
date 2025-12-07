// server/routes/articles.js

import express from "express";
import mongoose from "mongoose";

import Article from "../models/Article.js";
import User from "../models/usershema.js";
import authMiddleware from "../Middleware/auth.js";

const router = express.Router();

// ===============================
// POST /api/articles
// ===============================
// Create a new article.
// Admin:
//   - Can create articles for global slots (0/1) or any specific slot.
//   - If slot is 0 or 1, the article is distributed to all units (with articleGroupId).
// Commander:
//   - Can create articles only for their own unit slot (unitId or unitId_x).
// Validates required fields (title, image, link).
// Handles global article duplication for all units.
// Returns the created article or error.
router.post("/", authMiddleware, async (req, res) => {
  try {
    const user = req.user;
    const { title, text, image, link, slot = 0 } = req.body;

    if (!title || !image || !link) {
      return res.status(400).json({ error: "Missing required fields" });
    }

    // Find the next global articleGroupId
    const allArticles = await Article.find().sort({ createdAt: 1 });
    const existingGroupIds = allArticles
      .map((a) => a.articleGroupId)
      .filter((id) => id && id.startsWith("article_"))
      .map((id) => parseInt(id.replace("article_", ""), 10))
      .filter((num) => !isNaN(num));

    const nextIndex =
      existingGroupIds.length > 0 ? Math.max(...existingGroupIds) + 1 : 0;
    const articleGroupId = `article_${nextIndex}`;

    const slotStr = String(slot); // "0", "1", "6432", "6432_1", ...
    const isGlobalSlot = slotStr === "0" || slotStr === "1";

    if (user.role === "admin") {
      // Save 0/1 as numbers, other slots as strings
      const normalizedSlot = isGlobalSlot ? Number(slotStr) : slot;

      // Admin: create base article in the sent slot
      const article = new Article({
        title,
        text,
        image,
        link,
        slot: normalizedSlot,
        articleGroupId,
      });
      await article.save();

      // If global slot (0 or 1) – duplicate to all units
      if (isGlobalSlot) {
        const allUsers = await User.find({
          unitId: { $exists: true, $ne: null, $ne: "" },
        });
        const uniqueUnits = [...new Set(allUsers.map((u) => u.unitId))];

        for (const unitId of uniqueUnits) {
          const unitSlot = slotStr === "0" ? unitId : `${unitId}_1`;

          const exists = await Article.findOne({
            articleGroupId,
            slot: unitSlot,
          });

          if (!exists) {
            await Article.create({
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

      return res.status(201).json({ success: true, article });
    }

    if (user.role === "commander") {
      // Commander: can only for their own unit slot
      const commander = await User.findById(user.userId);
      if (!commander || !commander.unitId) {
        return res
          .status(403)
          .json({ error: "No permission - unitId not found" });
      }

      const commanderUnit = String(commander.unitId);

      if (
        slotStr !== commanderUnit &&
        !slotStr.startsWith(commanderUnit + "_")
      ) {
        return res
          .status(403)
          .json({ error: "No permission to add article to this unit" });
      }

      const article = new Article({
        title,
        text,
        image,
        link,
        slot, // Save as received (usually "6432" or "6432_1")
        articleGroupId,
      });
      await article.save();
      return res.status(201).json({ success: true, article });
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
// Fetch articles.
// Supports filtering by slot (?slot=...).
// Handles both numeric and string slot values (e.g., 6432, "6432", "6432_1").
// Returns sorted articles or error.
router.get("/", async (req, res) => {
  try {
    const { slot } = req.query;
    const query = {};

    if (slot !== undefined) {
      const slotStr = String(slot);      // e.g. "6432"
      const slotNum = Number(slotStr);   // 6432 or NaN

      if (!Number.isNaN(slotNum)) {
        // Search as number and string – to catch old and new records
        query.$or = [
          { slot: slotNum },
          { slot: slotStr },
        ];
      } else {
        // Values like "6432_1"
        query.slot = slotStr;
      }
    }

    const articles = await Article.find(query).sort({ createdAt: 1 });
    res.json(articles);
  } catch (err) {
    console.error("❌ Error fetching articles:", err);
    res.status(500).json({ error: "Failed to fetch articles" });
  }
});

// ===============================
// PUT /api/articles/:id
// ===============================
// Update an article.
// Admin:
//   - If the article is in a global slot (0/1) with articleGroupId, updates all copies in all units.
//   - Also updates the original article.
// Commander:
//   - Can edit only articles matching their unit slot (unitId or unitId_x).
//   - Edits only the specific article (no distribution).
// Validates article ID and permissions.
// Returns the updated article or error.
router.put("/:id", authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    const { title, text, image, link } = req.body;
    const user = req.user;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: "Invalid article ID" });
    }

    const article = await Article.findById(id);
    if (!article) {
      return res.status(404).json({ error: "Article not found" });
    }

    const articleGroupId = article.articleGroupId;
    const originalSlot = article.slot;
    const originalSlotStr = String(originalSlot);
    const isGlobalSlot =
      originalSlotStr === "0" || originalSlotStr === "1";

    if (user.role === "admin") {
      // If 0/1 (number or string) with groupId → update all unit slots
      if (isGlobalSlot && articleGroupId) {
        const allUsers = await User.find({
          unitId: { $exists: true, $ne: null, $ne: "" },
        });
        const uniqueUnits = [...new Set(allUsers.map((u) => u.unitId))];

        for (const unitId of uniqueUnits) {
          const unitSlot = originalSlotStr === "0" ? unitId : `${unitId}_1`;

          await Article.updateMany(
            {
              articleGroupId,
              slot: unitSlot,
            },
            { $set: { title, text, image, link } }
          );
        }
      }

      article.title = title;
      article.text = text;
      article.image = image;
      article.link = link;
      await article.save();

      return res.json({ success: true, article });
    }

    if (user.role === "commander") {
      const commander = await User.findById(user.userId);
      if (!commander || !commander.unitId) {
        return res
          .status(403)
          .json({ error: "No permission - unitId not found" });
      }

      const articleSlotStr = String(article.slot);
      const commanderUnit = String(commander.unitId);

      if (
        articleSlotStr !== commanderUnit &&
        !articleSlotStr.startsWith(commanderUnit + "_")
      ) {
        return res
          .status(403)
          .json({ error: "No permission to edit this article" });
      }

      article.title = title;
      article.text = text;
      article.image = image;
      article.link = link;
      await article.save();

      return res.json({ success: true, article });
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
// Delete an article.
// Admin:
//   - Deletes the original article.
//   - If the article is global (slot 0/1 with groupId), deletes all copies from all units.
// Commander:
//   - Can delete only articles matching their unit slot.
// Validates article ID and permissions.
// Returns success message or error.
router.delete("/:id", authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    const user = req.user;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: "Invalid article ID" });
    }

    const article = await Article.findById(id);
    if (!article) {
      return res.status(404).json({ error: "Article not found" });
    }

    const articleGroupId = article.articleGroupId;
    const originalSlot = article.slot;
    const originalSlotStr = String(originalSlot);
    const isGlobalSlot =
      originalSlotStr === "0" || originalSlotStr === "1";

    if (user.role === "admin") {
      await Article.findByIdAndDelete(id);

      if (isGlobalSlot && articleGroupId) {
        const allUsers = await User.find({
          unitId: { $exists: true, $ne: null, $ne: "" },
        });
        const uniqueUnits = [...new Set(allUsers.map((u) => u.unitId))];

        for (const unitId of uniqueUnits) {
          const unitSlot = originalSlotStr === "0" ? unitId : `${unitId}_1`;
          await Article.deleteMany({
            articleGroupId,
            slot: unitSlot,
          });
        }
      }

      return res.json({
        success: true,
        message: "Article deleted successfully",
      });
    }

    if (user.role === "commander") {
      const commander = await User.findById(user.userId);
      if (!commander || !commander.unitId) {
        return res
          .status(403)
          .json({ error: "No permission - unitId not found" });
      }

      const articleSlotStr = String(article.slot);
      const commanderUnit = String(commander.unitId);

      if (
        articleSlotStr !== commanderUnit &&
        !articleSlotStr.startsWith(commanderUnit + "_")
      ) {
        return res
          .status(403)
          .json({ error: "No permission to delete this article" });
      }

      await Article.findByIdAndDelete(id);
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