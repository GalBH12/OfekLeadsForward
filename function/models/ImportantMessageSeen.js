import { Schema, model, Types } from "mongoose";

const ImportantMessageSeenSchema = new Schema({
  userId: { type: Types.ObjectId, ref: "User", required: true },
  messageId: { type: Types.ObjectId, ref: "ImportantMessage", required: true },
  seenAt: { type: Date, default: Date.now }
});

export default model("ImportantMessageSeen", ImportantMessageSeenSchema);