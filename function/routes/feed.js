// server/routes/feed.js
import express from "express";
import { FieldValue } from "@google-cloud/firestore";
import authMiddleware from "../Middleware/auth.js";

// ייבוא בסיס הנתונים וקונברטר המשתמשים שכבר יש לנו
import { db } from "../config/db.js";
import { userConverter } from "../models/usershema.js";

const router = express.Router();

// רפרנסים לקולקשנז ב-Firestore
const postsCollection = db.collection("feedPosts"); // או "posts" בהתאם לשם האוסף שלכם ב-DB
const usersCollection = db.collection("users").withConverter(userConverter);
const likesCollection = db.collection("feedLikes");
const commentsCollection = db.collection("feedComments");

/**
 * GET /api/feed/posts
 * -------------------
 * שולף את הפוסטים של הפיד. 
 * אם רוצים להגביל לפי יחידת החייל, שולפים וממיינים בשרת כדי למנוע קריסות אינדקסים.
 */
router.get("/posts", authMiddleware, async (req, res) => {
  try {
    const userId = req.user.userId;

    // 1. שליפת נתוני החייל המחובר כדי לדעת באיזו יחידה הוא
    const userSnapshot = await usersCollection.doc(userId).get();
    if (!userSnapshot.exists) {
      return res.status(404).json({ error: "User not found" });
    }
    const user = userSnapshot.data();
    const userUnit = user.unitId;

    let snapshot;

    // 2. שליפת הפוסטים מ-Firestore (מסננים לפי יחידה בלבד, ללא orderBy כדי למנוע קריסת 500)
    if (userUnit) {
      snapshot = await postsCollection.where("unitId", "==", userUnit).get();
    } else {
      snapshot = await postsCollection.get();
    }

    // 3. המרת הדוקומנטים למערך אובייקטים
    let posts = snapshot.docs.map(doc => {
      const data = doc.data();
      return {
        _id: doc.id, // מחזיר _id עם קו תחתון כדי לשמור על התאמה 1:1 לטיפוסים בפרונטאנד (FeedPost)
        id: doc.id,
        ...data,
        createdAt: data.createdAt?.toDate ? data.createdAt.toDate() : data.createdAt,
        updatedAt: data.updatedAt?.toDate ? data.updatedAt.toDate() : data.updatedAt
      };
    });

    // 4. מיון בזיכרון של השרת - הפוסטים החדשים ביותר יופיעו למעלה (descending)
    posts.sort((a, b) => {
      const dateA = a.createdAt ? new Date(a.createdAt) : 0;
      const dateB = b.createdAt ? new Date(b.createdAt) : 0;
      return dateB - dateA; 
    });

    return res.json(posts);
  } catch (err) {
    console.error("❌ Error fetching feed posts:", err);
    res.status(500).json({ error: "Failed to fetch feed posts" });
  }
});

/**
 * POST /api/feed/posts
 * --------------------
 * יצירת פוסט חדש בפיד על ידי החייל
 */
router.post("/posts", authMiddleware, async (req, res) => {
  try {
    const userId = req.user.userId;
    const { imageUrl, caption = "", type = "other" } = req.body;

    if (!imageUrl || typeof imageUrl !== "string") {
      return res.status(400).json({ error: "Image is required" });
    }
    if (!/^data:image\/(jpeg|png|webp);base64,/i.test(imageUrl) || imageUrl.length > 950000) {
      return res.status(400).json({ error: "Image must be JPG, PNG or WebP and smaller than 700KB" });
    }

    // שליפת פרטי היוזר בשביל להצמיד את השם שלו לפוסט
    const userSnapshot = await usersCollection.doc(userId).get();
    const user = userSnapshot.exists ? userSnapshot.data() : null;

    const newPost = {
      author: {
        _id: userId,
        nickname: user?.username || "",
        displayName: user?.displayName || "חייל אנונימי",
        role: user?.role || "soldier",
      },
      unitId: user ? user.unitId : null,
      imageUrl,
      caption: String(caption).slice(0, 1000),
      type: ["test", "training", "other"].includes(type) ? type : "other",
      likesCount: 0,
      commentsCount: 0,
      createdAt: new Date(),
      updatedAt: new Date()
    };

    const docRef = await postsCollection.add(newPost);
    
    return res.status(201).json({ 
      success: true, 
      post: { _id: docRef.id, id: docRef.id, ...newPost } 
    });
  } catch (err) {
    console.error("❌ Error creating feed post:", err);
    res.status(500).json({ error: "Failed to create post" });
  }
});

router.post("/posts/:postId/like", authMiddleware, async (req, res) => {
  try {
    const postRef = postsCollection.doc(req.params.postId);
    const likeRef = likesCollection.doc(`${req.params.postId}_${req.user.userId}`);
    const result = await db.runTransaction(async (transaction) => {
      const [post, like] = await Promise.all([transaction.get(postRef), transaction.get(likeRef)]);
      if (!post.exists) return null;
      const delta = like.exists ? -1 : 1;
      if (like.exists) transaction.delete(likeRef);
      else transaction.set(likeRef, { post: req.params.postId, user: req.user.userId, createdAt: new Date() });
      transaction.update(postRef, { likesCount: FieldValue.increment(delta), updatedAt: new Date() });
      return Math.max(0, Number(post.data().likesCount || 0) + delta);
    });
    if (result == null) return res.status(404).json({ error: "Post not found" });
    return res.json({ likesCount: result });
  } catch (err) {
    console.error("Like update failed:", err);
    return res.status(500).json({ error: "Failed to update like" });
  }
});

router.get("/posts/:postId/comments", authMiddleware, async (req, res) => {
  try {
    const snapshot = await commentsCollection.where("post", "==", req.params.postId).get();
    const result = snapshot.docs.map((doc) => ({ _id: doc.id, ...doc.data(), createdAt: doc.data().createdAt?.toDate?.() || doc.data().createdAt }))
      .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
    return res.json(result);
  } catch (err) {
    console.error("Comment loading failed:", err);
    return res.status(500).json({ error: "Failed to load comments" });
  }
});

router.post("/posts/:postId/comments", authMiddleware, async (req, res) => {
  try {
    const text = String(req.body.text || "").trim();
    if (!text) return res.status(400).json({ error: "Comment is required" });
    const [post, user] = await Promise.all([
      postsCollection.doc(req.params.postId).get(),
      usersCollection.doc(req.user.userId).get(),
    ]);
    if (!post.exists) return res.status(404).json({ error: "Post not found" });
    const author = {
      _id: req.user.userId,
      displayName: user.exists ? user.data().displayName : "משתמש",
      role: req.user.role || "soldier",
    };
    const data = { post: req.params.postId, author, text: text.slice(0, 2000), createdAt: new Date() };
    const ref = await commentsCollection.add(data);
    await postsCollection.doc(req.params.postId).update({ commentsCount: FieldValue.increment(1), updatedAt: new Date() });
    return res.status(201).json({ _id: ref.id, ...data });
  } catch (err) {
    console.error("Comment creation failed:", err);
    return res.status(500).json({ error: "Failed to create comment" });
  }
});

export default router;
