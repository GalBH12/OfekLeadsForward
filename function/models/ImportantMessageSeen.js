// =======================================================
// Imports
// =======================================================
// Import Firestore timestamp to handle date conversions properly.
import { Timestamp } from "@google-cloud/firestore";

// =======================================================
// ImportantMessageSeen Model / Converter
// =======================================================
// Outlines the structure and handles default values & timestamps
// for ImportantMessageSeen when moving data in and out of Firestore.
export const importantMessageSeenConverter = {
  toFirestore(seenRecord) {
    return {
      // References are stored as standard Strings (Document IDs)
      userId: seenRecord.userId,
      messageId: seenRecord.messageId,
      // Emulates Mongoose 'default: Date.now'
      seenAt: seenRecord.seenAt || new Date()
    };
  },
  fromFirestore(snapshot) {
    const data = snapshot.data();
    return {
      id: snapshot.id, // Includes the document ID
      userId: data.userId,
      messageId: data.messageId,
      // Converts Firestore Timestamp back to a standard JS Date object
      seenAt: data.seenAt instanceof Timestamp ? data.seenAt.toDate() : data.seenAt
    };
  }
};