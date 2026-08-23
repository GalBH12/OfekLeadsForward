// =======================================================
// Imports
// =======================================================
// Import Firestore timestamp to handle date conversions properly.
import { Timestamp } from "@google-cloud/firestore";

// =======================================================
// ProfessionalTest Model / Converter
// =======================================================
// Outlines the structure and handles default values & timestamps
// for ProfessionalTests when moving data in and out of Firestore.
export const professionalTestConverter = {
  toFirestore(test) {
    return {
      // Reference to User stored as a standard String ID.
      // (Firestore automatically indexes this field by default)
      userId: test.userId,
      score: test.score !== undefined ? test.score : null,
      percent: test.percent,
      correctCount: test.correctCount !== undefined ? test.correctCount : null,
      total: test.total !== undefined ? test.total : null,
      // details can be any object or array (equivalent to Mongoose Mixed)
      details: test.details !== undefined ? test.details : {},
      createdAt: test.createdAt || new Date(), // Set creation date if new
      updatedAt: new Date()                    // Always update modification date
    };
  },
  fromFirestore(snapshot) {
    const data = snapshot.data();
    return {
      id: snapshot.id, // Includes the document ID
      userId: data.userId,
      score: data.score,
      percent: data.percent,
      correctCount: data.correctCount,
      total: data.total,
      details: data.details,
      // Converts Firestore Timestamp back to a standard JS Date object
      createdAt: data.createdAt instanceof Timestamp ? data.createdAt.toDate() : data.createdAt,
      updatedAt: data.updatedAt instanceof Timestamp ? data.updatedAt.toDate() : data.updatedAt
    };
  }
};