// server/routes/importantMessages.js
import express from "express";

// Import the shared Firestore instance
import { db } from "../config/db.js";

// Import Firestore converters
import { importantMessageConverter } from "../models/ImportantMessage.js"
import { importantMessageSeenConverter } from "../models/ImportantMessageSeen.js";
import authMiddleware from "../Middleware/auth.js";

const router = express.Router();

// Reference to collections with converters applied
const messagesCollection = db.collection("importantMessages").withConverter(importantMessageConverter);
const seenCollection = db.collection("importantMessagesSeen").withConverter(importantMessageSeenConverter);

/**
 * GET /api/important-message
 * -------------------------
 */
router.get("/important-message", authMiddleware, async (req, res) => {
  try {
    const snapshot = await messagesCollection.orderBy("createdAt", "desc").get();
    const visibleDoc = snapshot.docs.find((item) => {
      const unitId = item.data().unitId;
      return !unitId || req.user.role === "admin" || String(unitId) === String(req.user.unitId || "");
    });
    const doc = visibleDoc ? visibleDoc.data() : null;
    const docId = visibleDoc?.id || null;

    let imageUrl = null;
    // importantMessageConverter parsed Bytes back to Node Buffer, so we can use it directly
    if (doc && doc.image && doc.image.data) {
      let buf = null;

      if (Buffer.isBuffer(doc.image.data)) {
        buf = doc.image.data;
      } else if (doc.image.data?.buffer) {
        buf = Buffer.from(doc.image.data.buffer);
      } else if (typeof doc.image.data === "string") {
        buf = Buffer.from(doc.image.data, "base64");
      }

      if (buf) {
        imageUrl = `data:${doc.image.contentType || "image/png"};base64,${buf.toString("base64")}`;
      }
    }

    res.json({
      message: doc ? doc.message : "",
      image: imageUrl,
      imageButtonText: doc ? doc.imageButtonText || "צפה בתמונה" : "צפה בתמונה",
      _id: docId, // Return the Firestore document string ID
      pinActive: doc ? !!doc.pinActive : false,
      pinUntil: doc ? doc.pinUntil || null : null,
    });
  } catch (err) {
    console.error("Failed to fetch important message:", err);
    res.status(500).json({
      message: "",
      image: null,
      imageButtonText: "צפה בתמונה",
    });
  }
});

/**
 * isAdmin Middlewares
 */
function isAdmin(req, res, next) {
  console.log("isAdmin req.user:", req.user);
  if (req.user && req.user.role === "admin") return next();
  return res.status(403).json({ error: "Unauthorized" });
}

function isAdminOrCommander(req, res, next) {
  console.log("isAdminOrCommander req.user:", req.user);
  if (req.user?.role === "admin") return next();
  if (req.user?.role === "commander" && req.user?.unitId) return next();
  return res.status(403).json({ error: "Unauthorized" });
}

/**
 * POST /api/important-message
 * --------------------------
 */
router.post(
  "/important-message",
  authMiddleware,
  isAdminOrCommander,
  async (req, res) => {
    console.log("POST /api/important-message req.user:", req.user);
    console.log("POST /api/important-message body:", req.body);
    try {
      let {
        message,
        imageButtonText,
        pinActive,
        pinUntil,
        imageBase64,
        imageType,
      } = req.body;

      if (!message || typeof message !== "string" || !message.trim()) {
        return res.status(400).json({ error: "Missing message" });
      }
      message = message.trim();

      if (!imageButtonText || typeof imageButtonText !== "string") {
        imageButtonText = "צפה בתמונה";
      }

      pinActive = !!pinActive;

      let pinUntilDate = null;
      if (typeof pinUntil === "string" && pinUntil.trim() !== "") {
        const d = new Date(pinUntil);
        if (!isNaN(d.getTime())) {
          pinUntilDate = d;
        }
      }

      let unitId = null;
      if (req.user.role === "commander" && req.user.unitId) {
        unitId = req.user.unitId;
      }

      const newMsgData = {
        message,
        imageButtonText,
        pinActive,
        pinUntil: pinUntilDate,
        unitId,
      };

      if (imageBase64 && typeof imageBase64 === "string") {
        const commaIdx = imageBase64.indexOf(",");
        let pureBase64 = imageBase64;
        let contentType = imageType || "image/png";

        if (imageBase64.startsWith("data:") && commaIdx !== -1) {
          const header = imageBase64.slice(0, commaIdx);
          const match = header.match(/^data:(.*?);base64$/i);
          if (match && match[1]) {
            contentType = match[1];
          }
          pureBase64 = imageBase64.slice(commaIdx + 1);
        }

        const buf = Buffer.from(pureBase64, "base64");

        newMsgData.image = {
          data: buf, // Set as standard Node Buffer, converter handles the transition to Bytes
          contentType,
        };
      }

      const docRef = await messagesCollection.add(newMsgData);
      
      let imageUrl = null;
      if (newMsgData.image && newMsgData.image.data) {
        imageUrl = `data:${newMsgData.image.contentType || "image/png"};base64,${newMsgData.image.data.toString("base64")}`;
      }

      res.json({
        success: true,
        message: { id: docRef.id, ...newMsgData },
        image: imageUrl,
      });
    } catch (err) {
      console.error("❌ Failed to save important message:", err);
      res.status(500).json({ error: "Failed to save message" });
    }
  }
);

/**
 * GET /api/important-message/unseen
 * ---------------------------------
 */
router.get("/important-message/unseen", authMiddleware, async (req, res) => {
  console.log("GET /api/important-message/unseen req.user:", req.user);
  try {
    const userId = req.user.userId;

    // Fetch all messages and all seen records for this user
    const allMsgsSnapshot = await messagesCollection.orderBy("createdAt", "desc").get();
    const seenMsgsSnapshot = await seenCollection.where("userId", "==", userId).get();
    
    const allMsgs = allMsgsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    const seenIds = seenMsgsSnapshot.docs.map(doc => doc.data().messageId.toString());

    // Filter unseen messages
    const unseen = allMsgs.filter((msg) => {
      const visibleToUser = !msg.unitId || req.user.role === "admin" || String(msg.unitId) === String(req.user.unitId || "");
      return visibleToUser && !seenIds.includes(msg.id.toString());
    });

    const unseenWithImages = unseen.map((m) => {
      let imageUrl = null;

      if (m.image && m.image.data) {
        let buf = null;

        if (Buffer.isBuffer(m.image.data)) {
          buf = m.image.data;
        } else if (m.image.data?.buffer) {
          buf = Buffer.from(m.image.data.buffer);
        } else if (typeof m.image.data === "string") {
          buf = Buffer.from(m.image.data, "base64");
        }

        if (buf) {
          imageUrl = `data:${m.image.contentType || "image/png"};base64,${buf.toString("base64")}`;
        }
      }

      return {
        _id: m.id,
        message: m.message,
        image: imageUrl,
        imageButtonText: m.imageButtonText || "צפה בתמונה",
        createdAt: m.createdAt,
        pinActive: !!m.pinActive,
        pinUntil: m.pinUntil || null,
      };
    });

    res.json({ unseen: unseenWithImages });
  } catch (err) {
    console.error("Failed to fetch unseen messages:", err);
    res.status(500).json({ unseen: [] });
  }
});

/**
 * POST /api/important-message/seen
 * --------------------------------
 */
router.post("/important-message/seen", authMiddleware, async (req, res) => {
  console.log("POST /api/important-message/seen req.user:", req.user);
  try {
    const userId = req.user.userId;
    const { messageId } = req.body;

    if (!messageId) {
      return res.status(400).json({ error: "Missing messageId" });
    }

    // Compound ID to prevent duplication efficiently
    const uniqueSeenId = `${userId}_${messageId}`;
    const seenDocRef = seenCollection.doc(uniqueSeenId);

    // Using .set() with no fields changes or merge: true to avoid breaking historical logs
    await seenDocRef.set({
      userId,
      messageId,
      seenAt: new Date()
    }, { merge: true });

    res.json({ success: true });
  } catch (err) {
    console.error("Failed to mark message as seen:", err);
    res.status(500).json({ error: "Failed to mark as seen" });
  }
});

export default router;
