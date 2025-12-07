// =======================================================
// Imports
// =======================================================
// Import Schema and model from mongoose for schema and model creation
import { Schema, model } from "mongoose";

// =======================================================
// ImportantMessage Schema Definition
// =======================================================
// Defines the structure of an ImportantMessage document in MongoDB.
// - message: The main message text (required).
// - image: Optional image data and content type.
// - imageButtonText: Text for the button to view the image (default: "צפה בתמונה").
// - pinActive: Indicates if the message is pinned (default: false).
// - pinUntil: Date until which the message remains pinned (default: null).
// - unitId: Optional unit identifier for targeting specific units (default: null).
// - timestamps: Automatically adds createdAt and updatedAt fields.
const ImportantMessageSchema = new Schema({
  message: { type: String, required: true },
  image: {
    data: Buffer,
    contentType: String
  },
  imageButtonText: { type: String, default: "צפה בתמונה" },
  pinActive: { type: Boolean, default: false },
  pinUntil: { type: Date, default: null },
  unitId: { type: String, default: null },
}, { timestamps: true });

// =======================================================
// ImportantMessage Model Export
// =======================================================
// Exports the ImportantMessage model for use in database operations.
export default model("ImportantMessage", ImportantMessageSchema);