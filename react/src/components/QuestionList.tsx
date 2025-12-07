/**
 * QuestionList Component
 * -----------------------------------------------------
 * Renders a list of questions using the QuestionCard component.
 * Manages answer state for each question and passes selection changes to parent.
 * Supports displaying correct answers if showCorrect is enabled.
 */

import type { Question } from "../types.ts";
import QuestionCard from "./QuestionCard";

/**
 * Props for QuestionList:
 * - questions: Array of Question objects to display.
 * - answers: Record mapping question IDs to selected option IDs.
 * - setAnswer: Callback to update selected answers for a question.
 * - showCorrect: Optional flag to display correct answer badges.
 */
export default function QuestionList({
  questions,
  answers,
  setAnswer,
  showCorrect,
}: {
  questions: Question[];
  answers: Record<string, string[]>;
  setAnswer: (qid: string, ids: string[]) => void;
  showCorrect?: boolean;
}) {
  /**
   * Renders the list of questions in a grid layout.
   * Each question is rendered using the QuestionCard component.
   */
  return (
    <div style={{ display: "grid", gap: 12 }}>
      {questions.map(q => (
        <div key={q.id} className="questionArea">
          <QuestionCard
            question={q}
            selected={answers[q.id] || []}
            onChange={ids => setAnswer(q.id, ids)}
            showCorrect={showCorrect}
          />
        </div>
      ))}
    </div>
  );
}