import { Schema, model } from "mongoose";

const ImportantMessageSchema = new Schema({
  message: { type: String, required: true },
  updatedAt: { type: Date, default: Date.now }
});

export default model("ImportantMessage", ImportantMessageSchema);