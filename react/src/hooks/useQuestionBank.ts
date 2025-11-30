import { useCallback, useEffect, useState } from "react";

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

export default function useQuestionBank(bankName: string, pollIntervalMs?: number) {
  const [questions, setQuestions] = useState<any[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

  useEffect(() => {
    fetchBank();
  }, [fetchBank]);

  useEffect(() => {
    if (!pollIntervalMs || pollIntervalMs <= 0) return;
    const intervalId = setInterval(fetchBank, pollIntervalMs);
    return () => clearInterval(intervalId);
  }, [fetchBank, pollIntervalMs]);

  return { questions, loading, error, refresh: fetchBank };
}