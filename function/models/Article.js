// =======================================================
// Imports
// =======================================================
// Import mongoose for schema and model creation
import mongoose from "mongoose";

// =======================================================
// Article Schema Definition
// =======================================================
// Defines the structure of an Article document in MongoDB.
// - title: The article's title (required).
// - text: The main content of the article.
// - image: Optional image URL or base64 string.
// - link: Optional external link related to the article.
// - slot: Flexible field (number or string) for ordering or grouping.
// - articleGroupId: Optional group identifier for categorizing articles.
// - timestamps: Automatically adds createdAt and updatedAt fields.
const articleSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    text: { type: String },
    image: { type: String },
    link: { type: String },
    slot: { type: mongoose.Schema.Types.Mixed, default: 0 },  // Mixed = can be number or string
    articleGroupId: { type: String }
  },
  { timestamps: true }
);

// =======================================================
// Article Model Export
// =======================================================
// Exports the Article model for use in database operations.
export default mongoose.model("Article", articleSchema);