// server/routes/questionBankRoutes.js
import express from "express";
import path from "path";
import fs from "fs";
import { loadQuestionBankByName } from "../utils/questionBankLoader.js";

// Import the shared Firestore instance and converter
import { db } from "../config/db.js";
import { mikrahotTestConverter } from "../models/MikrahotTest.js";
import authMiddleware from "../Middleware/auth.js";

const router = express.Router();
const fsp = fs.promises;

const mikrahotTestsCollection = db.collection("mikrahotTests").withConverter(mikrahotTestConverter);

function hideAnswers(items) {
  return (items || []).map((question) => ({
    ...question,
    options: (question.options || []).map(({ is_correct: _isCorrect, ...option }) => option),
  }));
}

/**
 * GET /api/question-bank/:name
 * ----------------------------
 */
router.get("/question-bank/:name", authMiddleware, async (req, res) => {
  const name = req.params.name;
  try {
    const items = await loadQuestionBankByName(name);
    return res.json(hideAnswers(items));
  } catch (err) {
    console.error("[question-bank] not found / failed to parse:", err);
    return res.status(404).json({ error: "question bank not found" });
  }
});

/**
 * GET /api/mikrahot-questions
 * ---------------------------
 */
router.get("/mikrahot-questions", authMiddleware, async (req, res) => {
  try {
    const userId = String(req.user.userId);

    // Load all questions from "mikrahot" using the loader
    const allQuestions = await loadQuestionBankByName("mikrahot");
    if (!allQuestions || allQuestions.length === 0) {
      return res.json([]);
    }

    const userTestsSnapshot = await mikrahotTestsCollection.where("userId", "==", userId).get();
    const userTests = userTestsSnapshot.docs.map(doc => doc.data());

    const answeredQuestionIds = new Set();
    const wrongQuestionIds = new Set();

    userTests.forEach((test) => {
      if (test.details && Array.isArray(test.details)) {
        test.details.forEach((d) => {
          const currentQid = d.qid || d.id;
          if (!currentQid) return;
          
          const qid = String(currentQid);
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

    const newQuestions = allQuestions.filter(
      (q) => !answeredQuestionIds.has(String(q.id || q._id))
    );
    let finalQuestions = [...newQuestions].slice(0, 50);

    if (finalQuestions.length < 50 && wrongQuestionIds.size > 0) {
      const needed = 50 - finalQuestions.length;
      let wrongQuestions = allQuestions.filter((q) =>
        wrongQuestionIds.has(String(q.id || q._id))
      );
      wrongQuestions = wrongQuestions.sort(() => Math.random() - 0.5);
      finalQuestions = [
        ...finalQuestions,
        ...wrongQuestions.slice(0, needed),
      ];
    }

    if (finalQuestions.length < 50) {
      const stillNeeded = 50 - finalQuestions.length;
      const alreadyIncludedIds = new Set(
        finalQuestions.map((q) => String(q.id || q._id))
      );
      let remainingQuestions = allQuestions.filter(
        (q) => !alreadyIncludedIds.has(String(q.id || q._id))
      );
      remainingQuestions = remainingQuestions.sort(() => Math.random() - 0.5);
      finalQuestions = [
        ...finalQuestions,
        ...remainingQuestions.slice(0, stillNeeded),
      ];
    }

    const shuffled = finalQuestions.sort(() => Math.random() - 0.5);
    res.json(hideAnswers(shuffled));
  } catch (err) {
    console.error("❌ Error in /api/mikrahot-questions:", err);
    res.status(500).json({ error: "Failed to fetch questions" });
  }
});

/**
 * GET /api/quiz
 * -------------
 */
router.get("/quiz", authMiddleware, async (req, res) => {
  try {
    const userId = String(req.user.userId);
    console.log(`\n📝 GET /api/quiz - User: ${userId}`);

    const allQuestionsFromFile = await loadQuestionBankByName("mikrahot");
    if (!allQuestionsFromFile || allQuestionsFromFile.length === 0) {
      return res.json([]);
    }
    
    const userTestsSnapshot = await mikrahotTestsCollection.where("userId", "==", userId).get();
    const userTests = userTestsSnapshot.docs.map(doc => doc.data());

    const answeredQuestionIds = new Set();
    const wrongQuestionIds = new Set();

    userTests.forEach((test) => {
      if (test.details && Array.isArray(test.details)) {
        test.details.forEach((d) => {
          const currentQid = d.qid || d.id;
          if (!currentQid) return;

          const qid = String(currentQid);
          answeredQuestionIds.add(qid);

          const givenIds = (d.givenIds || []).map(String).sort();
          const correctIds = (d.correctIds || []).map(String).sort();

          const isCorrect =
            givenIds.length === correctIds.length &&
            givenIds.every((id, idx) => id === correctIds[idx]);

          if (!isCorrect) {
            wrongQuestionIds.add(qid);
          }
        });
      }
    });

    const newQuestions = allQuestionsFromFile.filter(
      (q) => !answeredQuestionIds.has(String(q.id || q._id))
    );

    let finalQuestions = [...newQuestions].slice(0, 50);

    if (finalQuestions.length < 50 && wrongQuestionIds.size > 0) {
      const needed = 50 - finalQuestions.length;
      let wrongQuestions = allQuestionsFromFile.filter((q) =>
        wrongQuestionIds.has(String(q.id || q._id))
      );

      wrongQuestions = wrongQuestions.sort(() => Math.random() - 0.5);
      const toAdd = wrongQuestions.slice(0, needed);
      finalQuestions = [...finalQuestions, ...toAdd];
    }

    if (finalQuestions.length < 50) {
      const stillNeeded = 50 - finalQuestions.length;
      const alreadyIncludedIds = new Set(
        finalQuestions.map((q) => String(q.id || q._id))
      );
      let remainingQuestions = allQuestionsFromFile.filter(
        (q) => !alreadyIncludedIds.has(String(q.id || q._id))
      );

      remainingQuestions = remainingQuestions.sort(() => Math.random() - 0.5);
      const toAdd = remainingQuestions.slice(0, stillNeeded);
      finalQuestions = [...finalQuestions, ...toAdd];
    }

    const shuffled = finalQuestions.sort(() => Math.random() - 0.5);
    res.json(hideAnswers(shuffled));
  } catch (err) {
    console.error("❌ Error fetching quiz questions:", err);
    res.status(500).json({ error: "Failed to fetch quiz questions" });
  }
});

/**
 * GET /api/professional-quiz
 * --------------------------
 */
router.get("/professional-quiz", authMiddleware, async (req, res) => {
  try {
    const questions = await loadQuestionBankByName("miktzohi");
    res.json(hideAnswers(questions));
  } catch (err) {
    console.error("Failed to load questions:", err);
    res.status(500).json({ error: "Failed to load questions" });
  }
});

export default router;
