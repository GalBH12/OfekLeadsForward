// server/routes/questionBankRoutes.js
import express from "express";
import path from "path";
import fs from "fs";
import { loadQuestionBankByName } from "../utils/questionBankLoader.js";

import MikrahotTest from "../models/MikrahotTest.js";
import authMiddleware from "../Middleware/auth.js";

const router = express.Router();
const fsp = fs.promises;

/**
 * Question Bank Routes
 * -------------------
 * This file provides API endpoints for serving question banks and quizzes to users.
 * Features include:
 * - Loading question banks from JSON/JSONL files (with support for broken formats).
 * - Serving personalized quizzes based on user answer history.
 * - Serving professional quizzes.
 *
 * Dependencies:
 * - express: For routing and handling HTTP requests.
 * - path, fs: For file system operations.
 * - loadQuestionBankByName: Utility for loading question banks by name.
 * - MikrahotTest: Mongoose model for user test results.
 * - authMiddleware: Middleware for authenticating requests using JWT.
 */

/**
 * GET /api/question-bank/:name
 * ----------------------------
 * Loads a question bank file (JSON/JSONL) by name and returns an array of questions.
 * Returns 404 if the file is not found or cannot be parsed.
 */
router.get("/question-bank/:name", async (req, res) => {
  const name = req.params.name;
  try {
    const items = await loadQuestionBankByName(name);
    return res.json(items);
  } catch (err) {
    console.error("[question-bank] not found / failed to parse:", err);
    return res.status(404).json({ error: "question bank not found" });
  }
});

/**
 * GET /api/mikrahot-questions
 * ---------------------------
 * Returns up to 50 questions from the "mikrahot" question bank for the authenticated user.
 * Selection logic:
 * - Prioritizes new (unanswered) questions.
 * - If fewer than 50, adds questions the user answered incorrectly.
 * - If still fewer than 50, adds random questions from the bank.
 * Uses user answer history from MikrahotTest.
 */
router.get("/mikrahot-questions", authMiddleware, async (req, res) => {
  try {
    const userId = req.user.userId;

    // Load all questions from "mikrahot" using the loader
    const allQuestions = await loadQuestionBankByName("mikrahot");

    const userTests = await MikrahotTest.find({ userId })
      .select("details")
      .lean();

    const answeredQuestionIds = new Set();
    const wrongQuestionIds = new Set();

    userTests.forEach((test) => {
      if (test.details && Array.isArray(test.details)) {
        test.details.forEach((d) => {
          if (!d.qid) return;
          const qid = String(d.qid);
          answeredQuestionIds.add(qid);

          const givenIds = (d.givenIds || []).map(String).sort();
          const correctIds = (d.correctIds || []).map(String).sort();

          const isCorrect =
            givenIds.length === correctIds.length &&
            givenIds.every((id, idx) => id === correctIds[idx]);

          if (!isCorrect) wrongQuestionIds.add(qid);
        });
      }
    });

    // New questions (not answered yet)
    const newQuestions = allQuestions.filter(
      (q) => !answeredQuestionIds.has(String(q.id))
    );
    let finalQuestions = [...newQuestions].slice(0, 50);

    // If less than 50, add questions answered incorrectly
    if (finalQuestions.length < 50 && wrongQuestionIds.size > 0) {
      const needed = 50 - finalQuestions.length;
      let wrongQuestions = allQuestions.filter((q) =>
        wrongQuestionIds.has(String(q.id))
      );
      wrongQuestions = wrongQuestions.sort(() => Math.random() - 0.5);
      finalQuestions = [
        ...finalQuestions,
        ...wrongQuestions.slice(0, needed),
      ];
    }

    // If still less than 50, add random questions from the bank
    if (finalQuestions.length < 50) {
      const stillNeeded = 50 - finalQuestions.length;
      const alreadyIncludedIds = new Set(
        finalQuestions.map((q) => String(q.id))
      );
      let remainingQuestions = allQuestions.filter(
        (q) => !alreadyIncludedIds.has(String(q.id))
      );
      remainingQuestions = remainingQuestions.sort(
        () => Math.random() - 0.5
      );
      finalQuestions = [
        ...finalQuestions,
        ...remainingQuestions.slice(0, stillNeeded),
      ];
    }

    const shuffled = finalQuestions.sort(() => Math.random() - 0.5);
    res.json(shuffled);
  } catch (err) {
    console.error("❌ Error in /api/mikrahot-questions:", err);
    res.status(500).json({ error: "Failed to fetch questions" });
  }
});

/**
 * GET /api/quiz
 * -------------
 * Returns up to 50 questions from the "mikrahot" question bank for the authenticated user.
 * Same logic as /mikrahot-questions, but includes detailed logging for debugging.
 */
router.get("/quiz", authMiddleware, async (req, res) => {
  try {
    const userId = req.user.userId;
    console.log(`\n📝 GET /api/quiz - User: ${userId}`);

    // Use loader to get all questions from "mikrahot"
    const allQuestionsFromFile = await loadQuestionBankByName("mikrahot");
    console.log(
      `   📚 Loaded ${allQuestionsFromFile.length} questions from loader(mikrahot)`
    );

    const userTests = await MikrahotTest.find({ userId })
      .select("details")
      .lean();
    console.log(`   📊 Found ${userTests.length} tests for user`);

    const answeredQuestionIds = new Set();
    const wrongQuestionIds = new Set();

    userTests.forEach((test) => {
      if (test.details && Array.isArray(test.details)) {
        test.details.forEach((d) => {
          if (!d.qid) return;

          const qid = String(d.qid);
          answeredQuestionIds.add(qid);

          const givenIds = (d.givenIds || []).map(String).sort();
          const correctIds = (d.correctIds || []).map(String).sort();

          console.log(
            `      Q ${qid}: given=[${givenIds}], correct=[${correctIds}]`
          );

          const isCorrect =
            givenIds.length === correctIds.length &&
            givenIds.every((id, idx) => id === correctIds[idx]);

          if (!isCorrect) {
            wrongQuestionIds.add(qid);
            console.log(`      ❌ Wrong answer for Q ${qid}`);
          }
        });
      }
    });

    console.log(
      `   📊 Total answered: ${answeredQuestionIds.size} questions`
    );
    console.log(`   ❌ Total wrong: ${wrongQuestionIds.size} questions`);
    console.log(`   ❌ Wrong IDs:`, Array.from(wrongQuestionIds));

    const newQuestions = allQuestionsFromFile.filter(
      (q) => !answeredQuestionIds.has(String(q.id))
    );
    console.log(`   ✨ Found ${newQuestions.length} new (unanswered) questions`);

    let finalQuestions = [...newQuestions].slice(0, 50);
    console.log(`   📝 Starting with ${finalQuestions.length} new questions`);

    if (finalQuestions.length < 50 && wrongQuestionIds.size > 0) {
      const needed = 50 - finalQuestions.length;
      console.log(
        `   ⚠️  Need ${needed} more questions - adding from wrong answers`
      );

      let wrongQuestions = allQuestionsFromFile.filter((q) =>
        wrongQuestionIds.has(String(q.id))
      );
      console.log(
        `   🔍 Found ${wrongQuestions.length} questions with wrong answers`
      );

      wrongQuestions = wrongQuestions.sort(() => Math.random() - 0.5);
      const toAdd = wrongQuestions.slice(0, needed);
      finalQuestions = [...finalQuestions, ...toAdd];
      console.log(`   ✅ Added ${toAdd.length} questions from wrong answers`);
      console.log(`   📝 Now have ${finalQuestions.length} questions total`);
    }

    if (finalQuestions.length < 50) {
      const stillNeeded = 50 - finalQuestions.length;
      console.log(`   ⚠️  Still need ${stillNeeded} more - adding random`);

      const alreadyIncludedIds = new Set(
        finalQuestions.map((q) => String(q.id))
      );
      let remainingQuestions = allQuestionsFromFile.filter(
        (q) => !alreadyIncludedIds.has(String(q.id))
      );
      console.log(
        `   🔍 Found ${remainingQuestions.length} remaining questions`
      );

      remainingQuestions = remainingQuestions.sort(
        () => Math.random() - 0.5
      );
      const toAdd = remainingQuestions.slice(0, stillNeeded);
      finalQuestions = [...finalQuestions, ...toAdd];
    }

    const shuffled = finalQuestions.sort(() => Math.random() - 0.5);
    console.log(`   🎯 Returning ${shuffled.length} questions\n`);
    res.json(shuffled);
  } catch (err) {
    console.error("❌ Error fetching quiz questions:", err);
    res.status(500).json({ error: "Failed to fetch quiz questions" });
  }
});

/**
 * GET /api/professional-quiz
 * --------------------------
 * Loads and returns all questions from the "miktzohi" (professional) question bank.
 */
router.get("/professional-quiz", async (req, res) => {
  try {
    const questions = await loadQuestionBankByName("miktzohi");
    console.log("Loaded professional questions count:", questions.length);
    res.json(questions);
  } catch (err) {
    console.error("Failed to load questions:", err);
    res.status(500).json({ error: "Failed to load questions" });
  }
});

export default router;
