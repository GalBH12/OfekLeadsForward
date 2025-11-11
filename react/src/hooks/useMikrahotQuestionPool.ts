import { useState, useMemo, useCallback, useEffect } from "react";
import useQuestionBank from "./useQuestionBank";

const POOL_STORAGE_KEY = "mikrahot_question_pool_v1";
const MAX_QUESTIONS = 50;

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

export default function useMikrahotQuestionPool() {
  // השתמש ב־hook הקיים במקום fetch ידני
  const { items: rawQuestions, loading, error } = useQuestionBank("question_bank_mikrahot", 0);

  const [poolState, setPoolState] = useState<PoolState>(() => {
    try {
      const stored = localStorage.getItem(POOL_STORAGE_KEY);
      if (stored) return JSON.parse(stored);
    } catch {}
    return { unused: [], wrong: [], correct: [], currentRound: 0 };
  });

  // אתחל unused אם ריק ויש שאלות
  useEffect(() => {
    if (!rawQuestions?.length) return;
    if (poolState.unused.length > 0) return;

    const allIds = rawQuestions.map((q: any) => String(q.id));
    const shuffled = shuffleArray(allIds);
    setPoolState(prev => ({ ...prev, unused: shuffled, currentRound: 1 }));
  }, [rawQuestions, poolState.unused.length]);

  // שמור מצב ב־localStorage
  useEffect(() => {
    try {
      localStorage.setItem(POOL_STORAGE_KEY, JSON.stringify(poolState));
    } catch {}
  }, [poolState]);

  const questions = useMemo(() => {
    if (!rawQuestions?.length) return [];

    const qMap = new Map(rawQuestions.map((q: any) => [String(q.id), q]));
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

    return selected.map(id => qMap.get(id)).filter(Boolean).map((q: any) => {
      const copy = { ...q };
      if (copy.shuffle_options && Array.isArray(copy.options)) {
        copy.options = shuffleArray(copy.options);
      }
      return copy;
    });
  }, [rawQuestions, poolState]);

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

  const resetPool = useCallback(() => {
    if (!rawQuestions?.length) return;
    const allIds = rawQuestions.map((q: any) => String(q.id));
    const shuffled = shuffleArray(allIds);
    setPoolState({
      unused: shuffled,
      wrong: [],
      correct: [],
      currentRound: 1,
    });
  }, [rawQuestions]);

  return {
    questions,
    loading,
    error,
    reportSetResults,
    resetPool,
    poolState,
  };
}