import type { Question } from "../types.ts";

export function gradeAnswers(questions: Question[], answers: Record<string, string[]>) {
  const total = questions.length;
  let correctCount = 0;
  const perQuestion = 100 / Math.max(1, total);

  const details = questions.map(q => {
    const correctIds = q.options.filter(o => o.is_correct).map(o => o.id).sort();
    const given = (answers[q.id] || []).slice().sort();
    const isCorrect = JSON.stringify(correctIds) === JSON.stringify(given);
    if (isCorrect) correctCount++;
    return { questionId: q.id, isCorrect, correctIds, given };
  });

  const score = Math.round(correctCount * perQuestion * 100) / 100;
  const percent = Math.round((correctCount / Math.max(1, total)) * 10000) / 100;
  return { total, correctCount, score, percent, details };
}