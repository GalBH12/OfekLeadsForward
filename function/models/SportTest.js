// =======================================================
// Imports
// =======================================================
// Import Schema, model, and Types from mongoose for schema and model creation
import { Schema, model, Types } from "mongoose";

// =======================================================
// SportTest Schema Definition
// =======================================================
// Defines the structure of a SportTest document in MongoDB.
// - userId: Reference to the User who took the test (required).
// - gender: Gender of the user ("זכר" or "נקבה", required).
// - distance: Distance covered in the test (in kilometers, required).
// - time: Time taken to complete the test (format mm:ss, required).
// - pushUps: Number of push-ups performed (default: 0).
// - date: Date when the test was taken (defaults to current date/time).
// - timestamps: Automatically adds createdAt and updatedAt fields.
const SportTestSchema = new Schema(
  {
    userId: { type: Types.ObjectId, ref: "User", required: true },
    gender: { type: String, enum: ["זכר", "נקבה"], required: true },
    distance: { type: Number, required: true }, // km
    time: { type: String, required: true },     // mm:ss
    pushUps: { type: Number, default: 0 },
    date: { type: Date, default: Date.now }
  },
  { timestamps: true }
);

// =======================================================
// SportTest Model Export
// =======================================================
// Exports the SportTest model for use in database operations.
export default model("SportTest", SportTestSchema);