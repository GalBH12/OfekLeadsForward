import { Schema, model, Types } from "mongoose";

// A single test result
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

export default model("SportTest", SportTestSchema);