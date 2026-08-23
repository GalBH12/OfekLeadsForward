// server/models/MikrahotTest.js

// Import Firestore timestamp utility for handling date conversions properly.
import { Timestamp } from "@google-cloud/firestore";

// =======================================================
// MikrahotTest Converter Definition
// =======================================================
// Defines the structure and handles default values & timestamps
// for MikrahotTests when moving data in and out of Firestore.
export const mikrahotTestConverter = {
  // פונקציה שמופעלת כשמנסים לשמור או לעדכן מבחן מקראות ב-Firestore
  toFirestore(test) {
    return {
      userId: test.userId ? String(test.userId) : null, // שומר את ה-ID כסטרינג נקי ב-Firestore
      score: test.score !== undefined ? Number(test.score) : null,
      percent: test.percent !== undefined ? Number(test.percent) : 0,
      correctCount: test.correctCount !== undefined ? Number(test.correctCount) : null,
      total: test.total !== undefined ? Number(test.total) : null,
      details: test.details !== undefined ? test.details : null, // שדה גמיש (Mixed)
      createdAt: test.createdAt || new Date(), // תאריך יצירה אוטומטי
      updatedAt: new Date()                    // תאריך עדכון אוטומטי
    };
  },

  // פונקציה שמופעלת כששולפים מבחן מקראות מ-Firestore
  fromFirestore(snapshot, options) {
    const data = snapshot.data(options);

    // המרת הטיפוסים של Firestore (Timestamp) בחזרה ל-Date רגיל של JavaScript
    const createdAt = data.createdAt instanceof Timestamp ? data.createdAt.toDate() : data.createdAt;
    const updatedAt = data.updatedAt instanceof Timestamp ? data.updatedAt.toDate() : data.updatedAt;

    return {
      id: snapshot.id,      // מזהה המסמך ב-Firestore
      _id: snapshot.id,     // תאימות 1:1 לקוד הישן שלכם שמחפש קו תחתון
      userId: data.userId,
      score: data.score,
      percent: data.percent,
      correctCount: data.correctCount,
      total: data.total,
      details: data.details,
      createdAt: createdAt || null,
      updatedAt: updatedAt || null
    };
  }
};

// =======================================================
// MikrahotTest Model Export
// =======================================================
// Exports the converter as default to eliminate any missing export SyntaxError.
export default mikrahotTestConverter;