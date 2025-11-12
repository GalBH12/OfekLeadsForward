import { Schema, model } from "mongoose";

const ImportantMessageSchema = new Schema({
  message: { type: String, required: true },
  image: {
    data: Buffer,
    contentType: String
  },
  imageButtonText: { type: String, default: "צפה בתמונה" }  // 👈 הוסף שדה
}, { timestamps: true });

export default model("ImportantMessage", ImportantMessageSchema);