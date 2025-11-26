// server/utils/questionBankLoader.js
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const fsp = fs.promises;

// טוען בנק שאלות לפי שם (name בלי סיומת)
export async function loadQuestionBankByName(name) {
  // 🟢 רשימת תיקיות אפשריות לחיפוש
  const dirCandidates = [
    // 1. הנתיב המוחלט שביקשת
    "C:\\appdev\\WebAppForPhone\\function\\data",

    // 2. אם מריצים את השרת מתיקיית server
    path.resolve(process.cwd(), "src", "data"),

    // 3. יחסית ל־utils → ../src/data
    path.resolve(__dirname, "..", "src", "data"),
  ];

  const candidateFiles = [
    `${name}.json`,
    `${name}.jsonl`,
    `question_bank_${name}.json`,
    `question_bank_${name}.jsonl`,
  ];

  const tryPaths = [];
  for (const d of dirCandidates)
    for (const f of candidateFiles)
      tryPaths.push(path.join(d, f));

  for (const p of tryPaths) {
    try {
      const stat = await fsp.stat(p).catch(() => null);
      if (!stat) continue;

      const txt = await fsp.readFile(p, "utf8");
      const content = txt.trim();

      // JSONL
      if (p.endsWith(".jsonl")) {
        try {
          const lines = content
            .split("\n")
            .map((line) => line.trim())
            .filter((line) => line && !line.startsWith("//"));

          const items = [];
          for (const line of lines) {
            try {
              items.push(JSON.parse(line));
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
            return items;
          }
        } catch (err) {
          console.warn(
            `[question-bank] JSONL parse failed for ${p}:`,
            err.message
          );
          continue;
        }
      }

      // JSON רגיל
      try {
        const parsed = JSON.parse(content);
        return Array.isArray(parsed) ? parsed : [parsed];
      } catch {
        // נמשיך לפולבאקים
      }

      // איברים מופרדים בפסיקים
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
            const recovered = part
              .replace(/^[,\[\]\s]+|[,\[\]\s]+$/g, "")
              .trim();
            items.push(JSON.parse(recovered));
          }
        }

        if (items.length) return items;
      } catch (err) {
        console.warn(
          `[question-bank] splitting parse failed for ${p}:`,
          err.message
        );
      }

      // ניסיון אחרון – לאסוף כל {...}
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
            // דלג
          }
        }
        if (items.length) return items;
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
  throw new Error("question bank not found");
}
