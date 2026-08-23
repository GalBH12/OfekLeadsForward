// server/models/ImportantMessage.js

// =======================================================
// Imports
// =======================================================
// Import Firestore timestamp utility for handling date conversions properly.
import { Timestamp } from "@google-cloud/firestore";

// =======================================================
// Helper Functions for Binary Data (Buffers)
// =======================================================
const toFirestoreBytes = (buffer) => {
  if (!buffer) return null;
  return buffer instanceof Buffer ? buffer : Buffer.from(buffer, "base64");
};

const toNodeBuffer = (binaryData) => {
  if (!binaryData) return null;
  return Buffer.isBuffer(binaryData) ? binaryData : Buffer.from(binaryData);
};

// =======================================================
// ImportantMessage Model / Converter
// =======================================================
// Outlines the structure and handles default values & timestamps
// for ImportantMessages when moving data in and out of Firestore.
export const importantMessageConverter = {
  toFirestore(msg) {
    // Handle image buffer conversion safely using pure Node.js Buffer
    let firestoreImage = null;
    if (msg.image && msg.image.data) {
      firestoreImage = {
        data: toFirestoreBytes(msg.image.data),
        contentType: msg.image.contentType || ""
      };
    }

    return {
      message: msg.message,
      image: firestoreImage,
      imageButtonText: msg.imageButtonText !== undefined ? msg.imageButtonText : "צפה בתמונה",
      pinActive: msg.pinActive !== undefined ? msg.pinActive : false,
      // If pinUntil is provided, ensure it's a valid Date object, else store null
      pinUntil: msg.pinUntil ? new Date(msg.pinUntil) : null,
      unitId: msg.unitId !== undefined ? msg.unitId : null,
      createdAt: msg.createdAt || new Date(), // Set creation date if new
      updatedAt: new Date()                    // Always update modification date
    };
  },
  fromFirestore(snapshot) {
    const data = snapshot.data();
    
    // Convert binary data back to a standard Node.js Buffer when reading
    let jsImage = null;
    if (data.image && data.image.data) {
      jsImage = {
        data: toNodeBuffer(data.image.data),
        contentType: data.image.contentType
      };
    }

    return {
      id: snapshot.id, // Includes the document ID
      message: data.message,
      image: jsImage,
      imageButtonText: data.imageButtonText,
      pinActive: data.pinActive,
      // Converts Firestore Timestamp back to a standard JS Date object
      pinUntil: data.pinUntil instanceof Timestamp ? data.pinUntil.toDate() : data.pinUntil,
      unitId: data.unitId,
      createdAt: data.createdAt instanceof Timestamp ? data.createdAt.toDate() : data.createdAt,
      updatedAt: data.updatedAt instanceof Timestamp ? data.updatedAt.toDate() : data.updatedAt
    };
  }
};

// התיקון: מוסיפים ייצוא דיפולטיבי כדי למנוע את ה-SyntaxError ברחבי האפליקציה
export default importantMessageConverter;