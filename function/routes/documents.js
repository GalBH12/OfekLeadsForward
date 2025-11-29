// server/routes/documents.js
import express from "express";
import multer from "multer";

import User from "../models/usershema.js";
import authMiddleware from "../Middleware/auth.js";
import { canManageOrViewDocs } from "../utils/permissions.js";

const router = express.Router();

// Multer – שומר קבצים בזיכרון (Buffer ב־Mongo)
const upload = multer({ storage: multer.memoryStorage() });

/**
 * עטיפה ל-multer כדי להחזיר שגיאה מסודרת אם busboy זורק
 */
function uploadFileMiddleware(req, res, next) {
  upload.single("file")(req, res, (err) => {
    if (err) {
      console.error("❌ Multer upload error:", err);
      return res
        .status(400)
        .json({ error: "Upload parse error: " + err.message });
    }
    next();
  });
}

/**
 * פונקציה עזר – מוודאת ש-documents תמיד במבנה של מערכים
 */
function ensureDocumentsArrays(user) {
  if (!user.documents) {
    user.documents = { hod: [], interview: [] };
  }
  if (!Array.isArray(user.documents.hod)) {
    user.documents.hod = user.documents.hod ? [user.documents.hod] : [];
  }
  if (!Array.isArray(user.documents.interview)) {
    user.documents.interview = user.documents.interview
      ? [user.documents.interview]
      : [];
  }
}

/*
  POST /api/soldier/:id/documents
  body: type=hod|interview, file=file
  (גרסה ישנה – עכשיו גם היא שומרת כ-array)
*/
router.post(
  "/soldier/:id/documents",
  uploadFileMiddleware, // קודם multer
  authMiddleware, // אחר כך auth
  async (req, res) => {
    try {
      const targetId = req.params.id;
      const requester = req.user;

      const allowed = await canManageOrViewDocs(requester, targetId);
      if (!allowed) return res.status(403).json({ error: "Unauthorized" });

      if (!req.file) {
        return res.status(400).json({ error: "No file uploaded" });
      }

      const type = req.body.type;
      if (!["hod", "interview"].includes(type)) {
        return res.status(400).json({ error: "Invalid document type" });
      }

      const user = await User.findById(targetId);
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      ensureDocumentsArrays(user);

      const finalFilename =
        (req.body && req.body.filename) || req.file.originalname;

      const newDoc = {
        data: req.file.buffer,
        contentType: req.file.mimetype,
        filename: finalFilename,
        uploadedAt: new Date(),
        uploadedBy: requester.userId,
      };

      user.documents[type].push(newDoc);
      await user.save();

      const authHeader = req.headers.authorization;
      const token =
        authHeader && authHeader.split(" ")[1]
          ? authHeader.split(" ")[1]
          : undefined;

      const url = `/api/soldier/${user._id}/documents/${type}/${
        user.documents[type].length - 1
      }${token ? `?token=${token}` : ""}`;

      res.json({ filename: finalFilename, url, uploadedAt: newDoc.uploadedAt });
    } catch (err) {
      console.error("POST /soldier/:id/documents error:", err);
      res.status(500).json({ error: "Failed to save document" });
    }
  }
);

// ✅ upload תואם ל-hook הישן: POST /api/soldier/:soldierId/upload/:type
// נשאיר אותו למקרה שתשתמש בו בעתיד, אבל הפרונט החדש ישתמש בבסיס-64.
router.post(
  "/soldier/:soldierId/upload/:type",
  (req, res, next) => {
    console.log("📤 Upload route hit", req.params);
    next();
  },
  uploadFileMiddleware, // קודם multer (כולל טיפול בשגיאות שלו)
  authMiddleware, // אחר כך auth
  async (req, res) => {
    try {
      const { soldierId, type } = req.params;
      const file = req.file;

      if (!file || (type !== "hod" && type !== "interview")) {
        return res.status(400).json({ error: "Invalid request" });
      }

      if (req.user.role !== "admin" && req.user.role !== "commander") {
        return res.status(403).json({ error: "Unauthorized" });
      }

      if (req.user.role === "commander") {
        const commander = await User.findById(req.user.userId).lean();
        const soldier = await User.findById(soldierId).lean();
        if (!commander || !soldier || commander.unitId !== soldier.unitId) {
          return res
            .status(403)
            .json({ error: "אין הרשאה - חייל לא ביחידה שלך" });
        }
      }

      const user = await User.findById(soldierId);
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      ensureDocumentsArrays(user);

      const newDoc = {
        filename: file.originalname,
        data: file.buffer,
        contentType: file.mimetype,
        uploadedAt: new Date(),
        uploadedBy: req.user.userId,
      };

      user.documents[type].push(newDoc);
      await user.save();

      const token = req.headers.authorization?.split(" ")[1];
      const url = `/api/soldier/${soldierId}/documents/${type}/${
        user.documents[type].length - 1
      }${token ? `?token=${token}` : ""}`;

      return res.json({
        filename: newDoc.filename,
        url,
        uploadedAt: newDoc.uploadedAt,
      });
    } catch (err) {
      console.error("❌ Upload error:", err);
      return res.status(500).json({ error: "Upload failed: " + err.message });
    }
  }
);

/**
 * ✅ ראוט חדש: העלאת מסמך כ-base64 (ללא multer)
 * POST /api/soldier/:soldierId/upload-base64/:type
 * body: { fileBase64, filename, contentType }
 */
router.post(
  "/soldier/:soldierId/upload-base64/:type",
  authMiddleware,
  async (req, res) => {
    try {
      const { soldierId, type } = req.params;
      const { fileBase64, filename, contentType } = req.body;

      if (!fileBase64 || !filename) {
        return res
          .status(400)
          .json({ error: "Missing fileBase64 or filename" });
      }

      if (type !== "hod" && type !== "interview") {
        return res.status(400).json({ error: "Invalid document type" });
      }

      // רק admin / commander יכולים להעלות
      if (req.user.role !== "admin" && req.user.role !== "commander") {
        return res.status(403).json({ error: "Unauthorized" });
      }

      // אם זה מפקד – לוודא שהחייל באותה יחידה
      if (req.user.role === "commander") {
        const commander = await User.findById(req.user.userId).lean();
        const soldier = await User.findById(soldierId).lean();
        if (!commander || !soldier || commander.unitId !== soldier.unitId) {
          return res
            .status(403)
            .json({ error: "אין הרשאה - חייל לא ביחידה שלך" });
        }
      }

      const user = await User.findById(soldierId);
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      ensureDocumentsArrays(user);

      // תמיכה גם ב-data URL: data:application/pdf;base64,XXXX
      const parts = String(fileBase64).split(",");
      const base64Part = parts.length === 2 ? parts[1] : fileBase64;

      const buffer = Buffer.from(base64Part, "base64");

      const newDoc = {
        filename,
        data: buffer,
        contentType: contentType || "application/pdf",
        uploadedAt: new Date(),
        uploadedBy: req.user.userId,
      };

      user.documents[type].push(newDoc);
      await user.save();

      const token = req.headers.authorization?.split(" ")[1];
      const url = `/api/soldier/${soldierId}/documents/${type}/${
        user.documents[type].length - 1
      }${token ? `?token=${token}` : ""}`;

      return res.json({
        filename: newDoc.filename,
        url,
        uploadedAt: newDoc.uploadedAt,
      });
    } catch (err) {
      console.error("❌ Upload base64 error:", err);
      return res.status(500).json({ error: "Upload failed: " + err.message });
    }
  }
);

// GET metadata: /api/soldier/:id/documents
router.get("/soldier/:id/documents", authMiddleware, async (req, res) => {
  try {
    const targetId = req.params.id;
    const requester = req.user;

    const user = await User.findById(targetId);
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    const allowed = await canManageOrViewDocs(requester, targetId);
    if (!allowed) {
      return res.status(403).json({ error: "Unauthorized" });
    }

    const tokenHeader = req.headers.authorization;
    const token =
      tokenHeader && tokenHeader.split(" ")[1]
        ? tokenHeader.split(" ")[1]
        : undefined;

    const out = { hod: [], interview: [] };

    if (user.documents?.hod && Array.isArray(user.documents.hod)) {
      out.hod = user.documents.hod.map((doc, idx) => ({
        filename: doc.filename,
        url: `/api/soldier/${targetId}/documents/hod/${idx}${
          token ? `?token=${token}` : ""
        }`,
        uploadedAt: doc.uploadedAt,
        uploadedBy: doc.uploadedBy,
      }));
    }

    if (user.documents?.interview && Array.isArray(user.documents.interview)) {
      out.interview = user.documents.interview.map((doc, idx) => ({
        filename: doc.filename,
        url: `/api/soldier/${targetId}/documents/interview/${idx}${
          token ? `?token=${token}` : ""
        }`,
        uploadedAt: doc.uploadedAt,
        uploadedBy: doc.uploadedBy,
        note: doc.note || undefined,
      }));
    }

    res.json(out);
  } catch (err) {
    console.error("❌ Error fetching documents:", err);
    res.status(500).json({ error: "Server error" });
  }
});

// Serve PDF: /api/soldier/:id/documents/:type/:index
router.get(
  "/soldier/:id/documents/:type/:index",
  authMiddleware,
  async (req, res) => {
    try {
      const { id, type, index } = req.params;

      const requesterId = req.user.userId;
      const requesterRole = req.user.role;

      const requester = await User.findById(requesterId).lean();
      const targetUser = await User.findById(id).lean();

      if (!targetUser) {
        return res.status(404).json({ error: "Not found" });
      }

      const isOwner = String(requesterId) === String(id);
      const isAdminUser = requesterRole === "admin";
      const isCommanderSameUnit =
        requesterRole === "commander" &&
        requester &&
        requester.unitId &&
        requester.unitId === targetUser.unitId;

      if (!isOwner && !isAdminUser && !isCommanderSameUnit) {
        return res.status(403).json({ error: "Forbidden" });
      }

      const docsArray = targetUser.documents?.[type];
      if (!Array.isArray(docsArray) || docsArray.length === 0) {
        return res.status(404).json({ error: "No documents found" });
      }

      const idx = parseInt(index, 10);
      if (isNaN(idx) || idx < 0 || idx >= docsArray.length) {
        return res.status(404).json({ error: "Document index out of range" });
      }

      const doc = docsArray[idx];
      if (!doc || !doc.data) {
        return res.status(404).json({ error: "Document not found" });
      }

      let dataBuffer;
      if (Buffer.isBuffer(doc.data)) {
        dataBuffer = doc.data;
      } else if (doc.data?.buffer) {
        dataBuffer = Buffer.from(doc.data.buffer);
      } else if (typeof doc.data === "string") {
        dataBuffer = Buffer.from(doc.data, "base64");
      } else {
        return res.status(500).json({ error: "Document data corrupted" });
      }

      res.set("Content-Type", doc.contentType || "application/pdf");

      const rawName = doc.filename || `${type}.pdf`;
      const asciiFallback =
        rawName
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .replace(/[\u0000-\u001F\u007F]/g, "")
          .replace(/["\\]/g, "'")
          .replace(/[^\x20-\x7E]/g, "_")
          .trim() || `${type}.pdf`;
      const encodedOriginal = encodeURIComponent(rawName);

      res.set(
        "Content-Disposition",
        `inline; filename="${asciiFallback}"; filename*=UTF-8''${encodedOriginal}`
      );
      res.set("Content-Length", String(dataBuffer.length));

      return res.send(dataBuffer);
    } catch (err) {
      console.error("Serve document error:", err);
      res.status(500).json({ error: "Failed to serve document" });
    }
  }
);

// DELETE /api/soldier/:soldierId/documents/:type/:index
router.delete(
  "/soldier/:soldierId/documents/:type/:index",
  authMiddleware,
  async (req, res) => {
    try {
      const { soldierId, type, index } = req.params;

      const allowed = await canManageOrViewDocs(req.user, soldierId);
      if (!allowed) {
        return res.status(403).json({ error: "אין הרשאה" });
      }

      const user = await User.findById(soldierId);
      if (!user || !user.documents?.[type]) {
        return res.status(404).json({ error: "Document not found" });
      }

      const docs = user.documents[type];
      if (!Array.isArray(docs) || parseInt(index) >= docs.length) {
        return res.status(404).json({ error: "Document not found" });
      }

      docs.splice(parseInt(index), 1);
      await user.save();

      res.json({ success: true });
    } catch (err) {
      console.error("Delete document error:", err);
      res.status(500).json({ error: "Failed to delete document" });
    }
  }
);

// PATCH filename
router.patch(
  "/soldier/:soldierId/documents/:type/:index",
  authMiddleware,
  async (req, res) => {
    try {
      const { soldierId, type, index } = req.params;
      const { filename } = req.body;

      const allowed = await canManageOrViewDocs(req.user, soldierId);
      if (!allowed) {
        return res.status(403).json({ error: "אין הרשאה" });
      }

      const user = await User.findById(soldierId);
      if (!user || !user.documents?.[type]) {
        return res.status(404).json({ error: "Document not found" });
      }

      const docs = user.documents[type];
      if (!Array.isArray(docs) || parseInt(index) >= docs.length) {
        return res.status(404).json({ error: "Document not found" });
      }

      docs[parseInt(index)].filename = filename;
      await user.save();

      res.json(docs[parseInt(index)]);
    } catch (err) {
      console.error("Update filename error:", err);
      res.status(500).json({ error: "Failed to update filename" });
    }
  }
);

// PATCH interview note
router.patch(
  "/soldier/:soldierId/interview-note/:index",
  authMiddleware,
  async (req, res) => {
    try {
      const { soldierId, index } = req.params;
      const { shimur, shipur } = req.body;

      const allowed = await canManageOrViewDocs(req.user, soldierId);
      if (!allowed) {
        return res.status(403).json({ error: "אין הרשאה" });
      }

      const user = await User.findById(soldierId);
      if (!user || !user.documents?.interview) {
        return res.status(404).json({ error: "Interview document not found" });
      }

      const docs = user.documents.interview;
      if (!Array.isArray(docs) || parseInt(index) >= docs.length) {
        return res.status(404).json({ error: "Document not found" });
      }

      if (!docs[parseInt(index)].note) {
        docs[parseInt(index)].note = {};
      }

      docs[parseInt(index)].note.shimur = shimur;
      docs[parseInt(index)].note.shipur = shipur;
      await user.save();

      res.json(docs[parseInt(index)]);
    } catch (err) {
      console.error("Update interview note error:", err);
      res.status(500).json({ error: "Failed to update interview note" });
    }
  }
);

export default router;
