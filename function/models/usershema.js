// server/models/usershema.js

// =======================================================
// Imports
// =======================================================
// Import Firestore timestamp utility for handling date conversions properly.
import { Timestamp } from "@google-cloud/firestore";

// Allowed roles and genders (Emulates Mongoose Enum)
const ALLOWED_ROLES = ["soldier", "commander", "admin"];
const ALLOWED_GENDERS = ["זכר", "נקבה"];

// =======================================================
// Helper Functions for Binary Data (Buffers)
// =======================================================
// Helper to convert Node.js buffer to Firestore compatible binary data
const toFirestoreBytes = (buffer) => {
  if (!buffer) return null;
  return buffer instanceof Buffer ? buffer : Buffer.from(buffer, "base64");
};

// Helper to convert Firestore binary data back to Node.js Buffer
const toNodeBuffer = (binaryData) => {
  if (!binaryData) return null;
  return Buffer.isBuffer(binaryData) ? binaryData : Buffer.from(binaryData);
};

// Helper to handle Date conversions safely
const toJsDate = (timestamp) => {
  return timestamp instanceof Timestamp ? timestamp.toDate() : timestamp;
};

// =======================================================
// User Model / Converter
// =======================================================
export const userConverter = {
  toFirestore(user) {
    const roleValue = ALLOWED_ROLES.includes(user.role) ? user.role : "soldier";
    const genderValue = ALLOWED_GENDERS.includes(user.gender) ? user.gender : null;

    // Map 'hod' documents array safely
    const hodDocs = Array.isArray(user.documents?.hod) 
      ? user.documents.hod.map(doc => ({
          data: toFirestoreBytes(doc.data),
          contentType: doc.contentType || "",
          filename: doc.filename || "",
          uploadedAt: doc.uploadedAt ? new Date(doc.uploadedAt) : new Date(),
          uploadedBy: doc.uploadedBy || null
        }))
      : [];

    // Map 'interview' documents array safely
    const interviewDocs = Array.isArray(user.documents?.interview)
      ? user.documents.interview.map(doc => ({
          data: toFirestoreBytes(doc.data),
          contentType: doc.contentType || "",
          filename: doc.filename || "",
          uploadedAt: doc.uploadedAt ? new Date(doc.uploadedAt) : new Date(),
          uploadedBy: doc.uploadedBy || null,
          note: doc.note ? {
            shimur: doc.note.shimur || "",
            shipur: doc.note.shipur || "",
            authorId: doc.note.authorId || null,
            createdAt: doc.note.createdAt ? new Date(doc.note.createdAt) : null
          } : null
        }))
      : [];

    return {
      email: user.email || "",
      username: user.username || "",
      passwordHash: user.passwordHash || "",
      role: roleValue,
      displayName: user.displayName || "",
      avatar: user.avatar ? {
        data: toFirestoreBytes(user.avatar.data),
        contentType: user.avatar.contentType || ""
      } : null,
      unitId: user.unitId || null,
      rank: user.rank || null,
      serviceYears: user.serviceYears !== undefined ? user.serviceYears : null,
      planningIndex: user.planningIndex !== undefined ? user.planningIndex : null,
      kaba: user.kaba !== undefined ? user.kaba : null,
      medicalProfile: user.medicalProfile || null,
      gender: genderValue,
      resetCode: user.resetCode || null,
      resetCodeHash: user.resetCodeHash || null,
      resetCodeExpires: user.resetCodeExpires ? new Date(user.resetCodeExpires) : null,
      tokenVersion: Number(user.tokenVersion || 0),
      
      motivationQuestions: {
        question1: user.motivationQuestions?.question1 || "",
        question2: user.motivationQuestions?.question2 || "",
        question3: user.motivationQuestions?.question3 || "",
        question4: user.motivationQuestions?.question4 || "",
        question5: Array.isArray(user.motivationQuestions?.question5) ? user.motivationQuestions.question5 : [],
        question6: user.motivationQuestions?.question6 || "",
        question7: user.motivationQuestions?.question7 || "",
        question8: user.motivationQuestions?.question8 || "",
        question9: Array.isArray(user.motivationQuestions?.question9) ? user.motivationQuestions.question9 : [],
        question10: Array.isArray(user.motivationQuestions?.question10) ? user.motivationQuestions.question10 : []
      },
      motivationCompleted: user.motivationCompleted !== undefined ? user.motivationCompleted : false,
      motivationCompletedDate: user.motivationCompletedDate ? new Date(user.motivationCompletedDate) : null,

      stats: {
        lastScores: {
          professional: user.stats?.lastScores?.professional !== undefined ? user.stats.lastScores.professional : 0,
          mikrahot: user.stats?.lastScores?.mikrahot !== undefined ? user.stats.lastScores.mikrahot : 0
        },
        testsTaken: user.stats?.testsTaken !== undefined ? user.stats.testsTaken : 0,
        lastTestAt: user.stats?.lastTestAt ? new Date(user.stats.lastTestAt) : null,
        bookletsProgress: {
          professional: user.stats?.bookletsProgress?.professional || {},
          mikrahot: user.stats?.bookletsProgress?.mikrahot || {}
        }
      },

      documents: {
        hod: hodDocs,
        interview: interviewDocs
      },

      createdAt: user.createdAt || new Date(),
      updatedAt: new Date()
    };
  },

  fromFirestore(snapshot) {
    const data = snapshot.data();

    // Map 'hod' documents array back to Node buffers
    const hodDocs = Array.isArray(data.documents?.hod)
      ? data.documents.hod.map(doc => ({
          data: toNodeBuffer(doc.data),
          contentType: doc.contentType,
          filename: doc.filename,
          uploadedAt: toJsDate(doc.uploadedAt),
          uploadedBy: doc.uploadedBy
        }))
      : [];

    // Map 'interview' documents array back to Node buffers
    const interviewDocs = Array.isArray(data.documents?.interview)
      ? data.documents.interview.map(doc => ({
          data: toNodeBuffer(doc.data),
          contentType: doc.contentType,
          filename: doc.filename,
          uploadedAt: toJsDate(doc.uploadedAt),
          uploadedBy: doc.uploadedBy,
          note: doc.note ? {
            shimur: doc.note.shimur,
            shipur: doc.note.shipur,
            authorId: doc.note.authorId,
            createdAt: toJsDate(doc.note.createdAt)
          } : null
        }))
      : [];

    return {
      id: snapshot.id,
      userId: snapshot.id, // משאיר תאימות מלאה לקוד המקורי שלכם שמחפש userId
      email: data.email,
      username: data.username,
      passwordHash: data.passwordHash,
      role: data.role,
      displayName: data.displayName,
      avatar: data.avatar ? {
        data: toNodeBuffer(data.avatar.data),
        contentType: data.avatar.contentType
      } : null,
      unitId: data.unitId,
      rank: data.rank,
      serviceYears: data.serviceYears,
      planningIndex: data.planningIndex,
      kaba: data.kaba,
      medicalProfile: data.medicalProfile,
      gender: data.gender,
      resetCode: data.resetCode,
      resetCodeHash: data.resetCodeHash,
      resetCodeExpires: toJsDate(data.resetCodeExpires),
      tokenVersion: Number(data.tokenVersion || 0),
      motivationQuestions: data.motivationQuestions,
      motivationCompleted: data.motivationCompleted,
      motivationCompletedDate: toJsDate(data.motivationCompletedDate),
      stats: data.stats ? {
        ...data.stats,
        lastTestAt: toJsDate(data.stats.lastTestAt)
      } : { lastScores: { professional: 0, mikrahot: 0 }, testsTaken: 0, lastTestAt: null, bookletsProgress: { professional: {}, mikrahot: {} } },
      documents: {
        hod: hodDocs,
        interview: interviewDocs
      },
      createdAt: toJsDate(data.createdAt),
      updatedAt: toJsDate(data.updatedAt)
    };
  }
};

// הפיקס המרכזי: מייצאים את המודל כברירת מחדל כדי למנוע את קריסת ה-SyntaxError
export default userConverter;
