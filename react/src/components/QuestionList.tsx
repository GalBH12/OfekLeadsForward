import type { Question } from "../types.ts";
import QuestionCard from "./QuestionCard";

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