// routes/feed.js
import express from "express";
import authMiddleware from "../Middleware/auth.js";
import FeedPost from "../models/FeedPost.js";
import FeedComment from "../models/FeedComment.js";
import FeedLike from "../models/FeedLike.js";

const router = express.Router();

/**
 * Feed Routes
 * -----------
 * This file provides API endpoints for managing the social feed, including posts, comments, and likes.
 * The feed supports role-based access:
 * - Admins: Can view, like, and comment on all posts.
 * - Commanders: Can view, like, and comment on posts from their unit.
 * - Soldiers: Can view and create their own posts, but cannot like or comment on others' posts.
 * 
 * Dependencies:
 * - express: For routing and handling HTTP requests.
 * - authMiddleware: Middleware for authenticating requests using JWT.
 * - FeedPost: Mongoose model for feed posts.
 * - FeedComment: Mongoose model for post comments.
 * - FeedLike: Mongoose model for post likes.
 */

/**
 * canReadPost
 * -----------
 * Determines if a user can read a specific post based on their role and unit.
 * - Admin: Can read all posts.
 * - Commander: Can read posts from their unit.
 * - Soldier: Can read only their own posts.
 */
function canReadPost(user, post) {
  const userId = String(user._id);
  const postAuthorId = String(post.author);
  const userUnitId = String(user.unitId);
  const postUnitId = String(post.unitId);

  if (user.role === "admin") return true;
  if (user.role === "commander") {
    return postUnitId === userUnitId;
  }

  // soldier – רק פוסטים של עצמו
  return postAuthorId === userId;
}

/**
 * GET /api/feed/posts
 * -------------------
 * Returns posts visible to the authenticated user based on their role:
 * - Admin: All posts.
 * - Commander: Posts from their unit.
 * - Soldier: Only their own posts.
 */
router.get("/posts", authMiddleware, async (req, res) => {
  try {
    const user = req.user;
    const userId = String(user._id);

    const query = { isDeleted: { $ne: true } };

    if (user.role === "admin") {
      // רואה הכל
    } else if (user.role === "commander") {
      // מפקד – כל פוסטים של היחידה שלו
      query.unitId = String(user.unitId);
    } else {
      // חייל – רק פוסטים של עצמו
      query.author = userId;
    }

    const posts = await FeedPost.find(query)
      .sort({ createdAt: -1 })
      .populate("author", "displayName role");

    res.json(posts);
  } catch (err) {
    console.error("Error fetching posts:", err);
    res.status(500).json({ error: "שגיאה בטעינת הפוסטים" });
  }
});

/**
 * POST /api/feed/posts
 * --------------------
 * Creates a new post for the authenticated user.
 * Only soldiers can create posts.
 * Requires imageUrl and user/unit identifiers.
 */
router.post("/posts", authMiddleware, async (req, res) => {
  try {
    const user = req.user;
    const { imageUrl, caption = "", type = "other" } = req.body;

    if (user.role !== "soldier") {
      return res.status(403).json({ error: "רק חיילים יכולים לפרסם פוסטים" });
    }

    if (!imageUrl) {
      return res.status(400).json({ error: "חסר imageUrl" });
    }

    if (!user._id || !user.unitId) {
      return res
        .status(400)
        .json({ error: "חסר מזהה משתמש או מזהה יחידה" });
    }

    const post = await FeedPost.create({
      author: user._id,
      unitId: String(user.unitId),
      imageUrl,
      caption,
      type,
    });

    res.status(201).json(post);
  } catch (err) {
    console.error("Error creating post:", err);
    res.status(500).json({ error: "שגיאה ביצירת פוסט" });
  }
});

/**
 * POST /api/feed/posts/:id/like
 * -----------------------------
 * Adds a like to a post.
 * Only admins and commanders can like posts.
 * Updates the post's likes count.
 */
router.post("/posts/:id/like", authMiddleware, async (req, res) => {
  try {
    const user = req.user;

    if (user.role === "soldier") {
      return res.status(403).json({ error: "חיילים לא יכולים לעשות לייק" });
    }

    const postId = req.params.id;
    const post = await FeedPost.findById(postId);

    if (!post || post.isDeleted) {
      return res.status(404).json({ error: "פוסט לא נמצא" });
    }

    if (!canReadPost(user, post)) {
      return res.status(403).json({ error: "אין לך הרשאה" });
    }

    await FeedLike.findOneAndUpdate(
      { post: postId, user: user._id },
      {},
      { upsert: true }
    );

    const likesCount = await FeedLike.countDocuments({ post: postId });
    post.likesCount = likesCount;
    await post.save();

    res.json({ success: true, likesCount });
  } catch (err) {
    console.error("Error liking post:", err);
    res.status(500).json({ error: "שגיאה בלייק" });
  }
});

/**
 * DELETE /api/feed/posts/:id/like
 * -------------------------------
 * Removes a like from a post.
 * Only admins and commanders can unlike posts.
 * Updates the post's likes count.
 */
router.delete("/posts/:id/like", authMiddleware, async (req, res) => {
  try {
    const user = req.user;

    if (user.role === "soldier") {
      return res
        .status(403)
        .json({ error: "חיילים לא יכולים לבטל לייק" });
    }

    const postId = req.params.id;
    const post = await FeedPost.findById(postId);

    if (!post || post.isDeleted) {
      return res.status(404).json({ error: "פוסט לא נמצא" });
    }

    if (!canReadPost(user, post)) {
      return res.status(403).json({ error: "אין לך הרשאה" });
    }

    await FeedLike.findOneAndDelete({ post: postId, user: user._id });

    const likesCount = await FeedLike.countDocuments({ post: postId });
    post.likesCount = likesCount;
    await post.save();

    res.json({ success: true, likesCount });
  } catch (err) {
    console.error("Error unliking:", err);
    res.status(500).json({ error: "שגיאה בביטול לייק" });
  }
});

/**
 * GET /api/feed/posts/:id/comments
 * --------------------------------
 * Retrieves comments for a specific post.
 * All users can read comments if they have access to the post.
 */
router.get("/posts/:id/comments", authMiddleware, async (req, res) => {
  try {
    const user = req.user;
    const postId = req.params.id;

    const post = await FeedPost.findById(postId);

    if (!post || post.isDeleted) {
      return res.status(404).json({ error: "פוסט לא נמצא" });
    }

    if (!canReadPost(user, post)) {
      return res.status(403).json({ error: "אין לך הרשאה" });
    }

    const comments = await FeedComment.find({ post: postId })
      .sort({ createdAt: 1 })
      .populate("author", "displayName role");

    res.json(comments);
  } catch (err) {
    console.error("Error fetching comments:", err);
    res.status(500).json({ error: "שגיאה בטעינת תגובות" });
  }
});

/**
 * POST /api/feed/posts/:id/comments
 * ---------------------------------
 * Adds a comment to a post.
 * Only admins and commanders can comment.
 * Updates the post's comments count.
 */
router.post("/posts/:id/comments", authMiddleware, async (req, res) => {
  try {
    const user = req.user;

    if (user.role === "soldier") {
      return res
        .status(403)
        .json({ error: "חיילים לא יכולים לכתוב תגובות" });
    }

    const postId = req.params.id;
    const { text } = req.body;

    if (!text) {
      return res.status(400).json({ error: "חסר טקסט לתגובה" });
    }

    const post = await FeedPost.findById(postId);

    if (!post || post.isDeleted) {
      return res.status(404).json({ error: "פוסט לא נמצא" });
    }

    if (!canReadPost(user, post)) {
      return res.status(403).json({ error: "אין לך הרשאה" });
    }

    const comment = await FeedComment.create({
      post: postId,
      author: user._id,
      text
    });

    post.commentsCount = await FeedComment.countDocuments({ post: postId });
    await post.save();

    const populated = await comment.populate(
      "author",
      "displayName role"
    );

    res.status(201).json(populated);
  } catch (err) {
    console.error("Error creating comment:", err);
    res.status(500).json({ error: "שגיאה ביצירת תגובה" });
  }
});

export default router;