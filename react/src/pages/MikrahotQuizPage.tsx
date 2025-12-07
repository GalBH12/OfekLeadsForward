/**
 * MikrahotQuizPage Component
 * -----------------------------------------------------
 * Renders the Mikrahot quiz interface, including timer, questions, navigation, and result modal.
 * Loads questions from the Mikrahot question pool hook.
 * Tracks user answers, current question index, and quiz progress.
 * Persists quiz state to localStorage and restores on reload.
 * Handles timer countdown, result calculation, and result submission to the server.
 * Displays result modal with score, pass/fail status, and options to retry or reset.
 * Supports navigation between questions and prevents accidental page reload/exit during the quiz.
 */

import { useState, useEffect, useRef, useMemo } from "react";
import useMikrahotQuestionPool from "../hooks/useMikrahotQuestionPool";
import Timer from "../components/Timer";
import "../styles/MikrahotQuizPage.css";

const TOTAL_SECONDS = 3600;
const PASS_PERCENT = 75;
const STORAGE_KEY = "pq_state_v1";
const OPEN_FLAG = "professional_quiz_open";

export default function MikrahotQuizPage(props: { onOpenResults?: () => void; onClose?: () => void }) {
  const { questions, loading, error, reportSetResults, resetPool } = useMikrahotQuestionPool();
  const { onClose } = props;

  // State for current question index
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  // State for answers by question ID
  const [answersByQuestionId, setAnswersByQuestionId] = useState<Record<string, string[]>>({});
  // State for result visibility
  const [isResultVisible, setIsResultVisible] = useState(false);
  // State for result modal visibility
  const [isResultModalVisible, setIsResultModalVisible] = useState(false);
  // State for saving result indicator
  const [isSavingResult, setIsSavingResult] = useState(false);
  // State for save result error message
  const [saveResultError, setSaveResultError] = useState<string | null>(null);
  // State for saved test ID (not used in UI)
  const [, setSavedTestId] = useState<string | null>(null);
  const DEFAULT_DURATION = TOTAL_SECONDS;
  // State for remaining seconds in timer
  const [remainingSeconds, setRemainingSeconds] = useState<number>(DEFAULT_DURATION);
  // Ref for quiz start timestamp
  const startedAtTimestampRef = useRef<number | null>(null);

  // Resets question index if questions change
  useEffect(() => {
    if (!questions.length) {
      setCurrentQuestionIndex(0);
      return;
    }
    if (currentQuestionIndex >= questions.length || currentQuestionIndex < 0) {
      setCurrentQuestionIndex(0);
    }
  }, [questions, currentQuestionIndex]);

  // Restores/saves quiz state from localStorage and sets up unload/reload warnings
  useEffect(() => {
    try {
      try { localStorage.removeItem(STORAGE_KEY); } catch {}
      const rawState = localStorage.getItem(STORAGE_KEY);
      if (rawState) {
        const savedState = JSON.parse(rawState) as any;
        if (savedState?.answers) setAnswersByQuestionId(savedState.answers);
        if (typeof savedState?.index === "number") setCurrentQuestionIndex(savedState.index);
        if (savedState?.startedAt) {
          startedAtTimestampRef.current = savedState.startedAt;
          const elapsedSeconds = Math.floor((Date.now() - savedState.startedAt) / 1000);
          const secondsLeft = Math.max(TOTAL_SECONDS - elapsedSeconds, 0);
          setRemainingSeconds(secondsLeft);
          if (secondsLeft <= 0) setIsResultVisible(true);
        } else {
          startedAtTimestampRef.current = Date.now();
        }
      } else {
        startedAtTimestampRef.current = Date.now();
      }
    } catch {
      startedAtTimestampRef.current = Date.now();
    }
    try { localStorage.setItem(OPEN_FLAG, "1"); } catch {}

    // Warn before unloading the page if quiz is active
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!isResultVisible) {
        const message = "יש מבחן פעיל — שינויים במבחן לא ישמרו!";
        e.returnValue = message;
        return message;
      }
      return undefined;
    };
    window.addEventListener("beforeunload", handleBeforeUnload);

    // Warn on F5 or Ctrl+R if quiz is active
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "F5" || (e.ctrlKey && e.key === "r")) {
        if (!isResultVisible && !window.confirm("רענון יאבד את המבחן הנוכחי. האם להמשיך?")) {
          e.preventDefault();
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
      window.removeEventListener("keydown", handleKeyDown);
      try { localStorage.removeItem(OPEN_FLAG); } catch {}
    };
  }, [isResultVisible]);

  // Persists quiz state to localStorage on changes
  useEffect(() => {
    const persistState = () => {
      try {
        const stateToSave = {
          answers: answersByQuestionId,
          index: currentQuestionIndex,
          startedAt: startedAtTimestampRef.current || Date.now(),
          completed: isResultVisible || false,
        };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(stateToSave));
      } catch {}
    };
    const timeoutId = window.setTimeout(persistState, 200);
    return () => window.clearTimeout(timeoutId);
  }, [answersByQuestionId, currentQuestionIndex, isResultVisible]);

  // Initializes timer when questions are loaded
  useEffect(() => {
    if (!questions || questions.length === 0) {
      setRemainingSeconds(DEFAULT_DURATION);
      return;
    }
    if (!startedAtTimestampRef.current) {
      startedAtTimestampRef.current = Date.now();
      setRemainingSeconds(DEFAULT_DURATION);
    }
  }, [questions]);

  // Handles timer countdown and result visibility when time expires
  useEffect(() => {
    if (isResultVisible) return;
    if (!questions.length) return;
    const intervalId = setInterval(() => {
      setRemainingSeconds((secondsLeft) => {
        if (secondsLeft <= 1) {
          setIsResultVisible(true);
          clearInterval(intervalId);
          return 0;
        }
        return secondsLeft - 1;
      });
    }, 1000);
    return () => clearInterval(intervalId);
  }, [questions, isResultVisible]);

  // Submits quiz results to the server and updates result state
  async function submitResult() {
    if (isSavingResult) return;
    setIsSavingResult(true);
    setSaveResultError(null);

    // Prepare results for each question
    const resultsByQuestionId: Record<string, boolean> = {};
    for (const question of questions) {
      const givenAnswer = (answersByQuestionId[question.id] ?? []).slice().sort().join("|");
      const correctOptionIds = (question.options ?? [])
        .filter((option: any) => option.is_correct)
        .map((option: any) => option.id)
        .sort()
        .join("|");
      resultsByQuestionId[String(question.id)] = givenAnswer === correctOptionIds;
    }

    // Calculate score before reporting results
    const currentScore = {
      correct: Object.values(resultsByQuestionId).filter(Boolean).length,
      total: questions.length,
      percent: Math.round((Object.values(resultsByQuestionId).filter(Boolean).length / questions.length) * 100)
    };

    // Prepare details for each question
    const detailsArray = (questions || []).map((question: any) => {
      const correctIds = (question.options ?? [])
        .filter((option: any) => option.is_correct)
        .map((option: any) => String(option.id));
      const correctTexts = (question.options ?? [])
        .filter((option: any) => option.is_correct)
        .map((option: any) => option.text);
      const givenIds = (answersByQuestionId[question.id] ?? []).map(String);
      const givenTexts = (question.options ?? [])
        .filter((option: any) => givenIds.includes(String(option.id)))
        .map((option: any) => option.text);
      return {
        qid: question.id,
        prompt: question.prompt,
        givenIds,
        correctIds,
        givenTexts,
        correctTexts,
      };
    });

    const payload: any = {
      score: currentScore.percent,
      percent: currentScore.percent,
      correctCount: currentScore.correct,
      total: currentScore.total,
      details: detailsArray,
    };

    try {
      const token =
        localStorage.getItem("token") ||
        localStorage.getItem("authToken") ||
        localStorage.getItem("jwt");
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (token) headers["Authorization"] = `Bearer ${token}`;

      const response = await fetch("/api/mikrahot-tests?t=" + Date.now(), {
        method: "POST",
        headers,
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const err = await response.json().catch(() => ({ error: "failed" }));
        throw new Error(err?.error || response.statusText || "Failed to save");
      }

      const json = await response.json();
      setSavedTestId(json._id || (json && json.id) || null);

      // Save final score before reporting results
      setFinalScore(currentScore);

      // Report results to question pool (refreshes questions)
      reportSetResults(resultsByQuestionId);

    } catch (err: any) {
      console.error("Save mikrahot test failed:", err);
      setSaveResultError(err?.message || "שגיאה בששמירה");
    } finally {
      setIsSavingResult(false);
      setIsResultModalVisible(true);
    }
  }

  // State for final score after submission
  const [finalScore, setFinalScore] = useState<{ correct: number; total: number; percent: number } | null>(null);

  // Calculates current score (uses final score if available)
  const score = useMemo(() => {
    if (finalScore) return finalScore;

    if (!questions.length) return { correct: 0, total: 0, percent: 0 };
    let correctCount = 0;
    const totalCount = questions.length;
    for (const question of questions) {
      const givenAnswer = (answersByQuestionId[question.id] ?? []).slice().sort().join("|");
      const correctOptionIds = (question.options ?? [])
        .filter((option: any) => option.is_correct)
        .map((option: any) => option.id)
        .sort()
        .join("|");
      if (givenAnswer && givenAnswer === correctOptionIds) correctCount++;
    }
    return { correct: correctCount, total: totalCount, percent: Math.round((correctCount / totalCount) * 100) };
  }, [questions, answersByQuestionId, finalScore]);

  if (loading) return <div className="mikrahotQuizOverlay" style={{ padding: 20 }}>טוען שאלות…</div>;
  if (error) return <div className="mikrahotQuizOverlay" style={{ padding: 20, color: "crimson" }}>שגיאה: {error}</div>;
  if (!questions || questions.length === 0) return <div className="mikrahotQuizOverlay" style={{ padding: 20 }}>אין שאלות</div>;

  const currentQuestion = questions[currentQuestionIndex] ?? { id: "__noq", prompt: "", options: [] };
  const correctOptionsCount = (currentQuestion.options ?? []).filter((option: any) => option.is_correct).length;
  const isMultipleChoice = (currentQuestion.type === "multiple" || currentQuestion.type === "multi") || correctOptionsCount > 1;

  // Updates answer for a question
  function updateAnswer(questionId: string, selectedIds: string[]) {
    setAnswersByQuestionId(prev => ({ ...prev, [questionId]: selectedIds }));
  }

  const totalQuestions = questions.length;
  const progressPercent = Math.round(((currentQuestionIndex + 1) / totalQuestions) * 100);

  /**
   * Renders the Mikrahot quiz UI, including timer, question navigation,
   * answer selection, progress bar, and result modal.
   */
  return (
    <div className="mikrahotQuizOverlay">
      <div className="mikrahotQuizOuterCenter">
        <div className="mikrahotQuizFrame">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
            <div style={{ textAlign: "right" }}>
              <div style={{ fontWeight: 800, fontSize: 16, color: "#111" }}>
                מבחן מקראות — שאלה <span>{currentQuestionIndex + 1}</span> מתוך <span>{totalQuestions}</span>
              </div>
              <div style={{ marginTop: 6, fontSize: 13, color: "#1976d2", fontWeight: 700, display: "inline-flex", alignItems: "center", gap: 8, direction: "rtl" }}>
                <span style={{ color: "#666", marginLeft: 0 }}>סיום תוך</span>
                <span><Timer secondsLeft={remainingSeconds} /></span>
              </div>
            </div>
          </div>

          <div className="mikrahotQuizCard">
            <div className="mikrahotQuizPrompt">{currentQuestion.prompt}</div>

            <div className="mikrahotQuizOptionsGrid">
              {(currentQuestion.options ?? []).map((option: any) => {
                const isSelected = (answersByQuestionId[currentQuestion.id] ?? []).includes(String(option.id));
                return (
                  <label
                    key={option.id}
                    className={
                      "mikrahotQuizOptionLabel" +
                      (isSelected ? " selected" : "")
                    }
                  >
                    <div className="mikrahotQuizOptionText">
                      {option.text}
                    </div>
                    <div className="mikrahotQuizOptionInput">
                      <input
                        type={isMultipleChoice ? "checkbox" : "radio"}
                        checked={isSelected}
                        onChange={() => {
                          if (isMultipleChoice) {
                            const currentAnswers = answersByQuestionId[currentQuestion.id] ?? [];
                            const answerSet = new Set(currentAnswers);
                            if (answerSet.has(String(option.id))) {
                              answerSet.delete(String(option.id));
                            } else {
                              answerSet.add(String(option.id));
                            }
                            updateAnswer(currentQuestion.id, Array.from(answerSet));
                          } else {
                            updateAnswer(currentQuestion.id, [String(option.id)]);
                            setTimeout(() => {
                              if (currentQuestionIndex < totalQuestions - 1) setCurrentQuestionIndex(index => index + 1);
                            }, 200);
                          }
                        }}
                      />
                    </div>
                  </label>
                );
              })}
            </div>

            <div className="mikrahotQuizProgressRow">
              <div className="mikrahotQuizProgressText">{currentQuestionIndex + 1}/{totalQuestions}</div>
              <div className="mikrahotQuizProgressBar">
                <div
                  className="mikrahotQuizProgressBarFill"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>

            <div className="mikrahotQuizNavRow">
              <button
                className="mikrahotQuizNavButton"
                onClick={() => setCurrentQuestionIndex(index => Math.max(index - 1, 0))}
                disabled={currentQuestionIndex === 0}
                aria-disabled={currentQuestionIndex === 0}
              >
                הקודם
              </button>

              <button
                className="mikrahotQuizNavButton"
                onClick={() => setCurrentQuestionIndex(index => Math.min(index + 1, totalQuestions - 1))}
                disabled={currentQuestionIndex === totalQuestions - 1}
                aria-disabled={currentQuestionIndex === totalQuestions - 1}
              >
                הבא
              </button>

              {currentQuestionIndex === totalQuestions - 1 && (
                <button
                  className="mikrahotQuizNavButton primary"
                  onClick={() => submitResult()}
                  style={{ minWidth: 140 }}
                  disabled={isSavingResult}
                  aria-disabled={isSavingResult}
                >
                  {isSavingResult ? "שומר..." : "שמור ושלח"}
                </button>
              )}
            </div>
          </div>

          {isResultModalVisible && (
            <div className="mikrahotQuizResultOverlay">
              <div className="mikrahotQuizResultContent">
                <div className="mikrahotQuizResultTitle">תוצאות המבחן</div>
                <div className="mikrahotQuizResultScore">
                  תוצאה: <strong>{score.correct} / {score.total}</strong> <strong>תשובות נכונות</strong>
                </div>
                <div className="mikrahotQuizResultPercent">
                  ציון: <strong>{score.percent} / 100</strong>
                </div>
                {isSavingResult && <div className="mikrahotQuizResultSaving">שומר לתיקיית המבחנים...</div>}
                {saveResultError && <div className="mikrahotQuizResultError">{saveResultError}</div>}
                <div style={{ marginTop: 10 }}>
                  {score.percent >= PASS_PERCENT ? (
                    <div className="mikrahotQuizResultPass">עברת המבחן 🎉 (נדרש {PASS_PERCENT}%)</div>
                  ) : (
                    <div className="mikrahotQuizResultFail">נכשלת — דרוש {PASS_PERCENT}% לעבור</div>
                  )}
                </div>
                <div style={{ display: "flex", gap: 12, justifyContent: "center", marginTop: 18 }}>
                  <button
                    className="mikrahotQuizNavButton"
                    onClick={() => {
                      try { localStorage.removeItem(STORAGE_KEY); } catch {}
                      try { localStorage.removeItem(OPEN_FLAG); } catch {}
                      setIsResultVisible(true);
                      setIsResultModalVisible(false);
                      onClose?.();
                    }}
                  >
                    סגור
                  </button>
                  <button
                    className="mikrahotQuizNavButton positive"
                    onClick={() => {
                      setAnswersByQuestionId({});
                      setCurrentQuestionIndex(0);
                      setIsResultModalVisible(false);
                      setIsResultVisible(false);
                      setFinalScore(null);
                      startedAtTimestampRef.current = Date.now();
                      setRemainingSeconds(DEFAULT_DURATION);
                      try { localStorage.removeItem(STORAGE_KEY); } catch {}
                    }}
                  >
                    נסה שוב
                  </button>
                  <button
                    className="mikrahotQuizNavButton"
                    onClick={() => {
                      if (window.confirm("האם לאפס את כל ההיסטוריה ולהתחיל מהתחלה?")) {
                        resetPool();
                        setAnswersByQuestionId({});
                        setCurrentQuestionIndex(0);
                        setIsResultModalVisible(false);
                        setIsResultVisible(false);
                        setFinalScore(null);
                        startedAtTimestampRef.current = Date.now();
                        setRemainingSeconds(DEFAULT_DURATION);
                        try { localStorage.removeItem(STORAGE_KEY); } catch {}
                      }
                    }}
                    style={{ background: "#f57c00", color: "#fff" }}
                  >
                    אפס הכל
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}