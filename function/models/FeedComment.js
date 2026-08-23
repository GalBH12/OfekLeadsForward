// =======================================================
// Imports
// =======================================================
// Import Firestore timestamp to handle date conversions properly.
import { Timestamp } from "@google-cloud/firestore";

// =======================================================
// FeedComment Model / Converter
// =======================================================
// Outlines the structure and handles default values & timestamps
// for FeedComments when moving data in and out of Firestore.
export const feedCommentConverter = {
  toFirestore(comment) {
    return {
      // In Firestore, ObjectIds are represented as standard Strings (Document IDs)
      post: comment.post, 
      author: comment.author,
      text: comment.text ? comment.text.trim() : "", // Emulates Mongoose 'trim: true'
      isDeleted: comment.isDeleted !== undefined ? comment.isDeleted : false, // Default to false
      createdAt: comment.createdAt || new Date(), // Set creation date if new
      updatedAt: new Date()                       // Always update modification date
    };
  },
  fromFirestore(snapshot) {
    const data = snapshot.data();
    return {
      id: snapshot.id, // Includes the comment's document ID
      post: data.post,
      author: data.author,
      text: data.text,
      isDeleted: data.isDeleted,
      // Converts Firestore Timestamp back to a standard JS Date object
      createdAt: data.createdAt instanceof Timestamp ? data.createdAt.toDate() : data.createdAt,
      updatedAt: data.updatedAt instanceof Timestamp ? data.updatedAt.toDate() : data.updatedAt
    };
  }
};