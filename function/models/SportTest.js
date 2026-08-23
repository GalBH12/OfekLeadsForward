// =======================================================
// Imports
// =======================================================
// Import Firestore timestamp to handle date conversions properly.
import { Timestamp } from "@google-cloud/firestore";

// Valid genders allowed for the test (Emulates Mongoose Enum)
const ALLOWED_GENDERS = ["זכר", "נקבה"];

// =======================================================
// SportTest Model / Converter
// =======================================================
// Outlines the structure and handles default values & timestamps
// for SportTests when moving data in and out of Firestore.
export const sportTestConverter = {
  toFirestore(test) {
    // Validating the enum value before saving
    const genderValue = ALLOWED_GENDERS.includes(test.gender) ? test.gender : "";

    return {
      userId: test.userId, // Reference to User stored as a standard String ID
      gender: genderValue,
      distance: test.distance, // km (Number)
      time: test.time,         // mm:ss (String)
      pushUps: test.pushUps !== undefined ? test.pushUps : 0, // Default to 0
      passed: Boolean(test.passed),
      // Emulates Mongoose 'default: Date.now' for the date field
      date: test.date ? new Date(test.date) : new Date(),
      createdAt: test.createdAt || new Date(), // Set creation date if new
      updatedAt: new Date()                    // Always update modification date
    };
  },
  fromFirestore(snapshot) {
    const data = snapshot.data();
    return {
      id: snapshot.id, // Includes the document ID
      userId: data.userId,
      gender: data.gender,
      distance: data.distance,
      time: data.time,
      pushUps: data.pushUps,
      passed: Boolean(data.passed),
      // Converts Firestore Timestamps back to standard JS Date objects
      date: data.date instanceof Timestamp ? data.date.toDate() : data.date,
      createdAt: data.createdAt instanceof Timestamp ? data.createdAt.toDate() : data.createdAt,
      updatedAt: data.updatedAt instanceof Timestamp ? data.updatedAt.toDate() : data.updatedAt
    };
  }
};
