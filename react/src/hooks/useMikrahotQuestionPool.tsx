import { useState, useEffect, useCallback } from "react";

type Question = {
  id: string;
  prompt: string;
  type?: string;
  options: Array<{ id: string; text: string; is_correct: boolean }>;
};

export default function useMikrahotQuestionPool() {
  const [questions, setQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // 👇 טען שאלות מ-/api/quiz (לא מ-/api/question-bank!)
  const loadQuestions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const token = localStorage.getItem("token") || localStorage.getItem("authToken") || localStorage.getItem("jwt");
      
      console.log("🔄 Loading questions from /api/quiz...");
      
      const res = await fetch("/api/quiz", {  // 👈 השתמש ב-/api/quiz
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          "ngrok-skip-browser-warning": "true"
        }
      });

      if (!res.ok) {
        throw new Error(`Failed to load questions: ${res.status}`);
      }

      const data = await res.json();
      console.log(`✅ Loaded ${data.length} questions from server`);
      
      setQuestions(data);
    } catch (err: any) {
      console.error("❌ Error loading questions:", err);
      setError(err?.message || "Failed to load questions");
      setQuestions([]);
    } finally {
      setLoading(false);
    }
  }, []);

  // טען שאלות בפעם הראשונה
  useEffect(() => {
    loadQuestions();
  }, [loadQuestions]);

  // 👇 כשמדווחים תוצאות, טען שאלות חדשות
  const reportSetResults = useCallback(
    async (results: Record<string, boolean>) => {
      console.log("📊 Reporting results:", Object.keys(results).length, "questions");
      console.log("🔄 Loading new questions...");
      
      // טען שאלות חדשות (השרת ידאג לתת שאלות חדשות + משאלות שטעית בהן)
      await loadQuestions();
    },
    [loadQuestions]
  );

  // 👇 אפס הכל - טען שאלות מחדש
  const resetPool = useCallback(async () => {
    console.log("🔄 Resetting question pool...");
    await loadQuestions();
  }, [loadQuestions]);

  return {
    questions,
    loading,
    error,
    reportSetResults,
    resetPool
  };
}