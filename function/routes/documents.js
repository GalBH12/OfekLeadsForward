import express from "express";
import multer from "multer";
import Busboy from "busboy";
import { randomUUID } from "crypto";
import { Storage } from "@google-cloud/storage";
import { db } from "../config/db.js";
import authMiddleware from "../Middleware/auth.js";
import { canManageOrViewDocs } from "../utils/permissions.js";

const router = express.Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, done) =>
    file.mimetype === "application/pdf"
      ? done(null, true)
      : done(new Error("Only PDF files are allowed")),
});
const storage = new Storage();
const documents = db.collection("documents");

function bucket() {
  const projectId = process.env.GCLOUD_PROJECT || process.env.GOOGLE_CLOUD_PROJECT || "ofekleadsforward";
  const name = process.env.FIREBASE_STORAGE_BUCKET || process.env.STORAGE_BUCKET || `${projectId}.firebasestorage.app`;
  return storage.bucket(name);
}

const validType = (type) => type === "hod" || type === "interview";
const cleanName = (name) => String(name || "document.pdf").replace(/[\\/\0<>:"|?*]/g, "_").slice(0, 180);

function output(snapshot) {
  const data = snapshot.data();
  return {
    id: snapshot.id,
    filename: data.filename,
    contentType: data.contentType,
    size: data.size,
    uploadedAt: data.uploadedAt?.toDate?.() || data.uploadedAt || null,
    uploadedBy: data.uploadedBy,
    note: data.note || null,
    url: `/api/soldier/${encodeURIComponent(data.userId)}/documents/${data.type}/${snapshot.id}`,
  };
}

async function allowed(req, res, userId) {
  if (await canManageOrViewDocs(req.user, userId)) return true;
  res.status(403).json({ error: "Unauthorized" });
  return false;
}

function parseFile(req, res, next) {
  // Firebase Functions buffers the request before Express receives it. Passing
  // that already-consumed stream to Multer causes "Unexpected end of form".
  // Parse Firebase's preserved raw body directly instead.
  if (Buffer.isBuffer(req.rawBody)) {
    try {
      const fields = {};
      let uploadedFile = null;
      let parsingError = null;
      const parser = Busboy({
        headers: req.headers,
        limits: { files: 1, fileSize: 10 * 1024 * 1024, fields: 10 },
      });

      parser.on("field", (name, value) => { fields[name] = value; });
      parser.on("file", (fieldName, stream, info) => {
        const chunks = [];
        let size = 0;
        if (fieldName !== "file") parsingError = new Error("Invalid upload field");
        if (info.mimeType !== "application/pdf") parsingError = new Error("Only PDF files are allowed");
        stream.on("data", (chunk) => { chunks.push(chunk); size += chunk.length; });
        stream.on("limit", () => { parsingError = new Error("File is larger than 10MB"); });
        stream.on("end", () => {
          uploadedFile = {
            fieldname: fieldName,
            originalname: info.filename,
            encoding: info.encoding,
            mimetype: info.mimeType,
            size,
            buffer: Buffer.concat(chunks),
          };
        });
      });
      parser.on("error", (error) => { parsingError = error; });
      parser.on("finish", () => {
        if (parsingError) return res.status(400).json({ error: parsingError.message });
        req.body = { ...(req.body || {}), ...fields };
        req.file = uploadedFile;
        return next();
      });
      parser.end(req.rawBody);
      return;
    } catch (error) {
      return res.status(400).json({ error: error.message || "Invalid upload" });
    }
  }

  upload.single("file")(req, res, (error) => {
    if (!error) return next();
    return res.status(error instanceof multer.MulterError ? 413 : 400).json({ error: error.message });
  });
}

async function saveFile({ userId, type, file, uploadedBy, note = null }) {
  const id = randomUUID();
  const filename = cleanName(file.originalname);
  const storagePath = `documents/${userId}/${type}/${id}-${filename}`;
  const storedFile = bucket().file(storagePath);
  await storedFile.save(file.buffer, {
    resumable: false,
    contentType: "application/pdf",
    metadata: { cacheControl: "private, max-age=0, no-store", metadata: { userId, type, uploadedBy } },
  });
  try {
    await documents.doc(id).set({
      userId, type, filename, storagePath, uploadedBy, note,
      contentType: "application/pdf", size: file.size, uploadedAt: new Date(),
    });
  } catch (error) {
    await storedFile.delete({ ignoreNotFound: true }).catch(() => {});
    throw error;
  }
  return output(await documents.doc(id).get());
}

async function handleUpload(req, res, userId) {
  const type = req.body.type;
  if (!req.file) return res.status(400).json({ error: "No file uploaded" });
  if (!req.file.buffer.subarray(0, 1024).includes(Buffer.from("%PDF-"))) {
    return res.status(400).json({ error: "File content is not a valid PDF" });
  }
  if (!validType(type)) return res.status(400).json({ error: "Invalid document type" });
  if (!(await allowed(req, res, userId))) return;
  const note = type === "interview" ? {
    shimur: req.body.shimur || "", shipur: req.body.shipur || "",
    authorId: req.user.userId, createdAt: new Date(),
  } : null;
  return res.status(201).json(await saveFile({ userId, type, file: req.file, uploadedBy: req.user.userId, note }));
}

router.post("/soldier/:id/documents", authMiddleware, parseFile, async (req, res) => {
  try { return await handleUpload(req, res, String(req.params.id)); }
  catch (error) { console.error("Document upload failed:", error); return res.status(500).json({ error: "Failed to upload document" }); }
});

router.post("/documents/upload", authMiddleware, parseFile, async (req, res) => {
  try {
    if (!req.body.targetUserId) return res.status(400).json({ error: "Missing targetUserId" });
    return await handleUpload(req, res, String(req.body.targetUserId));
  } catch (error) { console.error("Document upload failed:", error); return res.status(500).json({ error: "Failed to upload document" }); }
});

router.get("/soldier/:id/documents", authMiddleware, async (req, res) => {
  try {
    const userId = String(req.params.id);
    if (!(await allowed(req, res, userId))) return;
    const snapshot = await documents.where("userId", "==", userId).get();
    const result = { hod: [], interview: [] };
    snapshot.docs
      .sort((a, b) => (b.data().uploadedAt?.toMillis?.() || 0) - (a.data().uploadedAt?.toMillis?.() || 0))
      .forEach((doc) => { if (validType(doc.data().type)) result[doc.data().type].push(output(doc)); });
    return res.json(result);
  } catch (error) { console.error("Document listing failed:", error); return res.status(500).json({ error: "Failed to load documents" }); }
});

router.get("/soldier/:id/documents/:type/:documentId", authMiddleware, async (req, res) => {
  try {
    const { id: userId, type, documentId } = req.params;
    if (!validType(type)) return res.status(400).json({ error: "Invalid document type" });
    if (!(await allowed(req, res, userId))) return;
    const snapshot = await documents.doc(documentId).get();
    if (!snapshot.exists || snapshot.data().userId !== userId || snapshot.data().type !== type) return res.status(404).json({ error: "Document not found" });
    const document = snapshot.data();
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `inline; filename*=UTF-8''${encodeURIComponent(document.filename)}`);
    res.setHeader("Cache-Control", "private, no-store");
    return bucket().file(document.storagePath).createReadStream()
      .on("error", (error) => { console.error("Document stream failed:", error); if (!res.headersSent) res.status(404).end(); else res.destroy(error); })
      .pipe(res);
  } catch (error) { console.error("Document download failed:", error); return res.status(500).json({ error: "Failed to download document" }); }
});

router.patch("/soldier/:id/documents/:type/:documentId", authMiddleware, async (req, res) => {
  try {
    const { id: userId, type, documentId } = req.params;
    if (!(await allowed(req, res, userId))) return;
    const ref = documents.doc(documentId); const snapshot = await ref.get();
    if (!snapshot.exists || snapshot.data().userId !== userId || snapshot.data().type !== type) return res.status(404).json({ error: "Document not found" });
    await ref.update({ filename: cleanName(req.body.filename), updatedAt: new Date() });
    return res.json(output(await ref.get()));
  } catch (error) { console.error("Document rename failed:", error); return res.status(500).json({ error: "Failed to rename document" }); }
});

router.patch("/soldier/:id/interview-note/:documentId", authMiddleware, async (req, res) => {
  try {
    const { id: userId, documentId } = req.params;
    if (!(await allowed(req, res, userId))) return;
    const ref = documents.doc(documentId); const snapshot = await ref.get();
    if (!snapshot.exists || snapshot.data().userId !== userId || snapshot.data().type !== "interview") return res.status(404).json({ error: "Document not found" });
    await ref.update({ note: { shimur: String(req.body.shimur || ""), shipur: String(req.body.shipur || ""), authorId: req.user.userId, createdAt: new Date() }, updatedAt: new Date() });
    return res.json(output(await ref.get()));
  } catch (error) { console.error("Note update failed:", error); return res.status(500).json({ error: "Failed to update note" }); }
});

router.delete("/soldier/:id/documents/:type/:documentId", authMiddleware, async (req, res) => {
  try {
    const { id: userId, type, documentId } = req.params;
    if (!(await allowed(req, res, userId))) return;
    const ref = documents.doc(documentId); const snapshot = await ref.get();
    if (!snapshot.exists || snapshot.data().userId !== userId || snapshot.data().type !== type) return res.status(404).json({ error: "Document not found" });
    await bucket().file(snapshot.data().storagePath).delete({ ignoreNotFound: true }); await ref.delete();
    return res.json({ success: true });
  } catch (error) { console.error("Document deletion failed:", error); return res.status(500).json({ error: "Failed to delete document" }); }
});

export default router;
