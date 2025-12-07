// =======================================================
// Imports
// =======================================================
// Import mongoose for schema and model creation
import mongoose from "mongoose";

const { Schema } = mongoose;

// =======================================================
// FeedComment Schema Definition
// =======================================================
// Defines the structure of a FeedComment document in MongoDB.
// - post: Reference to the FeedPost this comment belongs to (required).
// - author: Reference to the User who wrote the comment (required).
// - text: The comment content (required, trimmed).
// - isDeleted: Indicates if the comment is deleted (soft delete).
// - timestamps: Automatically adds createdAt and updatedAt fields.
const feedCommentSchema = new Schema(
  {
    post: {
      type: Schema.Types.ObjectId,
      ref: "FeedPost",
      required: true,
    },
    author: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    text: {
      type: String,
      required: true,
      trim: true,
    },
    isDeleted: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true
  }
);

// =======================================================
// FeedComment Model Export
// =======================================================
// Exports the FeedComment model for use in database operations.
const FeedComment = mongoose.model("FeedComment", feedCommentSchema);

export default FeedComment;