// =======================================================
// Imports
// =======================================================
// Import mongoose for schema and model creation
import mongoose from "mongoose";

// =======================================================
// FeedPost Schema Definition
// =======================================================
// Defines the structure of a FeedPost document in MongoDB.
// - author: Reference to the User who created the post (required).
// - unitId: The unit ID associated with the post (required).
// - imageUrl: URL of the image attached to the post (required).
// - caption: Optional text caption for the post.
// - type: Type of post ("test", "training", "other"), defaults to "other".
// - likesCount: Number of likes the post has received.
// - commentsCount: Number of comments on the post.
// - isDeleted: Indicates if the post is deleted (soft delete).
// - timestamps: Automatically adds createdAt and updatedAt fields.
const feedPostSchema = new mongoose.Schema(
  {
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    unitId: {
      type: String,
      required: true,
    },
    imageUrl: {
      type: String,
      required: true,
    },
    caption: {
      type: String,
      default: "",
    },
    type: {
      type: String,
      enum: ["test", "training", "other"],
      default: "other",
    },
    likesCount: {
      type: Number,
      default: 0,
    },
    commentsCount: {
      type: Number,
      default: 0,
    },
    isDeleted: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

// =======================================================
// FeedPost Model Export
// =======================================================
// Exports the FeedPost model for use in database operations.
export default mongoose.model("FeedPost", feedPostSchema);
