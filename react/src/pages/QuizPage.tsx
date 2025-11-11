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
  const { items: questions, loading, error, refresh } = useQuestionBank("question_bank_miktzohi", 30000);
  const [, setAllQuestions] = useState<QuizQuestion[]>([]);

  useEffect(() => {
    const fetchQuestions = async () => {
      try {
        const token = localStorage.getItem("token");
        const res = await fetch("/api/quiz/questions", {
          headers: {
            Authorization: `Bearer ${token}`,
            "ngrok-skip-browser-warning": "true"
          },
        });

        if (res.ok) {
          const data = await res.json();
          // 1. קבל שאלות חדשות (שעוד לא ענה עליהן)
          const newQuestions = data.filter((q: QuizQuestion) => 
            !q.answeredCorrectly && !q.answeredIncorrectly
          );

          // 2. קבל שאלות שטעה בהן
          const incorrectQuestions = data.filter((q: QuizQuestion) => 
            q.answeredIncorrectly && !q.answeredCorrectly
          );

          console.log("New Questions:", newQuestions);
          console.log("Incorrect Questions:", incorrectQuestions);

          setAllQuestions(data);
        } else {
          console.error("Failed to fetch questions:", res.status, res.statusText);
        }
      } catch (error) {
        console.error("Error fetching questions:", error);
      }
    };

    fetchQuestions();
  }, []);

  if (loading) return <div>טוען שאלות…</div>;
  if (error) return <div>שגיאה: {error}</div>;
  if (!questions || questions.length === 0) return <div>אין שאלות</div>;

  return (
    <div>
      <div style={{ display: "flex", gap: 8 }}>
        <button onClick={refresh}>רענן שאלות</button>
      </div>

      {/* השתמש ב־questions כאן במקום ה‑import הישן */}
      {/* לדוגמה: render first question */}
      <div>{JSON.stringify(questions[0])}</div>
    </div>
  );
}