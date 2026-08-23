/**
 * useMikrahotQuestionPool Hook
 * -----------------------------------------------------
 * Provides functionality for loading, resetting, and reporting results for mikrahot quiz questions.
 * Fetches questions from /api/quiz endpoint and manages loading and error states.
 * Supports refreshing the question pool after reporting results or resetting.
 */

import { useState, useEffect, useCallback } from "react";

type Question = {
  id: string;
  prompt: string;
  type?: string;
  options: Array<{ id: string; text: string; is_correct?: boolean }>;
};

export default function useMikrahotQuestionPool() {
  const [questions, setQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Loads questions from /api/quiz endpoint and updates state
  const loadQuestions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const token = localStorage.getItem("token") || localStorage.getItem("authToken") || localStorage.getItem("jwt");

      console.log("🔄 Loading questions from /api/quiz...");

      const res = await fetch("/api/quiz", {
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

  // Loads questions on initial mount
  useEffect(() => {
    loadQuestions();
  }, [loadQuestions]);

  // Reports quiz results and refreshes the question pool
  const reportSetResults = useCallback(
    async (results: Record<string, boolean>) => {
      console.log("📊 Reporting results:", Object.keys(results).length, "questions");
      console.log("🔄 Loading new questions...");

      // Refreshes questions after reporting results
      await loadQuestions();
    },
    [loadQuestions]
  );

  // Resets the question pool and reloads questions
  const resetPool = useCallback(async () => {
    console.log("🔄 Resetting question pool...");
    await loadQuestions();
  }, [loadQuestions]);

  // Returns question pool state and utility functions
  return {
    questions,
    loading,
    error,
    reportSetResults,
    resetPool
  };
}
