// =======================================================
// Imports
// =======================================================
// Import Schema, model, and Types from mongoose for schema and model creation
import { Schema, model, Types } from "mongoose";

// =======================================================
// ProfessionalTest Schema Definition
// =======================================================
// Defines the structure of a ProfessionalTest document in MongoDB.
// - userId: Reference to the User who took the test (required, indexed for fast queries).
// - score: The raw score achieved in the test.
// - percent: The percentage score (required).
// - correctCount: Number of correct answers.
// - total: Total number of questions in the test.
// - details: Mixed type for storing additional test details (e.g., answers, breakdown).
// - timestamps: Automatically adds createdAt and updatedAt fields.
const ProfessionalTestSchema = new Schema({
  userId: { type: Types.ObjectId, ref: "User", required: true, index: true },
  score: { type: Number },
  percent: { type: Number, required: true },
  correctCount: { type: Number },
  total: { type: Number },
  details: { type: Schema.Types.Mixed },
}, { timestamps: true });

// =======================================================
// ProfessionalTest Model Export
// =======================================================
// Exports the ProfessionalTest model for use in database operations.
export default model("ProfessionalTest", ProfessionalTestSchema);