// server/routes/documents.js
import express from "express";
import multer from "multer";

import User from "../models/usershema.js";
import authMiddleware from "../Middleware/auth.js";
import { verifyToken, canManageOrViewDocs } from "../utils/permissions.js";

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage() });

/*
  POST /api/soldier/:id/documents
  body: type=hod|interview, file=file
*/
router.post(
  "/soldier/:id/documents",
  authMiddleware,
  upload.single("file"),
  async (req, res) => {
    try {
      const targetId = req.params.id;
      const requester = req.user;
      const allowed = await canManageOrViewDocs(requester, targetId);
      if (!allowed) return res.status(403).json({ error: "Unauthorized" });

      if (!req.file) return res.status(400).json({ error: "No file uploaded" });
      const type = req.body.type;
      if (!["hod", "interview"].includes(type)) {
        return res.status(400).json({ error: "Invalid document type" });
      }
      const user = await User.findById(targetId);
      if (!user) return res.status(404).json({ error: "User not found" });

      user.documents = user.documents || {};
      const finalFilename =
        (req.body && req.body.filename) || req.file.originalname;
      user.documents[type] = {
        data: req.file.buffer,
        contentType: req.file.mimetype,
        filename: finalFilename,
        uploadedAt: new Date(),
      };
      await user.save();

      const authHeader = req.headers.authorization;
      const token =
        authHeader && authHeader.split(" ")[1]
          ? authHeader.split(" ")[1]
          : undefined;
      const url = `/api/soldier/${user._id}/documents/${type}${
        token ? `?token=${token}` : ""
      }`;

      res.json({ filename: finalFilename, url });
    } catch (err) {
      res.status(500).json({ error: "Failed to save document" });
    }
  }
);

// ✅✅✅ תוספת חדשה – ראוט upload שתואם ל־useDocumentUpload.ts
// POST /api/soldier/:soldierId/upload/:type
router.post(
  "/soldier/:soldierId/upload/:type",
  (req, res, next) => { console.log("Upload route hit"); next(); },
  authMiddleware,
  upload.single("file"),
  async (req, res) => {
    try {
      const { soldierId, type } = req.params;
      const file = req.file;

      // רק admin או commander יכולים להעלות למסמכי חייל
      if (req.user.role !== "admin" && req.user.role !== "commander") {
        return res.status(403).json({ error: "Unauthorized" });
      }

      // אם מפקד – לוודא שהחייל באותה יחידה
      if (req.user.role === "commander") {
        const commander = await User.findById(req.user.userId).lean();
        const soldier = await User.findById(soldierId).lean();
        if (!commander || !soldier || commander.unitId !== soldier.unitId) {
          return res
            .status(403)
            .json({ error: "אין הרשאה - חייל לא ביחידה שלך" });
        }
      }

      if (!file || (type !== "hod" && type !== "interview")) {
        return res.status(400).json({ error: "Invalid request" });
      }

      const filename = file.originalname;

      // מצא את המשתמש והוסף מסמך למערך
      const user = await User.findById(soldierId);
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      // אתחול documents אם לא קיים
      if (!user.documents) user.documents = {};

      // המרה מפורמט ישן (אובייקט יחיד) למערך
      if (user.documents[type] && !Array.isArray(user.documents[type])) {
        const oldDoc = user.documents[type];
        if (oldDoc.data) {
          user.documents[type] = [oldDoc];
        } else {
          user.documents[type] = [];
        }
      }

      // לוודא שזה מערך
      if (!Array.isArray(user.documents[type])) {
        user.documents[type] = [];
      }

      const newDoc = {
        filename,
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

      res.json({ filename, url, uploadedAt: newDoc.uploadedAt });
    } catch (err) {
      console.error("Upload error:", err);
      res.status(500).json({ error: "Upload failed: " + err.message });
    }
  }
);
// ✅✅✅ סוף התוספת

// GET metadata: /api/soldier/:id/documents  (array-based)
router.get(
  "/soldier/:id/documents",
  authMiddleware,
  async (req, res) => {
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
  }
);

// Serve PDF: /api/soldier/:id/documents/:type/:index
router.get(
  "/soldier/:id/documents/:type/:index",
  async (req, res) => {
    try {
      const { id, type, index } = req.params;

      const tokenFromHeader =
        req.headers.authorization &&
        req.headers.authorization.split(" ")[1];
      const token = tokenFromHeader || (req.query && req.query.token);
      const decoded = token ? verifyToken(String(token)) : null;

      if (!decoded) {
        return res.status(401).json({ error: "Unauthorized - missing or invalid token" });
      }

      const requester = await User.findById(decoded.userId).lean();
      const targetUser = await User.findById(id).lean();

      if (!targetUser) {
        return res.status(404).json({ error: "Not found" });
      }

      const isOwner = String(decoded.userId) === String(id);
      const isAdminUser = decoded.role === "admin";
      const isCommanderSameUnit =
        decoded.role === "commander" &&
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
