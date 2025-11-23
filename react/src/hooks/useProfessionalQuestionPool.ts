import { useState, useMemo, useCallback, useEffect } from "react";
import type { Question } from "../types";

const MAX_QUESTIONS = 40;

type PoolState = {
  unused: string[];
  wrong: string[];
  correct: string[];
  currentRound: number;
};

function shuffleArray<T>(arr: T[]): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export default function useProfessionalQuestionPool() {
  const [rawQuestions, setRawQuestions] = useState<Question[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [poolState, setPoolState] = useState<PoolState>({
    unused: [],
    wrong: [],
    correct: [],
    currentRound: 0,
  });

  const loadQuestions = useCallback(async () => {
    setLoading(true);
    setError(null);

    const candidates = [
      "/api/professional-quiz",
      "/api/question-bank/miktzohi",
      "/api/question-bank/miktzohi.json",
      "/api/question-bank/miktzohi.jsonl",
      "/api/question-bank/question_bank_miktzohi",
      "/api/question-bank/question_bank_miktzohi.jsonl",
    ];

    let data = null;
    let lastError = null;
    const token = localStorage.getItem("token");

    for (const url of candidates) {
      try {
        const res = await fetch(url, {
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          }
        });
        if (res.ok) {
          data = await res.json();
          break;
        } else {
          lastError = `Failed to load questions: ${res.status}`;
        }
      } catch (err: any) {
        lastError = err?.message || "Failed to load questions";
      }
    }

    if (data) {
      setRawQuestions(data);
    } else {
      setError(lastError || "Failed to load questions");
      setRawQuestions([]);
    }
    setLoading(false);
  }, []);

  // אתחל unused אם ריק ויש שאלות
  useEffect(() => {
    if (!rawQuestions?.length) return;
    if (poolState.unused.length > 0) return;

    const allIds = rawQuestions.map(q => String(q.id));
    const shuffled = shuffleArray(allIds);
    setPoolState(prev => ({ ...prev, unused: shuffled, currentRound: 1 }));
  }, [rawQuestions, poolState.unused.length]);

  // בנה סט נוכחי של שאלות
  const currentSet = useMemo(() => {
    if (!rawQuestions?.length) return [];

    const qMap = new Map(rawQuestions.map(q => [String(q.id), q]));
    let selected: string[] = [];

    if (poolState.currentRound === 1 || poolState.unused.length > 0) {
      selected = poolState.unused.slice(0, MAX_QUESTIONS);
    } else {
      selected = [...poolState.wrong];
      if (selected.length < MAX_QUESTIONS) {
        const needed = MAX_QUESTIONS - selected.length;
        const shuffledCorrect = shuffleArray(poolState.correct);
        selected.push(...shuffledCorrect.slice(0, needed));
      }
      selected = shuffleArray(selected).slice(0, MAX_QUESTIONS);
    }

    return selected
      .map(id => qMap.get(id))
      .filter((q): q is Question => q != null)
      .map(q => {
        const copy = { ...q };
        if (copy.shuffle_options !== false && Array.isArray(copy.options)) {
          copy.options = shuffleArray(copy.options);
        }
        return copy;
      });
  }, [rawQuestions, poolState]);

  // דיווח תוצאות סט
  const reportSetResults = useCallback((results: Record<string, boolean>) => {
    setPoolState(prev => {
      const newUnused = prev.unused.filter(id => !(id in results));
      const newWrong = [...prev.wrong];
      const newCorrect = [...prev.correct];

      for (const [qid, isCorrect] of Object.entries(results)) {
        const idxW = newWrong.indexOf(qid);
        if (idxW >= 0) newWrong.splice(idxW, 1);
        const idxC = newCorrect.indexOf(qid);
        if (idxC >= 0) newCorrect.splice(idxC, 1);

        if (isCorrect) {
          newCorrect.push(qid);
        } else {
          newWrong.push(qid);
        }
      }

      let newRound = prev.currentRound;
      if (newUnused.length === 0 && prev.currentRound === 1) {
        newRound = 2;
      }

      return {
        unused: newUnused,
        wrong: newWrong,
        correct: newCorrect,
        currentRound: newRound,
      };
    });
  }, []);

  // איפוס מלא
  const resetPool = useCallback(() => {
    setRawQuestions([]);
    setPoolState({
      unused: [],
      wrong: [],
      correct: [],
      currentRound: 0,
    });
  }, []);

  useEffect(() => {
    loadQuestions();
  }, [loadQuestions]);

  return {
    questions: currentSet,
    loading,
    error,
    reportSetResults,
    resetPool,
    poolState, // לדיבאג
  };
}