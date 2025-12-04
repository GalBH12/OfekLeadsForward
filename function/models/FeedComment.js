// function/models/FeedComment.js
import mongoose from "mongoose";

const { Schema } = mongoose;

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

const FeedComment = mongoose.model("FeedComment", feedCommentSchema);

export default FeedComment;