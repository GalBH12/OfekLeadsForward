import { Schema, model, Types } from "mongoose";

const ProfessionalTestSchema = new Schema({
  userId: { type: Types.ObjectId, ref: "User", required: true, index: true },
  score: { type: Number },        // raw points/score if any
  percent: { type: Number, required: true },
  correctCount: { type: Number },
  total: { type: Number },
  details: { type: Schema.Types.Mixed }, // optional per-question details
}, { timestamps: true });

export default model("ProfessionalTest", ProfessionalTestSchema);