// =======================================================
// Imports
// =======================================================
// Import Schema, model, and Types from mongoose for schema and model creation
import { Schema, model, Types } from "mongoose";

// =======================================================
// MikrahotTest Schema Definition
// =======================================================
// Defines the structure of a MikrahotTest document in MongoDB.
// - userId: Reference to the User who took the test (required, indexed for fast queries).
// - score: The raw score achieved in the test.
// - percent: The percentage score (required).
// - correctCount: Number of correct answers.
// - total: Total number of questions in the test.
// - details: Mixed type for storing additional test details (e.g., answers, breakdown).
// - timestamps: Automatically adds createdAt and updatedAt fields.
const MikrahotTestSchema = new Schema({
  userId: { type: Types.ObjectId, ref: "User", required: true, index: true },
  score: { type: Number },
  percent: { type: Number, required: true },
  correctCount: { type: Number },
  total: { type: Number },
  details: { type: Schema.Types.Mixed },
}, { timestamps: true });

// =======================================================
// MikrahotTest Model Export
// =======================================================
// Exports the MikrahotTest model for use in database operations.
export default model("MikrahotTest", MikrahotTestSchema);