import { useCallback, useEffect, useState } from "react";

async function tryFetchPaths(base: string) {
  const candidates = [
    `/api/question-bank/${encodeURIComponent(base)}`,
    `/api/question-bank/${encodeURIComponent(base)}.json`,
    `/api/question-bank/${encodeURIComponent(base)}.jsonl`,
    `/api/question-bank/question_bank_${encodeURIComponent(base)}`,
    `/api/question-bank/question_bank_${encodeURIComponent(base)}.jsonl`,
  ];
  for (const url of candidates) {
    try {
      const res = await fetch(url);
      if (!res.ok) continue;

      // try to parse as JSON array/object first
      try {
        const json = await res.json();
        return json;
      } catch {
        // fallback: try parsing newline-delimited JSON (.jsonl)
        try {
          const txt = await res.text();
          const lines = txt.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
          if (lines.length === 0) return [];
          if (lines.length === 1) {
            // single JSON object line
            return JSON.parse(lines[0]);
          }
          return lines.map(l => JSON.parse(l));
        } catch {
          // parsing failed — continue to next candidate
          continue;
        }
      }
    } catch {
      // try next url
    }
  }
  throw new Error("Failed to load question bank (tried multiple paths)");
}

export default function useQuestionBank(name: string, pollIntervalMs?: number) {
  const [items, setItems] = useState<any[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchBank = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await tryFetchPaths(name);
      setItems(Array.isArray(data) ? data : []);
    } catch (e: any) {
      setError(e?.message ?? "שגיאה בהורדת שאלות");
      setItems(null);
    } finally {
      setLoading(false);
    }
  }, [name]);

  useEffect(() => {
    fetchBank();
  }, [fetchBank]);

  useEffect(() => {
    if (!pollIntervalMs || pollIntervalMs <= 0) return;
    const id = setInterval(fetchBank, pollIntervalMs);
    return () => clearInterval(id);
  }, [fetchBank, pollIntervalMs]);

  return { items, loading, error, refresh: fetchBank };
}