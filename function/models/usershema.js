// =======================================================
// Imports
// =======================================================
// Import Schema, model, Types from mongoose for schema and model creation
import { Schema, model, Types } from "mongoose";
import mongoose from "mongoose";

// =======================================================
// BookletEntry Sub-Schema Definition
// =======================================================
// Defines the structure for a single booklet entry in user's progress tracking.
// - name: Name of the booklet or chapter.
// - watched: Indicates if the user has watched/read the booklet.
// - quizAnswered: Indicates if the user has answered the quiz for this booklet.
const BookletEntrySchema = new mongoose.Schema(
  {
    name: { type: String, default: "" },
    watched: { type: Boolean, default: false },
    quizAnswered: { type: Boolean, default: false },
  },
  { _id: false }
);

// =======================================================
// User Schema Definition
// =======================================================
// Defines the structure of a User document in MongoDB.
// Includes authentication, profile, progress, motivation, and document fields.
// - email, username, passwordHash: Authentication fields (unique, required).
// - role: User role ("soldier", "commander", "admin").
// - displayName, avatar, unitId, rank, serviceYears, kaba, medicalProfile, gender: Profile fields.
// - resetCode, resetCodeExpires: For password reset functionality.
// - motivationQuestions, motivationCompleted: Motivation form fields and status.
// - stats: Profile statistics, including last scores, tests taken, last test date, and booklet progress.
// - documents: Arrays for holding multiple documents (hod, interview), including file data and metadata.
//   - interview documents include commander notes ("shimur" and "shipur").
// - timestamps: Automatically adds createdAt and updatedAt fields.
const UserSchema = new Schema({
  email: { type: String, required: true, unique: true, index: true },
  username: { type: String, required: true, unique: true, index: true },
  passwordHash: { type: String, required: true },
  role: { type: String, enum: ["soldier", "commander", "admin"], default: "soldier", index: true },
  // Profile fields
  displayName: String,
  avatar: {
    data: Buffer,
    contentType: String
  },
  unitId: { type: String },
  rank: { type: String },
  serviceYears: { type: Number },
  planningIndex: { type: Number },
  kaba: { type: Number },
  medicalProfile: { type: String },
  gender: { type: String, enum: ["זכר", "נקבה"] },
  // Password reset fields
  resetCode: String,
  resetCodeExpires: Date,
  // Motivation form fields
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
  // Profile statistics
  stats: {
    lastScores: {
      professional: { type: Number, default: 0 },
      mikrahot: { type: Number, default: 0 },
    },
    testsTaken: { type: Number, default: 0 },
    lastTestAt: { type: Date },
    // Booklet progress tracking (maps episodeId to BookletEntry)
    bookletsProgress: {
      professional: { type: mongoose.Schema.Types.Mixed, default: {} },
      mikrahot: { type: mongoose.Schema.Types.Mixed, default: {} },
    },
  },
  // Documents arrays for multiple uploads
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
      // Commander notes for interview documents
      note: {
        shimur: String,
        shipur: String,
        authorId: Types.ObjectId,
        createdAt: { type: Date }
      }
    }]
  }
}, { timestamps: true, strict: true });

// =======================================================
// User Model Export
// =======================================================
// Exports the User model for use in database operations.
export default model("User", UserSchema);