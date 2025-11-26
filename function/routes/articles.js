// server/routes/articles.js
import express from "express";
import mongoose from "mongoose";

import Article from "../models/Article.js";
import User from "../models/usershema.js";
import authMiddleware from "../Middleware/auth.js";

const router = express.Router();

/**
 * POST /api/articles
 * יצירת כתבה חדשה:
 * - admin: יכול ליצור:
 *    - slot 0 או 1 -> מופץ לכל היחידות (עם articleGroupId)
 *    - כל slot ספציפי אחר
 * - commander: יכול ליצור רק slot של היחידה שלו (unitId או unitId_x)
 */
router.post("/", authMiddleware, async (req, res) => {
  try {
    const user = req.user;
    const { title, text, image, link, slot = 0 } = req.body;

    if (!title || !image || !link) {
      return res.status(400).json({ error: "Missing required fields" });
    }

    // 🌟 מצא את המספר הבא הגלובלי ל-articleGroupId
    const allArticles = await Article.find().sort({ createdAt: 1 });
    const existingGroupIds = allArticles
      .map((a) => a.articleGroupId)
      .filter((id) => id && id.startsWith("article_"))
      .map((id) => parseInt(id.replace("article_", ""), 10))
      .filter((num) => !isNaN(num));

    const nextIndex =
      existingGroupIds.length > 0 ? Math.max(...existingGroupIds) + 1 : 0;
    const articleGroupId = `article_${nextIndex}`;

    if (user.role === "admin") {
      // אדמין: יוצר כתבה בסיסית ב-slot שנשלח
      const article = new Article({ title, text, image, link, slot, articleGroupId });
      await article.save();

      // אם זה slot כללי (0 או 1) – לשכפל לכל היחידות
      if (slot === 0 || slot === 1) {
        const allUsers = await User.find({
          unitId: { $exists: true, $ne: null, $ne: "" },
        });
        const uniqueUnits = [...new Set(allUsers.map((u) => u.unitId))];

        for (const unitId of uniqueUnits) {
          const unitSlot = slot === 0 ? unitId : `${unitId}_1`;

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
      // מפקד: יכול רק ל-slot של היחידה שלו
      const commander = await User.findById(user.userId);
      if (!commander || !commander.unitId) {
        return res
          .status(403)
          .json({ error: "אין הרשאה - unitId לא נמצא" });
      }

      const slotStr = String(slot);
      const commanderUnit = String(commander.unitId);

      if (
        slotStr !== commanderUnit &&
        !slotStr.startsWith(commanderUnit + "_")
      ) {
        return res
          .status(403)
          .json({ error: "אין הרשאה להוסיף כתבה ליחידה זו" });
      }

      const article = new Article({
        title,
        text,
        image,
        link,
        slot,
        articleGroupId,
      });
      await article.save();
      return res.status(201).json({ success: true, article });
    }

    return res.status(403).json({ error: "אין הרשאה" });
  } catch (err) {
    console.error("Failed to upload article:", err);
    res.status(500).json({ error: "Failed to upload article" });
  }
});

/**
 * GET /api/articles
 * אפשר להעביר ?slot=... כדי לסנן על פי slot
 */
router.get("/", async (req, res) => {
  try {
    let { slot } = req.query;
    // אם זה מספר – להמיר למספר (0 / 1)
    if (slot !== undefined) {
      const parsedSlot = Number(slot);
      if (!isNaN(parsedSlot) && String(parsedSlot) === String(slot)) {
        slot = parsedSlot;
      }
    }

    const query = slot !== undefined ? { slot } : {};
    const articles = await Article.find(query).sort({ createdAt: 1 });

    if (articles.length > 0) {
        articles.map((a) => ({
          id: a._id,
          slot: a.slot,
          slotType: typeof a.slot,
          groupId: a.articleGroupId,
          title: a.title.substring(0, 30),
        }));
    }

    res.json(articles);
  } catch (err) {
    console.error("❌ Error fetching articles:", err);
    res.status(500).json({ error: "Failed to fetch articles" });
  }
});

/**
 * PUT /api/articles/:id
 * עדכון כתבה:
 * - admin:
 *   - אם הכתבה ב-slot 0/1 עם articleGroupId → מעדכן גם את כל ההעתקים בכל היחידות
 *   - וגם את הכתבה המקורית
 * - commander:
 *   - יכול לערוך רק כתבה ש-slot שלה תואם ליחידה שלו (או unitId_x)
 *   - עורך רק את הכתבה הספציפית (לא מפיץ)
 */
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

    if (user.role === "admin") {
      // אם זה 0/1 עם groupId → עדכן גם את כל ה-slots היחידתיים
      if ((originalSlot === 0 || originalSlot === 1) && articleGroupId) {
        const allUsers = await User.find({
          unitId: { $exists: true, $ne: null, $ne: "" },
        });
        const uniqueUnits = [...new Set(allUsers.map((u) => u.unitId))];

        for (const unitId of uniqueUnits) {
          const unitSlot = originalSlot === 0 ? unitId : `${unitId}_1`;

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
          .json({ error: "אין הרשאה - unitId לא נמצא" });
      }

      const articleSlotStr = String(article.slot);
      const commanderUnit = String(commander.unitId);

      if (
        articleSlotStr !== commanderUnit &&
        !articleSlotStr.startsWith(commanderUnit + "_")
      ) {
        return res
          .status(403)
          .json({ error: "אין הרשאה לערוך כתבה זו" });
      }

      article.title = title;
      article.text = text;
      article.image = image;
      article.link = link;
      await article.save();

      return res.json({ success: true, article });
    }

    return res.status(403).json({ error: "אין הרשאה" });
  } catch (err) {
    console.error("Failed to update article:", err);
    res.status(500).json({ error: "Failed to update article" });
  }
});

/**
 * DELETE /api/articles/:id
 * מחיקת כתבה:
 * - admin:
 *   - מוחק את המקור
 *   - אם זו כתבה גלובלית (slot 0/1 עם groupId) → מוחק גם מכל היחידות
 * - commander:
 *   - מוחק רק כתבה שמתאימה ל-slot של היחידה שלו
 */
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

    if (user.role === "admin") {
      await Article.findByIdAndDelete(id);

      if ((originalSlot === 0 || originalSlot === 1) && articleGroupId) {
        const allUsers = await User.find({
          unitId: { $exists: true, $ne: null, $ne: "" },
        });
        const uniqueUnits = [...new Set(allUsers.map((u) => u.unitId))];

        for (const unitId of uniqueUnits) {
          const unitSlot = originalSlot === 0 ? unitId : `${unitId}_1`;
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
          .json({ error: "אין הרשאה - unitId לא נמצא" });
      }

      const articleSlotStr = String(article.slot);
      const commanderUnit = String(commander.unitId);

      if (
        articleSlotStr !== commanderUnit &&
        !articleSlotStr.startsWith(commanderUnit + "_")
      ) {
        return res
          .status(403)
          .json({ error: "אין הרשאה למחוק כתבה זו" });
      }

      await Article.findByIdAndDelete(id);
      return res.json({
        success: true,
        message: "Article deleted successfully",
      });
    }

    return res.status(403).json({ error: "אין הרשאה" });
  } catch (err) {
    console.error("Failed to delete article:", err);
    res.status(500).json({ error: "Failed to delete article" });
  }
});

export default router;
