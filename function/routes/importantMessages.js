// server/routes/importantMessages.js
import express from "express";

import ImportantMessage from "../models/ImportantMessage.js";
import ImportantMessageSeen from "../models/ImportantMessageSeen.js";
import authMiddleware from "../Middleware/auth.js";

const router = express.Router();

/**
 * Important Messages Routes
 * ------------------------
 * This file provides API endpoints for managing important messages in the system.
 * Features include:
 * - Retrieving the latest important message (with optional image).
 * - Creating new important messages (with optional image, pin status, and unit assignment).
 * - Tracking which users have seen which messages.
 * - Retrieving unseen messages for a user.
 *
 * Role-based access:
 * - Only admins and commanders can create important messages.
 * - All authenticated users can view and mark messages as seen.
 *
 * Dependencies:
 * - express: For routing and handling HTTP requests.
 * - ImportantMessage: Mongoose model for storing important messages.
 * - ImportantMessageSeen: Mongoose model for tracking message views per user.
 * - authMiddleware: Middleware for authenticating requests using JWT.
 */

/**
 * GET /api/important-message
 * -------------------------
 * Returns the latest important message, including its text, image (if available), button text,
 * pin status, and pin expiration date.
 * The image is returned as a data URL if present.
 */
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

/**
 * isAdmin
 * -------
 * Middleware to allow only admin users to proceed.
 * Returns 403 Unauthorized for non-admins.
 */
function isAdmin(req, res, next) {
  console.log("isAdmin req.user:", req.user);
  if (req.user && req.user.role === "admin") return next();
  return res.status(403).json({ error: "Unauthorized" });
}

/**
 * isAdminOrCommander
 * ------------------
 * Middleware to allow only admins or commanders (with unitId) to proceed.
 * Returns 403 Unauthorized for other roles.
 */
function isAdminOrCommander(req, res, next) {
  console.log("isAdminOrCommander req.user:", req.user);
  if (req.user?.role === "admin") return next();
  if (req.user?.role === "commander" && req.user?.unitId) return next();
  return res.status(403).json({ error: "Unauthorized" });
}

/**
 * POST /api/important-message
 * --------------------------
 * Creates a new important message.
 * Only accessible by admins or commanders.
 * Accepts JSON body with:
 * - message: string (required)
 * - imageButtonText: string (optional, default "צפה בתמונה")
 * - pinActive: boolean (optional)
 * - pinUntil: string (optional, date)
 * - imageBase64: string (optional, image as base64 or data URL)
 * - imageType: string (optional, MIME type)
 * If imageBase64 is provided, stores the image as a buffer.
 * If created by a commander, assigns the message to their unit.
 * Returns the created message and image URL.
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

      const newMsg = new ImportantMessage({
        message,
        imageButtonText,
        pinActive,
        pinUntil: pinUntilDate,
        unitId,
      });

      if (imageBase64 && typeof imageBase64 === "string") {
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

/**
 * GET /api/important-message/unseen
 * ---------------------------------
 * Returns all important messages that the authenticated user has not yet seen.
 * Each message includes its text, image (if available), button text, creation date, pin status, and pin expiration.
 */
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

/**
 * POST /api/important-message/seen
 * --------------------------------
 * Marks a specific important message as seen by the authenticated user.
 * Accepts JSON body with:
 * - messageId: string (required)
 * If the message has not been marked as seen before, creates a new record.
 * Returns success status.
 */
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