/**
 * QuestionCard Component
 * -----------------------------------------------------
 * Displays a single question with selectable options.
 * Supports both single and multiple choice questions.
 * Handles selection state and triggers onChange when user selects/deselects options.
 * Optionally displays correct answer badges if showCorrect is enabled.
 */

import type { Question } from "../types.ts";

type Props = {
  question: Question;
  selected: string[];
  onChange: (ids: string[]) => void;
  showCorrect?: boolean;
};

/**
 * Main QuestionCard component.
 * Renders question prompt, options, and handles selection logic.
 */
export default function QuestionCard({ question, selected, onChange, showCorrect }: Props) {
  const multi = question.type === "multiple";

  /**
   * Handles option selection and toggling for single/multiple choice.
   * Updates selected options and calls onChange callback.
   */
  function toggle(id: string) {
    if (multi) {
      if (selected.includes(id)) onChange(selected.filter(x => x !== id));
      else onChange([...selected, id]);
    } else {
      onChange([id]);
    }
  }

  /**
   * Renders the question UI, including prompt, options, and correct answer badges.
   */
  return (
    <div>
      <div style={{ fontWeight: 700, marginBottom: 8 }}>{question.prompt}</div>
      <div>
        {question.options.map(o => {
          const checked = selected.includes(o.id);
          const showCorrectBadge = showCorrect && o.is_correct;
          return (
            <label key={o.id} style={{ display: "block", margin: "8px 0", cursor: "pointer" }}>
              <input
                type={multi ? "checkbox" : "radio"}
                name={question.id}
                checked={checked}
                onChange={() => toggle(o.id)}
                style={{ marginLeft: 8 }}
              />
              <span style={{ marginLeft: 6 }}>{o.text}</span>
              {showCorrectBadge && <span style={{ marginLeft: 8, color: "#1a7f37" }}>✓</span>}
            </label>
          );
        })}
      </div>
    </div>
  );
}