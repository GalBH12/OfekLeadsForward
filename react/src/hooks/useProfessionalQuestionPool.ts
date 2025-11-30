import { useState, useMemo, useCallback, useEffect } from "react";
import type { Question } from "../types";

const MAX_QUESTIONS = 40;

type PoolState = {
  unusedIds: string[];
  wrongIds: string[];
  correctIds: string[];
  currentRound: number;
};

function shuffleArray<T>(array: T[]): T[] {
  const arrCopy = array.slice();
  for (let idx = arrCopy.length - 1; idx > 0; idx--) {
    const swapIdx = Math.floor(Math.random() * (idx + 1));
    [arrCopy[idx], arrCopy[swapIdx]] = [arrCopy[swapIdx], arrCopy[idx]];
  }
  return arrCopy;
}

export default function useProfessionalQuestionPool() {
  const [rawQuestions, setRawQuestions] = useState<Question[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [poolState, setPoolState] = useState<PoolState>({
    unusedIds: [],
    wrongIds: [],
    correctIds: [],
    currentRound: 0,
  });

  const loadQuestions = useCallback(async () => {
    setLoading(true);
    setError(null);

    const candidateUrls = [
      "/api/professional-quiz",
      "/api/question-bank/miktzohi",
      "/api/question-bank/miktzohi.json",
      "/api/question-bank/miktzohi.jsonl",
      "/api/question-bank/question_bank_miktzohi",
      "/api/question-bank/question_bank_miktzohi.jsonl",
    ];

    let questionsData = null;
    let lastErrorMessage = null;
    const token = localStorage.getItem("token");

    for (const url of candidateUrls) {
      try {
        const response = await fetch(url, {
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          }
        });
        if (response.ok) {
          questionsData = await response.json();
          break;
        } else {
          lastErrorMessage = `Failed to load questions: ${response.status}`;
        }
      } catch (err: any) {
        lastErrorMessage = err?.message || "Failed to load questions";
      }
    }

    if (questionsData) {
      setRawQuestions(questionsData);
    } else {
      setError(lastErrorMessage || "Failed to load questions");
      setRawQuestions([]);
    }
    setLoading(false);
  }, []);

  // אתחל unusedIds אם ריק ויש שאלות
  useEffect(() => {
    if (!rawQuestions?.length) return;
    if (poolState.unusedIds.length > 0) return;

    const allQuestionIds = rawQuestions.map(question => String(question.id));
    const shuffledIds = shuffleArray(allQuestionIds);
    setPoolState(prevState => ({
      ...prevState,
      unusedIds: shuffledIds,
      currentRound: 1
    }));
  }, [rawQuestions, poolState.unusedIds.length]);

  // בנה סט נוכחי של שאלות
  const currentSet = useMemo(() => {
    if (!rawQuestions?.length) return [];

    const questionMap = new Map(rawQuestions.map(question => [String(question.id), question]));
    let selectedIds: string[] = [];

    if (poolState.currentRound === 1 || poolState.unusedIds.length > 0) {
      selectedIds = poolState.unusedIds.slice(0, MAX_QUESTIONS);
    } else {
      selectedIds = [...poolState.wrongIds];
      if (selectedIds.length < MAX_QUESTIONS) {
        const needed = MAX_QUESTIONS - selectedIds.length;
        const shuffledCorrectIds = shuffleArray(poolState.correctIds);
        selectedIds.push(...shuffledCorrectIds.slice(0, needed));
      }
      selectedIds = shuffleArray(selectedIds).slice(0, MAX_QUESTIONS);
    }

    return selectedIds
      .map(id => questionMap.get(id))
      .filter((question): question is Question => question != null)
      .map(question => {
        const questionCopy = { ...question };
        if (questionCopy.shuffle_options !== false && Array.isArray(questionCopy.options)) {
          questionCopy.options = shuffleArray(questionCopy.options);
        }
        return questionCopy;
      });
  }, [rawQuestions, poolState]);

  // דיווח תוצאות סט
  const reportSetResults = useCallback((results: Record<string, boolean>) => {
    setPoolState(prevState => {
      const newUnusedIds = prevState.unusedIds.filter(id => !(id in results));
      const newWrongIds = [...prevState.wrongIds];
      const newCorrectIds = [...prevState.correctIds];

      for (const [questionId, isCorrect] of Object.entries(results)) {
        const wrongIdx = newWrongIds.indexOf(questionId);
        if (wrongIdx >= 0) newWrongIds.splice(wrongIdx, 1);
        const correctIdx = newCorrectIds.indexOf(questionId);
        if (correctIdx >= 0) newCorrectIds.splice(correctIdx, 1);

        if (isCorrect) {
          newCorrectIds.push(questionId);
        } else {
          newWrongIds.push(questionId);
        }
      }

      let newRound = prevState.currentRound;
      if (newUnusedIds.length === 0 && prevState.currentRound === 1) {
        newRound = 2;
      }

      return {
        unusedIds: newUnusedIds,
        wrongIds: newWrongIds,
        correctIds: newCorrectIds,
        currentRound: newRound,
      };
    });
  }, []);

  // איפוס מלא
  const resetPool = useCallback(() => {
    setRawQuestions([]);
    setPoolState({
      unusedIds: [],
      wrongIds: [],
      correctIds: [],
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