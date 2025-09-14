// models/User.ts
import { Schema, model, Types } from "mongoose";
import { string } from "yup";


const UserSchema = new Schema({
  email: { type: String, required: true, unique: true, index: true },
  username: { type: String, required: true, unique: true, index: true },
  passwordHash: { type: String, required: true },
  role: { type: String, enum: ["soldier", "commander", "admin"], default: "soldier", index: true },
  // פרופיל
  displayName: String,
  avatar: { data: Buffer, contentType: String },
  unitId: { type: String },
  rank: { type: String }, // דרגה
  serviceYears: { type: Number }, // ותק
  planningIndex: { type: Number }, // מדד תכנוני
  kaba: { type: Number }, // קבא
  medicalProfile: { type: String }, // פרופיל רפואי
  gender: { type: String, enum: ["זכר", "נקבה", "אחר"] }, // מין
  //reset password
  resetCode: String,
  resetCodeExpires: Date,
  // מוטיבציה
  motivation: {
    status: { type: String, enum: ["low", "medium", "high"], default: "medium" },
    lastSurveyResponseId: { type: Types.ObjectId, ref: "MotivationResponse" },
    score: { type: Number, default: 0 } // ציון מחושב מהשאלון
  },
  // סטטיסטיקות בסיסיות לתצוגת פרופיל
  stats: {
    lastScores: {
      professional: Number,
      heritage: Number,
      fitness: Number
    },
    testsTaken: { type: Number, default: 0 },
    lastTestAt: Date
  },
  createdAt: { type: Date, default: Date.now }
}, { timestamps: true });

export default model("User", UserSchema);