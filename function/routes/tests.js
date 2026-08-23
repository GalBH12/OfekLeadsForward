import express from "express";
import { FieldValue } from "@google-cloud/firestore";
import authMiddleware from "../Middleware/auth.js";
import { db } from "../config/db.js";
import { professionalTestConverter } from "../models/ProfessionalTest.js";
import { mikrahotTestConverter } from "../models/MikrahotTest.js";
import { loadQuestionBankByName } from "../utils/questionBankLoader.js";

const router = express.Router();
const users = db.collection("users");
const professionalTests = db.collection("professionalTests").withConverter(professionalTestConverter);
const mikrahotTests = db.collection("mikrahotTests").withConverter(mikrahotTestConverter);

const newestFirst = (items) => items.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));

async function canReadUser(requester, targetUserId) {
  if (String(requester.userId) === String(targetUserId) || requester.role === "admin") return true;
  if (requester.role !== "commander") return false;
  const [commander, target] = await Promise.all([
    users.doc(String(requester.userId)).get(),
    users.doc(String(targetUserId)).get(),
  ]);
  return commander.exists && target.exists && commander.data().unitId &&
    String(commander.data().unitId) === String(target.data().unitId);
}

function validatePayload(body) {
  if (!Array.isArray(body?.details) || body.details.length < 1 || body.details.length > 50) return "Invalid details";
  const ids = body.details.map((detail) => String(detail?.qid || ""));
  if (ids.some((id) => !id) || new Set(ids).size !== ids.length) return "Invalid question IDs";
  if (body.details.some((detail) => !Array.isArray(detail.givenIds) || detail.givenIds.length > 10)) return "Invalid answers";
  return null;
}

async function gradeSubmission(category, submittedDetails) {
  const bankName = category === "professional" ? "miktzohi" : "mikrahot";
  const bank = await loadQuestionBankByName(bankName);
  const questions = new Map(bank.map((question) => [String(question.id || question._id), question]));
  let correctCount = 0;
  const details = submittedDetails.map((submitted) => {
    const question = questions.get(String(submitted.qid));
    if (!question) throw new Error("Unknown question");
    const validOptionIds = new Set((question.options || []).map((option) => String(option.id)));
    const givenIds = [...new Set(submitted.givenIds.map(String))].filter((id) => validOptionIds.has(id)).sort();
    const correctOptions = (question.options || []).filter((option) => option.is_correct);
    const correctIds = correctOptions.map((option) => String(option.id)).sort();
    const isCorrect = givenIds.length === correctIds.length && givenIds.every((id, index) => id === correctIds[index]);
    if (isCorrect) correctCount += 1;
    return {
      qid: String(submitted.qid),
      prompt: question.prompt,
      givenIds,
      correctIds,
      givenTexts: (question.options || []).filter((option) => givenIds.includes(String(option.id))).map((option) => option.text),
      correctTexts: correctOptions.map((option) => option.text),
      isCorrect,
    };
  });
  const total = details.length;
  return { details, total, correctCount, percent: Math.round((correctCount / total) * 100) };
}

async function updateStats(userId, category, percent) {
  await users.doc(String(userId)).update({
    [`stats.lastScores.${category}`]: percent,
    "stats.testsTaken": FieldValue.increment(1),
    "stats.lastTestAt": new Date(),
    updatedAt: new Date(),
  }).catch(async () => {
    const ref = users.doc(String(userId));
    const snapshot = await ref.get();
    if (!snapshot.exists) return;
    const count = Number(snapshot.data().stats?.testsTaken || 0);
    await ref.update({
      [`stats.lastScores.${category}`]: percent,
      "stats.testsTaken": count + 1,
      "stats.lastTestAt": new Date(),
      updatedAt: new Date(),
    });
  });
}

function registerTestRoutes(path, collection, category) {
  router.post(path, authMiddleware, async (req, res) => {
    try {
      const validationError = validatePayload(req.body);
      if (validationError) return res.status(400).json({ error: validationError });
      const graded = await gradeSubmission(category, req.body.details);
      const data = {
        userId: String(req.user.userId),
        score: graded.percent,
        percent: graded.percent,
        correctCount: graded.correctCount,
        total: graded.total,
        details: graded.details,
        createdAt: new Date(),
      };
      const ref = await collection.add(data);
      await updateStats(req.user.userId, category, data.percent).catch((error) =>
        console.warn("Test saved but stats update failed:", error)
      );
      const saved = (await ref.get()).data();
      return res.status(201).json({ ...saved, id: ref.id, _id: ref.id });
    } catch (error) {
      console.error(`Save ${category} test failed:`, error);
      return res.status(500).json({ error: "Failed to save test" });
    }
  });

  router.get(path, authMiddleware, async (req, res) => {
    try {
      let targetUserId = null;
      if (req.query.mine === "1" || req.query.mine === "true") targetUserId = req.user.userId;
      else if (req.query.userId) targetUserId = String(req.query.userId);
      else if (req.user.role !== "admin") targetUserId = req.user.userId;

      if (targetUserId && !(await canReadUser(req.user, targetUserId))) {
        return res.status(403).json({ error: "Unauthorized" });
      }
      const snapshot = targetUserId
        ? await collection.where("userId", "==", String(targetUserId)).get()
        : await collection.limit(200).get();
      return res.json(newestFirst(snapshot.docs.map((doc) => ({ ...doc.data(), id: doc.id, _id: doc.id }))));
    } catch (error) {
      console.error(`Load ${category} tests failed:`, error);
      return res.status(500).json({ error: "Failed to load tests" });
    }
  });

  router.get(`${path}/:id`, authMiddleware, async (req, res) => {
    try {
      const snapshot = await collection.doc(req.params.id).get();
      if (!snapshot.exists) return res.status(404).json({ error: "Not found" });
      const test = snapshot.data();
      if (!(await canReadUser(req.user, test.userId))) return res.status(403).json({ error: "Unauthorized" });
      return res.json({ ...test, id: snapshot.id, _id: snapshot.id });
    } catch (error) {
      console.error(`Load ${category} test failed:`, error);
      return res.status(500).json({ error: "Failed to load test" });
    }
  });
}

registerTestRoutes("/professional-tests", professionalTests, "professional");
registerTestRoutes("/mikrahot-tests", mikrahotTests, "mikrahot");

export default router;
