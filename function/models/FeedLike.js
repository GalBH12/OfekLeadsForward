// =======================================================
// Imports
// =======================================================
// Import Firestore timestamp to handle date conversions properly.
import { Timestamp } from "@google-cloud/firestore";

// =======================================================
// FeedLike Model / Converter
// =======================================================
// Outlines the structure and handles default values & timestamps
// for FeedLikes when moving data in and out of Firestore.
export const feedLikeConverter = {
  toFirestore(like) {
    return {
      // References are stored as standard Strings (Document IDs)
      post: like.post,
      user: like.user,
      createdAt: like.createdAt || new Date(), // Set creation date if new
      updatedAt: new Date()                       // Always update modification date
    };
  },
  fromFirestore(snapshot) {
    const data = snapshot.data();
    return {
      id: snapshot.id, // Includes the like's document ID
      post: data.post,
      user: data.user,
      // Converts Firestore Timestamp back to a standard JS Date object
      createdAt: data.createdAt instanceof Timestamp ? data.createdAt.toDate() : data.createdAt,
      updatedAt: data.updatedAt instanceof Timestamp ? data.updatedAt.toDate() : data.updatedAt
    };
  }
};