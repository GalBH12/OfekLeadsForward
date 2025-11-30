import type { Question } from "../types.ts";

export function gradeAnswers(questions: Question[], answers: Record<string, string[]>) {
  const totalQuestions = questions.length;
  let correctAnswersCount = 0;
  const pointsPerQuestion = 100 / Math.max(1, totalQuestions);

  const details = questions.map(question => {
    const correctOptionIds = question.options.filter(option => option.is_correct).map(option => option.id).sort();
    const givenAnswers = (answers[question.id] || []).slice().sort();
    const isCorrect = JSON.stringify(correctOptionIds) === JSON.stringify(givenAnswers);
    if (isCorrect) correctAnswersCount++;
    return { questionId: question.id, isCorrect, correctIds: correctOptionIds, given: givenAnswers };
  });

  const score = Math.round(correctAnswersCount * pointsPerQuestion * 100) / 100;
  const percent = Math.round((correctAnswersCount / Math.max(1, totalQuestions)) * 10000) / 100;
  return { total: totalQuestions, correctCount: correctAnswersCount, score, percent, details };
}