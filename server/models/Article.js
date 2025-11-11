import mongoose from "mongoose";

const articleSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    text: { type: String },
    image: { type: String },
    link: { type: String },
    slot: { type: mongoose.Schema.Types.Mixed, default: 0 },  // Mixed = יכול להיות מספר או string
    articleGroupId: { type: String }
  },
  { timestamps: true }
);

export default mongoose.model("Article", articleSchema);