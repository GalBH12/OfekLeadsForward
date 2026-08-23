// =======================================================
// Imports
// =======================================================
// Import Firestore timestamp to handle date conversions properly.
import { Timestamp } from "@google-cloud/firestore";

// Valid types allowed for the post (Emulates Mongoose Enum)
const ALLOWED_POST_TYPES = ["test", "training", "other"];

// =======================================================
// FeedPost Model / Converter
// =======================================================
// Outlines the structure and handles default values & timestamps
// for FeedPosts when moving data in and out of Firestore.
export const feedPostConverter = {
  toFirestore(post) {
    // Validating the enum value before saving
    const postType = ALLOWED_POST_TYPES.includes(post.type) ? post.type : "other";

    return {
      author: post.author, // Reference to User stored as a String ID
      unitId: post.unitId,
      imageUrl: post.imageUrl,
      caption: post.caption !== undefined ? post.caption : "",
      type: postType,
      likesCount: post.likesCount !== undefined ? post.likesCount : 0,
      commentsCount: post.commentsCount !== undefined ? post.commentsCount : 0,
      isDeleted: post.isDeleted !== undefined ? post.isDeleted : false,
      createdAt: post.createdAt || new Date(), // Set creation date if new
      updatedAt: new Date()                    // Always update modification date
    };
  },
  fromFirestore(snapshot) {
    const data = snapshot.data();
    return {
      id: snapshot.id, // Includes the post's document ID
      author: data.author,
      unitId: data.unitId,
      imageUrl: data.imageUrl,
      caption: data.caption,
      type: data.type,
      likesCount: data.likesCount,
      commentsCount: data.commentsCount,
      isDeleted: data.isDeleted,
      // Converts Firestore Timestamp back to a standard JS Date object
      createdAt: data.createdAt instanceof Timestamp ? data.createdAt.toDate() : data.createdAt,
      updatedAt: data.updatedAt instanceof Timestamp ? data.updatedAt.toDate() : data.updatedAt
    };
  }
};