// server/routes/importantMessages.js
import express from "express";

import ImportantMessage from "../models/ImportantMessage.js";
import ImportantMessageSeen from "../models/ImportantMessageSeen.js";
import authMiddleware from "../Middleware/auth.js";

const router = express.Router();

/* =========================
   GET /api/important-message
   ההודעה האחרונה + תמונה (אם יש)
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
   רק אדמין
   ========================= */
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

/* =========================
   POST /api/important-message
   JSON בלבד:
   {
     message: string,
     imageButtonText?: string,
     pinActive?: boolean,
     pinUntil?: string | null,
     imageBase64?: string,      // אופציונלי
     imageType?: string         // אופציונלי, למשל "image/png"
   }
   ========================= */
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

      // בוליאן
      pinActive = !!pinActive;

      // תאריך
      let pinUntilDate = null;
      if (typeof pinUntil === "string" && pinUntil.trim() !== "") {
        const d = new Date(pinUntil);
        if (!isNaN(d.getTime())) {
          pinUntilDate = d;
        }
      }

      // שמור את unitId אם זה מפקד
      let unitId = null;
      if (req.user.role === "commander" && req.user.unitId) {
        unitId = req.user.unitId;
      }

      const newMsg = new ImportantMessage({
        message,
        imageButtonText,
        pinActive,
        pinUntil: pinUntilDate,
        unitId,
      });

      // אם יש תמונה ב-base64 – נשמור כ-Buffer
      if (imageBase64 && typeof imageBase64 === "string") {
        // אם הגיע כ-data URL שלם – נוריד את ה-header
        const commaIdx = imageBase64.indexOf(",");
        let pureBase64 = imageBase64;
        let contentType = imageType || "image/png";

        if (imageBase64.startsWith("data:") && commaIdx !== -1) {
          const header = imageBase64.slice(0, commaIdx); // data:image/png;base64
          const match = header.match(/^data:(.*?);base64$/i);
          if (match && match[1]) {
            contentType = match[1];
          }
          pureBase64 = imageBase64.slice(commaIdx + 1);
        }

        const buf = Buffer.from(pureBase64, "base64");

        newMsg.image = {
          data: buf,
          contentType,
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
      console.error("❌ Failed to save important message:", err);
      res.status(500).json({ error: "Failed to save message" });
    }
  }
);

/* =========================
   GET /api/important-message/unseen
   ========================= */
router.get("/important-message/unseen", authMiddleware, async (req, res) => {
  console.log("GET /api/important-message/unseen req.user:", req.user);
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
   ========================= */
router.post("/important-message/seen", authMiddleware, async (req, res) => {
  console.log("POST /api/important-message/seen req.user:", req.user);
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