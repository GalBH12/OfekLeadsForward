/**
 * ProfessionalQuizPage Component
 * -----------------------------------------------------
 * Renders the professional quiz interface, including timer, questions, navigation, and result display.
 * Loads questions from the professional question pool hook.
 * Tracks user answers, current question index, and quiz progress.
 * Uses a countdown timer and auto-submits when time expires.
 * Persists quiz state in memory during the session.
 * Handles result calculation and submission to the server.
 * Displays result summary with score, pass/fail status, and options to retry or reset.
 * Supports navigation between questions and prevents accidental page reload/exit during the quiz.
 */

import { useEffect, useMemo, useState } from "react";
import styles from "../styles/ProfessionalQuiz.module.css";
import "../styles/ProfessionalQuizPage.css";
import useProfessionalQuestionPool from "../hooks/useProfessionalQuestionPool";
import useTimer from "../hooks/useTimer";
import Timer from "../components/Timer";
import { gradeAnswers } from "../utils/grading";

const TOTAL_SECONDS = 3600;
const PASS_PERCENT = 70;

export default function ProfessionalQuizPage({ onClose }: { onClose?: () => void }) {
  const { questions, loading, error: loadError, reportSetResults, resetPool } = useProfessionalQuestionPool();

  // State for answers by question ID
  const [answersByQuestionId, setAnswersByQuestionId] = useState<Record<string, string[]>>({});
  // State for quiz submission status
  const [isSubmitted, setIsSubmitted] = useState(false);
  // Timer hook for countdown and expiration
  const { remainingSeconds, resetTimer } = useTimer(TOTAL_SECONDS, () => setIsSubmitted(true));

  // Resets timer on component mount
  useEffect(() => {
    resetTimer(TOTAL_SECONDS);
  }, []);

  // State for current question index
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  // State for final score after submission
  const [finalScore, setFinalScore] = useState<{ correctCount: number; total: number; percent: number } | null>(null);

  // Handles answer selection for current question
  function handleSelectOption(optionId: string, checked?: boolean) {
    const currentQuestion = questions[currentQuestionIndex];
    const currentAnswers = answersByQuestionId[currentQuestion.id] || [];
    const isMultipleChoice = currentQuestion.options.filter(o => o.is_correct).length > 1;

    if (isMultipleChoice) {
      const nextAnswers = new Set(currentAnswers);
      if (checked) nextAnswers.add(optionId); else nextAnswers.delete(optionId);
      setAnswersByQuestionId(prev => ({ ...prev, [currentQuestion.id]: Array.from(nextAnswers) }));
    } else {
      setAnswersByQuestionId(prev => ({ ...prev, [currentQuestion.id]: [optionId] }));
      setTimeout(() => {
        if (currentQuestionIndex < questions.length - 1) setCurrentQuestionIndex(i => i + 1);
      }, 250);
    }
  }

  // Handles quiz submission, calculates results, and sends to server
  function handleSubmit() {
    setIsSubmitted(true);

    const results: Record<string, boolean> = {};
    for (const question of questions) {
      const given = (answersByQuestionId[question.id] ?? []).slice().sort().join("|");
      const correctOpts = question.options.filter(o => o.is_correct).map(o => o.id).sort().join("|");
      results[String(question.id)] = given === correctOpts;
    }

    const currentScore = {
      correctCount: Object.values(results).filter(Boolean).length,
      total: questions.length,
      percent: Math.round((Object.values(results).filter(Boolean).length / questions.length) * 100)
    };

    setFinalScore(currentScore);

    const detailsArray = questions.map(question => {
      const correctIds = question.options.filter(o => o.is_correct).map(o => String(o.id));
      const correctTexts = question.options.filter(o => o.is_correct).map(o => o.text);
      const givenIds = (answersByQuestionId[question.id] ?? []).map(String);
      const givenTexts = question.options.filter(o => givenIds.includes(String(o.id))).map(o => o.text);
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
      correctCount: currentScore.correctCount,
      total: currentScore.total,
      details: detailsArray,
    };

    reportSetResults(results);

    (async () => {
      try {
        const token = localStorage.getItem("token") || localStorage.getItem("authToken");
        const headers: Record<string, string> = { "Content-Type": "application/json" };
        if (token) headers["Authorization"] = `Bearer ${token}`;

        await fetch("/api/professional-tests?t=" + Date.now(), {
          method: "POST",
          headers,
          body: JSON.stringify(payload)
        });
      } catch (e) {
        console.warn("Failed to send test result", e);
      }
    })();
  }

  // Calculates current score using memoization
  const result = useMemo(() => {
    if (finalScore) return { ...finalScore, score: finalScore.percent, details: [] as any[] };
    if (!questions || questions.length === 0) return { correctCount: 0, total: 0, percent: 0, score: 0, details: [] as any[] };
    return gradeAnswers(questions, answersByQuestionId);
  }, [questions, answersByQuestionId, finalScore]);

  // Sets up event listeners to block page unload and refresh during quiz
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!isSubmitted) {
        const msg = "יש מבחן פעיל — שינויים במבחן לא ישמרו!";
        e.returnValue = msg;
        return msg;
      }
      return undefined;
    };
    window.addEventListener("beforeunload", handleBeforeUnload);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "F5" || (e.ctrlKey && e.key === "r")) {
        if (!isSubmitted && !window.confirm("רענון יאבד את המבחן הנוכחי. האם להמשיך?")) {
          e.preventDefault();
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isSubmitted]);

  if (loading) {
    return (
      <div className={`professionalQuizContainer ${styles.container}`}>
        <h3>מטעין מבחן מקצועי…</h3>
        <p>אנא המתן.</p>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className={`professionalQuizContainer ${styles.container}`}>
        <h3>שגיאת טעינה</h3>
        <p>לא ניתן לטעון את שאלון המקצועי: {loadError}</p>
        <button className={`btn ${styles.btn}`} onClick={onClose}>סגור</button>
      </div>
    );
  }

  if (!questions || questions.length === 0) {
    return (
      <div className={`professionalQuizContainer ${styles.container}`}>
        <h3>אין שאלות זמינות</h3>
        <button className={`btn ${styles.btn}`} onClick={onClose}>סגור</button>
      </div>
    );
  }

  const currentQuestion = questions[currentQuestionIndex];
  const totalQuestions = questions.length;
  const currentAnswers = answersByQuestionId[currentQuestion.id] || [];
  const correctOptionsCount = currentQuestion.options.filter(o => o.is_correct).length;
  const isMultipleChoice = correctOptionsCount > 1;

  /**
   * Renders the professional quiz UI, including timer, question navigation,
   * answer selection, progress bar, and result summary.
   */
  return (
    <div className={`professionalQuizContainer ${styles.container}`}>
      <div className={`professionalQuizHeader ${styles.header}`}>
        <div className={`professionalQuizHeaderLeft ${styles.headerLeft}`}>
          <div
            className={`professionalQuizTitle ${styles.title}`}
            title={`מבחן מקצועי — שאלה ${currentQuestionIndex + 1} מתוך ${totalQuestions}`}
          >
            מבחן מקצועי — שאלה {currentQuestionIndex + 1} מתוך {totalQuestions}
          </div>
          {!isSubmitted && (
            <div className={`professionalQuizTimerRow ${styles.timerRow}`}>
              <div className={`professionalQuizTimer ${styles.timer}`}>
                <span className={`professionalQuizTimerLabel ${styles.timerLabel}`}>סיום תוך</span>
                <span className={`professionalQuizTimerValue ${styles.timerValue}`}>
                  <Timer secondsLeft={remainingSeconds} />
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

      {!isSubmitted ? (
        <>
          <div className={`professionalQuizCard ${styles.questionCard}`}>
            <div className={`professionalQuizPrompt ${styles.prompt}`}>{currentQuestion.prompt}</div>

            <div className={`professionalQuizOptionsList`}>
              {currentQuestion.options.map(option => {
                const checked = currentAnswers.includes(option.id);
                return (
                  <label
                    key={option.id}
                    className={
                      `professionalQuizOptionLabel ${styles.optionLabel}` +
                      (checked ? " professionalQuizOptionLabelChecked " + styles.optionChecked : "")
                    }
                  >
                    <span className={`professionalQuizOptionText ${styles.optionText}`}>{option.text}</span>
                    <input
                      type={isMultipleChoice ? "checkbox" : "radio"}
                      name={`q-${currentQuestion.id}`}
                      checked={checked}
                      onChange={e => handleSelectOption(option.id, e.currentTarget.checked)}
                    />
                  </label>
                );
              })}
            </div>

            <div className={`professionalQuizProgressRow ${styles.progressWrap}`}>
              <div className={`professionalQuizProgressText`}>{currentQuestionIndex + 1}/{totalQuestions}</div>
              <div className={`professionalQuizProgressBar ${styles.progressBar}`}>
                <i style={{ width: `${((currentQuestionIndex + 1) / totalQuestions) * 100}%` }} />
                <div
                  className="professionalQuizProgressBarFill"
                  style={{ width: `${((currentQuestionIndex + 1) / totalQuestions) * 100}%` }}
                />
              </div>
            </div>

            <div className={`professionalQuizControlsUnder ${styles.controlsUnder}`}>
              <button className={`btn ${styles.btn}`} onClick={() => { if (currentQuestionIndex > 0) setCurrentQuestionIndex(i => i - 1); }}>הקודם</button>
              <button className={`btn ${styles.btn}`} onClick={() => { if (currentQuestionIndex < totalQuestions - 1) setCurrentQuestionIndex(i => i + 1); }}>הבא</button>
            </div>

            <div style={{ marginTop: 10, display: "flex", justifyContent: "flex-end" }}>
              {currentQuestionIndex === totalQuestions - 1 ? (
                <button className={`btn primary ${styles.btn} ${styles.primary}`} onClick={handleSubmit}>שלח מבחן</button>
              ) : null}
            </div>
          </div>
        </>
      ) : (
        <div className={`professionalQuizResult ${styles.result}`}>
          <div>
            תוצאות: <strong>{result.correctCount}/{result.total}</strong> — {result.percent}% ({result.score} נקודות)
          </div>
          <div style={{ marginTop: 8 }}>
            מצב:{" "}
            {result.percent >= PASS_PERCENT ? (
              <span className={`correct ${styles.correct}`}>עברת המבחן 🎉</span>
            ) : (
              <span className={`wrong ${styles.wrong}`}>נכשלת — דרוש שיפור</span>
            )}
          </div>
          <div style={{ marginTop: 10, display: "flex", gap: 8, justifyContent: "center" }}>
            <button className={`btn ${styles.btn}`} onClick={onClose}>סגור</button>
            <button
              className={`btn positive ${styles.btn} ${styles.positive}`}
              onClick={() => {
                setAnswersByQuestionId({});
                setCurrentQuestionIndex(0);
                setIsSubmitted(false);
                setFinalScore(null);
                resetTimer(TOTAL_SECONDS);
              }}
            >
              נסה שוב
            </button>
            <button
              className={`btn ${styles.btn}`}
              onClick={() => {
                if (window.confirm("האם לאפס את כל ההיסטוריה ולהתחיל מהתחלה?")) {
                  resetPool();
                  setAnswersByQuestionId({});
                  setCurrentQuestionIndex(0);
                  setIsSubmitted(false);
                  setFinalScore(null);
                  resetTimer(TOTAL_SECONDS);
                }
              }}
              style={{ background: "#f57c00", color: "#fff" }}
            >
              אפס הכל
            </button>
          </div>
        </div>
      )}
    </div>
  );
}