import { Schema, model } from "mongoose";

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

export default model("ImportantMessage", ImportantMessageSchema);