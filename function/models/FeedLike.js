// =======================================================
// Imports
// =======================================================
// Import mongoose for schema and model creation
import mongoose from "mongoose";

// =======================================================
// FeedLike Schema Definition
// =======================================================
// Defines the structure of a FeedLike document in MongoDB.
// - post: Reference to the FeedPost that was liked (required).
// - user: Reference to the User who liked the post (required).
// - timestamps: Automatically adds createdAt and updatedAt fields.
const feedLikeSchema = new mongoose.Schema(
  {
    post: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "FeedPost",
      required: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { timestamps: true }
);

// =======================================================
// Unique Like Index
// =======================================================
// Ensures that each user can only like a specific post once.
// Creates a unique compound index on (post, user).
feedLikeSchema.index({ post: 1, user: 1 }, { unique: true });

// =======================================================
// FeedLike Model Export
// =======================================================
// Exports the FeedLike model for use in database operations.
export default mongoose.model("FeedLike", feedLikeSchema);
