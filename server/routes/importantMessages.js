// server/routes/importantMessages.js
import express from "express";
import multer from "multer";

import ImportantMessage from "../models/ImportantMessage.js";
import ImportantMessageSeen from "../models/ImportantMessageSeen.js";
import authMiddleware from "../Middleware/auth.js";

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage() });

/* =========================
   GET /api/important-message
   הודעה אחרונה + תמונה (אם יש)
   ========================= */
router.get("/important-message", async (req, res) => {
  try {
    const doc = await ImportantMessage.findOne().sort({ createdAt: -1 });

    let imageUrl = null;
    if (doc && doc.image && doc.image.data) {
      let buf = null;

      if (Buffer.isBuffer(doc.image.data)) {
        buf = doc.image.data;
      } else if (doc.image.data?.buffer) {
        buf = Buffer.from(doc.image.data.buffer);
      } else if (typeof doc.image.data === "string") {
        // נשמר כמחרוזת base64
        buf = Buffer.from(doc.image.data, "base64");
      }

      if (buf) {
        imageUrl = `data:${doc.image.contentType || "image/png"};base64,${buf.toString(
          "base64"
        )}`;
      }
    }

    res.json({
      message: doc ? doc.message : "",
      image: imageUrl,
      imageButtonText: doc ? doc.imageButtonText || "צפה בתמונה" : "צפה בתמונה",
      _id: doc ? doc._id : null,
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

/* =========================
   POST /api/important-message
   יצירת הודעה חדשה (אדמין בלבד)
   ========================= */
function isAdmin(req, res, next) {
  if (req.user && req.user.role === "admin") return next();
  return res.status(403).json({ error: "Unauthorized" });
}

router.post(
  "/important-message",
  authMiddleware,
  isAdmin,
  upload.single("image"),
  async (req, res) => {
    try {
      if (!req.body.message) {
        return res.status(400).json({ error: "Missing message" });
      }

      const newMsg = new ImportantMessage({
        message: req.body.message,
        imageButtonText: req.body.imageButtonText || "צפה בתמונה",
        pinActive: req.body.pinActive === "true" || req.body.pinActive === true,
        pinUntil: req.body.pinUntil ? new Date(req.body.pinUntil) : null,
      });

      if (req.file) {
        newMsg.image = {
          data: req.file.buffer,
          contentType: req.file.mimetype,
        };
      }

      await newMsg.save();

      let imageUrl = null;
      if (newMsg.image && newMsg.image.data) {
        const buf = Buffer.isBuffer(newMsg.image.data)
          ? newMsg.image.data
          : Buffer.from(newMsg.image.data);
        imageUrl = `data:${newMsg.image.contentType || "image/png"};base64,${buf.toString(
          "base64"
        )}`;
      }

      res.json({
        success: true,
        message: newMsg,
        image: imageUrl,
      });
    } catch (err) {
      console.error("Failed to save important message:", err);
      res.status(500).json({ error: "Failed to save message" });
    }
  }
);

/* =========================
   GET /api/important-message/unseen
   כל ההודעות שהמשתמש לא סימן כנקראו
   ========================= */
router.get("/important-message/unseen", authMiddleware, async (req, res) => {
  try {
    const userId = req.user.userId;

    const allMsgs = await ImportantMessage.find().sort({ createdAt: -1 });
    const seenMsgs = await ImportantMessageSeen.find({ userId });
    const seenIds = seenMsgs.map((s) => s.messageId.toString());

    const unseen = allMsgs.filter(
      (msg) => !seenIds.includes(msg._id.toString())
    );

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
          imageUrl = `data:${m.image.contentType || "image/png"};base64,${buf.toString(
            "base64"
          )}`;
        }
      }

      return {
        _id: m._id,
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

/* =========================
   POST /api/important-message/seen
   סימון הודעה כנקראה
   ========================= */
router.post("/important-message/seen", authMiddleware, async (req, res) => {
  try {
    const userId = req.user.userId;
    const { messageId } = req.body;

    if (!messageId) {
      return res.status(400).json({ error: "Missing messageId" });
    }

    let doc = await ImportantMessageSeen.findOne({ userId, messageId });
    if (!doc) {
      doc = new ImportantMessageSeen({ userId, messageId });
      await doc.save();
    }

    res.json({ success: true });
  } catch (err) {
    console.error("Failed to mark message as seen:", err);
    res.status(500).json({ error: "Failed to mark as seen" });
  }
});

export default router;
