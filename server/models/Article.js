import mongoose from "mongoose";

const ArticleSchema = new mongoose.Schema({
  title: { type: String, required: true },
  text: { type: String, default: "" },
  image: { type: String, required: true },
  link: { type: String, required: true },
  slot: { type: Number, default: 0 }
}, { timestamps: true });

export default mongoose.model("Article", ArticleSchema);