// =======================================================
// Imports
// =======================================================
// Import Schema, model, and Types from mongoose for schema and model creation
import { Schema, model, Types } from "mongoose";

// =======================================================
// ImportantMessageSeen Schema Definition
// =======================================================
// Defines the structure of an ImportantMessageSeen document in MongoDB.
// - userId: Reference to the User who saw the message (required).
// - messageId: Reference to the ImportantMessage that was seen (required).
// - seenAt: Timestamp of when the message was seen (defaults to current date/time).
const ImportantMessageSeenSchema = new Schema({
  userId: { type: Types.ObjectId, ref: "User", required: true },
  messageId: { type: Types.ObjectId, ref: "ImportantMessage", required: true },
  seenAt: { type: Date, default: Date.now }
});

// =======================================================
// ImportantMessageSeen Model Export
// =======================================================
// Exports the ImportantMessageSeen model for use in database operations.
export default model("ImportantMessageSeen", ImportantMessageSeenSchema);