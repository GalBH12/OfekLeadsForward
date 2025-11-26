// server/routes/questionBankRoutes.js
import express from "express";
import path from "path";
import fs from "fs";

import MikrahotTest from "../models/MikrahotTest.js";
import authMiddleware from "../Middleware/auth.js";

const router = express.Router();
const fsp = fs.promises;

// 🟢 תיקייה מוחלטת שבה נמצאים כל קבצי בנקי השאלות
const QUESTIONS_DIR = "C:\\appdev\\WebAppForPhone\\function\\data";

/* =========================================================
   GET /api/question-bank/:name
   טוען קובץ JSON / JSONL (גם כשיש פורמט שבור) ומחזיר מערך שאלות
   ========================================================= */
router.get("/question-bank/:name", async (req, res) => {
  const name = req.params.name;

  const candidateFiles = [
    `${name}.json`,
    `${name}.jsonl`,
    `question_bank_${name}.json`,
    `question_bank_${name}.jsonl`,
  ];

  const tryPaths = candidateFiles.map((f) => path.join(QUESTIONS_DIR, f));

  for (const p of tryPaths) {
    try {
      const stat = await fsp.stat(p).catch(() => null);
      if (!stat) continue;

      const txt = await fsp.readFile(p, "utf8");
      const content = txt.trim();

      // 1) JSONL – כל שורה היא אובייקט JSON
      if (p.endsWith(".jsonl")) {
        try {
          const lines = content
            .split("\n")
            .map((line) => line.trim())
            .filter((line) => line && !line.startsWith("//"));

          const items = [];
          for (const line of lines) {
            try {
              const obj = JSON.parse(line);
              items.push(obj);
            } catch (err) {
              console.warn(
                "[question-bank] Failed to parse JSONL line:",
                line.substring(0, 80)
              );
            }
          }

          if (items.length > 0) {
            console.log(
              `[question-bank] ✅ Loaded ${items.length} items from JSONL: ${p}`
            );
            return res.json(items);
          }
        } catch (err) {
          console.warn(
            `[question-bank] JSONL parse failed for ${p}:`,
            err.message
          );
          // ננסה פורמטים אחרים
        }
      }

      // 2) ניסיון רגיל כ־JSON מלא
      try {
        const parsed = JSON.parse(content);
        return res.json(Array.isArray(parsed) ? parsed : [parsed]);
      } catch {
        // לא JSON תקין, נעבור לפורמטים "שבורים"
      }

      // 3) אוסף של אובייקטים עם פסיקים – ננקה ונפצל
      try {
        let working = content;

        if (working.startsWith("[")) working = working.replace(/^\s*\[/, "");
        if (working.endsWith("]")) working = working.replace(/\]\s*$/, "");

        working = working.replace(/}\s*,\s*{/g, "}@@@{");

        const parts = working
          .split("@@@")
          .map((s) => s.trim())
          .filter(Boolean)
          .map((s) =>
            s
              .replace(/^[,\[\]]+/, "")
              .replace(/[,\[\]]+$/, "")
              .trim()
          )
          .filter(Boolean);

        const items = [];
        for (const part of parts) {
          try {
            items.push(JSON.parse(part));
          } catch (e) {
            const recovered = part.replace(/^[,\[\]\s]+|[,\[\]\s]+$/g, "");
            try {
              items.push(JSON.parse(recovered));
            } catch (ee) {
              console.warn(
                `[question-bank] failed to parse part from ${p}:`,
                ee.message
              );
              throw ee;
            }
          }
        }

        if (items.length) {
          return res.json(items);
        }
      } catch (err) {
        console.warn(
          `[question-bank] splitting parse failed for ${p}:`,
          err.message
        );
      }

      // 4) מוצא את כל ה"אובייקטים" {...} בתוכן
      try {
        const objMatches = [];
        let buf = "";
        let depth = 0;
        for (let i = 0; i < content.length; i++) {
          const ch = content[i];
          if (ch === "{") {
            depth++;
            buf += ch;
          } else if (ch === "}") {
            buf += ch;
            depth--;
            if (depth === 0) {
              objMatches.push(buf);
              buf = "";
            }
          } else {
            if (depth > 0) buf += ch;
          }
        }
        const items = [];
        for (const m of objMatches) {
          try {
            items.push(JSON.parse(m));
          } catch {
            // נמשיך הלאה
          }
        }
        if (items.length) {
          return res.json(items);
        }
      } catch (err) {
        console.warn(
          `[question-bank] recovery parse failed for ${p}:`,
          err.message
        );
      }
    } catch (err) {
      console.warn(
        `[question-bank] access error ${p}:`,
        err.message || err
      );
      continue;
    }
  }

  console.error("[question-bank] not found / failed to parse. tried:", tryPaths);
  return res
    .status(404)
    .json({ error: "question bank not found", tried: tryPaths });
});

/* =========================================================
   GET /api/mikrahot-questions
   מחזיר 50 שאלות ממקראות ל-user מחובר (ע״פ היסטוריית תשובות)
   ========================================================= */
router.get("/mikrahot-questions", authMiddleware, async (req, res) => {
  try {
    const userId = req.user.userId;

    const jsonlPath = path.join(
      QUESTIONS_DIR,
      "question_bank_mikrahot.jsonl"
    );
    const fileContent = await fsp.readFile(jsonlPath, "utf8");

    const lines = fileContent
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith("//"));

    const allQuestions = [];
    for (const line of lines) {
      try {
        allQuestions.push(JSON.parse(line));
      } catch (err) {
        console.warn("Failed to parse line:", line.substring(0, 80));
      }
    }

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

    // שאלות חדשות
    const newQuestions = allQuestions.filter(
      (q) => !answeredQuestionIds.has(String(q.id))
    );
    let finalQuestions = [...newQuestions].slice(0, 50);

    // אם חסר – שאלות שטעו בהן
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

    // אם עדיין חסר – רנדומלי מהמאגר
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

/* =========================================================
   GET /api/quiz
   אותה לוגיקה כמו mikrahot-questions, עם לוגים יותר מפורטים
   ========================================================= */
router.get("/quiz", authMiddleware, async (req, res) => {
  try {
    const userId = req.user.userId;
    console.log(`\n📝 GET /api/quiz - User: ${userId}`);

    const jsonlPath = path.join(
      QUESTIONS_DIR,
      "question_bank_mikrahot.jsonl"
    );
    let allQuestionsFromFile = [];

    try {
      console.log(`   📂 Loading from: ${jsonlPath}`);
      const fileContent = await fsp.readFile(jsonlPath, "utf8");

      const lines = fileContent
        .split("\n")
        .map((line) => line.trim())
        .filter((line) => line && !line.startsWith("//"));

      console.log(`   📊 Found ${lines.length} non-empty lines`);

      for (const line of lines) {
        try {
          const question = JSON.parse(line);
          allQuestionsFromFile.push(question);
        } catch (err) {
          console.error(
            "   ⚠️  Failed to parse line:",
            line.substring(0, 80),
            err.message
          );
        }
      }
      console.log(
        `   📚 Loaded ${allQuestionsFromFile.length} questions from JSONL file`
      );
    } catch (err) {
      console.error("   ❌ Failed to load questions file:", err.message);
      return res.status(500).json({ error: "Failed to load questions" });
    }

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

/* =========================================================
   GET /api/professional-quiz
   חידון מקצועי – טען JSONL והחזר את כל השאלות
   ========================================================= */
router.get("/professional-quiz", async (req, res) => {
  const filePath = path.join(
    QUESTIONS_DIR,
    "question_bank_miktzohi.jsonl"
  );

  try {
    const content = await fs.promises.readFile(filePath, "utf8");
    const questions = content
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith("//"))
      .map((line) => {
        try {
          return JSON.parse(line);
        } catch (err) {
          console.warn("Failed to parse line:", line);
          return null;
        }
      })
      .filter(Boolean);

    console.log("Loaded questions count:", questions.length);
    res.json(questions);
  } catch (err) {
    console.error("Failed to load questions:", err);
    res.status(500).json({ error: "Failed to load questions" });
  }
});

export default router;
