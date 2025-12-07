/**
 * useQuestionBank Hook
 * -----------------------------------------------------
 * Loads a question bank from multiple possible API endpoints.
 * Supports JSON, JSONL, and fallback parsing for various formats.
 * Polls for updates at a configurable interval if pollIntervalMs is provided.
 * Manages loading and error states, and exposes a refresh function.
 */

import { useCallback, useEffect, useState } from "react";

/**
 * Attempts to fetch question bank data from multiple candidate URLs.
 * Tries JSON and JSONL formats, falling back as needed.
 * Returns parsed question data or throws an error if all attempts fail.
 */
async function tryFetchPaths(baseName: string) {
  const candidateUrls = [
    `/api/question-bank/${encodeURIComponent(baseName)}`,
    `/api/question-bank/${encodeURIComponent(baseName)}.json`,
    `/api/question-bank/${encodeURIComponent(baseName)}.jsonl`,
    `/api/question-bank/question_bank_${encodeURIComponent(baseName)}`,
    `/api/question-bank/question_bank_${encodeURIComponent(baseName)}.jsonl`,
  ];
  for (const url of candidateUrls) {
    try {
      const response = await fetch(url);
      if (!response.ok) continue;

      // try to parse as JSON array/object first
      try {
        const jsonData = await response.json();
        return jsonData;
      } catch {
        // fallback: try parsing newline-delimited JSON (.jsonl)
        try {
          const textData = await response.text();
          const lines = textData.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
          if (lines.length === 0) return [];
          if (lines.length === 1) {
            // single JSON object line
            return JSON.parse(lines[0]);
          }
          return lines.map(line => JSON.parse(line));
        } catch {
          continue;
        }
      }
    } catch {
      // try next url
    }
  }
  throw new Error("Failed to load question bank (tried multiple paths)");
}

/**
 * Main useQuestionBank hook.
 * Loads questions from the specified bank name.
 * Supports polling for updates and exposes loading, error, and refresh states.
 */
export default function useQuestionBank(bankName: string, pollIntervalMs?: number) {
  const [questions, setQuestions] = useState<any[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /**
   * Fetches the question bank and updates state.
   * Handles errors and supports refresh.
   */
  const fetchBank = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await tryFetchPaths(bankName);
      setQuestions(Array.isArray(data) ? data : []);
    } catch (fetchError: any) {
      setError(fetchError?.message ?? "שגיאה בהורדת שאלות");
      setQuestions(null);
    } finally {
      setLoading(false);
    }
  }, [bankName]);

  /**
   * Loads questions on initial mount and when bankName changes.
   */
  useEffect(() => {
    fetchBank();
  }, [fetchBank]);

  /**
   * Polls for updates at the specified interval if pollIntervalMs is set.
   */
  useEffect(() => {
    if (!pollIntervalMs || pollIntervalMs <= 0) return;
    const intervalId = setInterval(fetchBank, pollIntervalMs);
    return () => clearInterval(intervalId);
  }, [fetchBank, pollIntervalMs]);

  // Returns question bank state and utility functions
  return { questions, loading, error, refresh: fetchBank };
}