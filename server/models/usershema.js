// models/User.ts
import { Schema, model, Types } from "mongoose";

const UserSchema = new Schema({
  email: { type: String, required: true, unique: true, index: true },
  username: { type: String, required: true, unique: true, index: true },
  passwordHash: { type: String, required: true },
  role: { type: String, enum: ["soldier", "commander", "admin"], default: "soldier", index: true },
  // פרופיל
  displayName: String,
  avatar: {
    data: Buffer,
    contentType: String
  },
  unitId: { type: String },
  rank: { type: String }, // דרגה
  serviceYears: { type: Number }, // ותק
  planningIndex: { type: Number }, // מדד תכנוני
  kaba: { type: Number }, // קבא
  medicalProfile: { type: String }, // פרופיל רפואי
  gender: { type: String, enum: ["זכר", "נקבה"] }, // מין
  //reset password
  resetCode: String,
  resetCodeExpires: Date,
  // motivation questions
  motivationQuestions: {
    question1: { type: String },
    question2: { type: String },
    question3: { type: String },
    question4: { type: String },
    question5: [{ type: String }],
    question6: { type: String },
    question7: { type: String },
    question8: { type: String },
    question9: [{ type: String }],
    question10: [{ type: String }]
  },
  motivationCompleted: { type: Boolean, default: false },
  // statistics for profile display
  stats: {
    lastScores: {
      professional: Number,
      heritage: Number,
      fitness: Number
    },
    testsTaken: { type: Number, default: 0 },
    lastTestAt: Date
  },
  // 👇 UPDATED: Support multiple documents as arrays
  documents: {
    hod: [{
      data: Buffer,
      contentType: String,
      filename: String,
      uploadedAt: { type: Date, default: Date.now },
      uploadedBy: Types.ObjectId
    }],
    interview: [{
      data: Buffer,
      contentType: String,
      filename: String,
      uploadedAt: { type: Date, default: Date.now },
      uploadedBy: Types.ObjectId,
      // commander-entered notes: separate "שימור" and "שיפור"
      note: {
        shimur: String,
        shipur: String,
        authorId: Types.ObjectId,
        createdAt: { type: Date }
      }
    }]
  }
}, { timestamps: true });

export default model("User", UserSchema);