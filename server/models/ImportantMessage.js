import { Schema, model } from "mongoose";

const ImportantMessageSchema = new Schema({
  message: { type: String, required: true }
}, { timestamps: true }); // adds createdAt and updatedAt

export default model("ImportantMessage", ImportantMessageSchema);