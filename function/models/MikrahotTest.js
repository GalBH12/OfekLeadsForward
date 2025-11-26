import { Schema, model, Types } from "mongoose";

const MikrahotTestSchema = new Schema({
  userId: { type: Types.ObjectId, ref: "User", required: true, index: true },
  score: { type: Number },
  percent: { type: Number, required: true },
  correctCount: { type: Number },
  total: { type: Number },
  details: { type: Schema.Types.Mixed },
}, { timestamps: true });

export default model("MikrahotTest", MikrahotTestSchema);