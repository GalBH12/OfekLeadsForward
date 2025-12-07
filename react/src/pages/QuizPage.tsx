/**
 * QuizPage Component
 * -----------------------------------------------------
 * Renders the quiz page for displaying and managing quiz questions.
 * Loads questions from the question bank using a custom hook.
 * Fetches all questions from the API on mount and separates new and incorrect questions.
 * Handles loading and error states for question fetching.
 * Provides a button to refresh the question list.
 * Displays the first question's data as a JSON string for debugging or preview.
 */

import { useEffect, useState } from "react";
import useQuestionBank from "../hooks/useQuestionBank";

interface QuizQuestion {
  id: string;
  question: string;
  choices?: string[];
  answeredCorrectly?: boolean;
  answeredIncorrectly?: boolean;
  [key: string]: any;
}

export default function QuizPage() {
  const { questions: questionList, loading: isLoading, error: errorMessage, refresh: refreshQuestions } = useQuestionBank("question_bank_miktzohi", 30000);
  const [, setAllQuestions] = useState<QuizQuestion[]>([]);

  // Fetches all quiz questions from the API on component mount
  useEffect(() => {
    const fetchAllQuestions = async () => {
      try {
        const token = localStorage.getItem("token");
        const response = await fetch("/api/quiz/questions", {
          headers: {
            Authorization: `Bearer ${token}`,
            "ngrok-skip-browser-warning": "true"
          },
        });

        if (response.ok) {
          const data = await response.json();
          const newQuestions = data.filter((q: QuizQuestion) => !q.answeredCorrectly && !q.answeredIncorrectly);
          const incorrectQuestions = data.filter((q: QuizQuestion) => q.answeredIncorrectly && !q.answeredCorrectly);

          console.log("New Questions:", newQuestions);
          console.log("Incorrect Questions:", incorrectQuestions);

          setAllQuestions(data);
        } else {
          console.error("Failed to fetch questions:", response.status, response.statusText);
        }
      } catch (err) {
        console.error("Error fetching questions:", err);
      }
    };

    fetchAllQuestions();
  }, []);

  if (isLoading) return <div>טוען שאלות…</div>;
  if (errorMessage) return <div>שגיאה: {errorMessage}</div>;
  if (!questionList || questionList.length === 0) return <div>אין שאלות</div>;

  /**
   * Renders the quiz page UI, including refresh button and question preview.
   */
  return (
    <div>
      <div style={{ display: "flex", gap: 8 }}>
        <button onClick={refreshQuestions}>רענן שאלות</button>
      </div>
      <div>{JSON.stringify(questionList[0])}</div>
    </div>
  );
}