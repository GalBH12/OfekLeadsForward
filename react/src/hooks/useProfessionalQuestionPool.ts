import { useState, useMemo, useCallback, useEffect } from "react";
import type { Question } from "../types";

const POOL_STORAGE_KEY = "professional_question_pool_v1";
const MAX_QUESTIONS = 40;

type PoolState = {
  unused: string[];      // שאלות שטרם הופיעו בסט
  wrong: string[];       // שאלות שטעית בהן
  correct: string[];     // שאלות שענית נכון
  currentRound: number;  // מספר סיבוב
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

  // טען מצב מאוחסן
  const [poolState, setPoolState] = useState<PoolState>(() => {
    try {
      const stored = localStorage.getItem(POOL_STORAGE_KEY);
      if (stored) return JSON.parse(stored);
    } catch {}
    return { unused: [], wrong: [], correct: [], currentRound: 0 };
  });

  // טען את בנק השאלות
  useEffect(() => {
    (async () => {
      try {
        setLoading(true);
        const base = import.meta.env.BASE_URL || "/";
        const resp = await fetch(`${base}data/question_bank_miktzohi.json?t=${Date.now()}`);
        if (!resp.ok) throw new Error(`Failed to fetch: ${resp.status}`);
        const data = (await resp.json()) as Question[];
        setRawQuestions(data);
        setError(null);
      } catch (err: any) {
        console.error("Failed to load professional question bank", err);
        setError(String(err?.message ?? err));
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  // אתחל unused אם ריק ויש שאלות
  useEffect(() => {
    if (!rawQuestions?.length) return;
    if (poolState.unused.length > 0) return;

    const allIds = rawQuestions.map(q => String(q.id));
    const shuffled = shuffleArray(allIds);
    setPoolState(prev => ({ ...prev, unused: shuffled, currentRound: 1 }));
  }, [rawQuestions, poolState.unused.length]);

  // שמור מצב ב־localStorage
  useEffect(() => {
    try {
      localStorage.setItem(POOL_STORAGE_KEY, JSON.stringify(poolState));
    } catch {}
  }, [poolState]);

  // בנה סט נוכחי של שאלות
  const currentSet = useMemo(() => {
    if (!rawQuestions?.length) return [];

    const qMap = new Map(rawQuestions.map(q => [String(q.id), q]));
    let selected: string[] = [];

    // אם סיבוב ראשון או יש unused — קח מ־unused
    if (poolState.currentRound === 1 || poolState.unused.length > 0) {
      selected = poolState.unused.slice(0, MAX_QUESTIONS);
    } else {
      // סיבובים מתקדמים: העדף wrong, השלם עם correct
      selected = [...poolState.wrong];
      if (selected.length < MAX_QUESTIONS) {
        const needed = MAX_QUESTIONS - selected.length;
        const shuffledCorrect = shuffleArray(poolState.correct);
        selected.push(...shuffledCorrect.slice(0, needed));
      }
      selected = shuffleArray(selected).slice(0, MAX_QUESTIONS);
    }

    // החזר אובייקטי שאלה מלאים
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

  // פונקציה לדיווח תוצאות סט
  const reportSetResults = useCallback((results: Record<string, boolean>) => {
    setPoolState(prev => {
      const newUnused = prev.unused.filter(id => !(id in results));
      const newWrong = [...prev.wrong];
      const newCorrect = [...prev.correct];

      for (const [qid, isCorrect] of Object.entries(results)) {
        // הסר מרשימות קודמות
        const idxW = newWrong.indexOf(qid);
        if (idxW >= 0) newWrong.splice(idxW, 1);
        const idxC = newCorrect.indexOf(qid);
        if (idxC >= 0) newCorrect.splice(idxC, 1);

        // הוסף לרשימה המתאימה
        if (isCorrect) {
          newCorrect.push(qid);
        } else {
          newWrong.push(qid);
        }
      }

      // אם נגמרו unused והסיבוב הושלם — עבור לסיבוב הבא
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
    if (!rawQuestions?.length) return;
    const allIds = rawQuestions.map(q => String(q.id));
    const shuffled = shuffleArray(allIds);
    setPoolState({
      unused: shuffled,
      wrong: [],
      correct: [],
      currentRound: 1,
    });
  }, [rawQuestions]);

  return {
    questions: currentSet,
    loading,
    error,
    reportSetResults,
    resetPool,
    poolState, // לדיבאג
  };
}