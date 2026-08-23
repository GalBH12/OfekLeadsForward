import { useEffect, useMemo, useState } from "react";
import styles from "../styles/ProfessionalQuiz.module.css";
import "../styles/ProfessionalQuizPage.css";
import useMikrahotQuestionPool from "../hooks/useMikrahotQuestionPool";
import useTimer from "../hooks/useTimer";
import Timer from "../components/Timer";

const TOTAL_SECONDS = 3600;
const PASS_PERCENT = 75;

export default function MikrahotQuizPage({ onClose }: { onOpenResults?: () => void; onClose?: () => void }) {
  const { questions, loading, error, reportSetResults, resetPool } = useMikrahotQuestionPool();
  const [answersByQuestionId, setAnswersByQuestionId] = useState<Record<string, string[]>>({});
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [finalScore, setFinalScore] = useState<{ correctCount: number; total: number; percent: number } | null>(null);
  const { remainingSeconds, resetTimer } = useTimer(TOTAL_SECONDS, () => void handleSubmit());

  useEffect(() => {
    resetTimer(TOTAL_SECONDS);
  }, []);

  useEffect(() => {
    if (questions.length && currentQuestionIndex >= questions.length) setCurrentQuestionIndex(0);
  }, [questions, currentQuestionIndex]);

  function handleSelectOption(optionId: string, checked?: boolean) {
    const question = questions[currentQuestionIndex];
    const currentAnswers = answersByQuestionId[question.id] || [];
    const isMultiple = question.options.filter((option) => option.is_correct).length > 1;
    if (isMultiple) {
      const next = new Set(currentAnswers);
      if (checked) next.add(optionId); else next.delete(optionId);
      setAnswersByQuestionId((previous) => ({ ...previous, [question.id]: Array.from(next) }));
    } else {
      setAnswersByQuestionId((previous) => ({ ...previous, [question.id]: [optionId] }));
      window.setTimeout(() => {
        if (currentQuestionIndex < questions.length - 1) setCurrentQuestionIndex((index) => index + 1);
      }, 250);
    }
  }

  async function handleSubmit() {
    if (isSubmitted || isSaving || !questions.length) return;
    setIsSubmitted(true);
    setIsSaving(true);
    setSaveError(null);

    const results: Record<string, boolean> = {};
    for (const question of questions) {
      const given = (answersByQuestionId[question.id] || []).map(String).sort();
      const correct = question.options.filter((option) => option.is_correct).map((option) => String(option.id)).sort();
      results[String(question.id)] = given.length === correct.length && given.every((id, index) => id === correct[index]);
    }

    const correctCount = Object.values(results).filter(Boolean).length;
    const score = {
      correctCount,
      total: questions.length,
      percent: Math.round((correctCount / questions.length) * 100),
    };
    setFinalScore(score);

    const details = questions.map((question) => {
      const correctOptions = question.options.filter((option) => option.is_correct);
      const givenIds = (answersByQuestionId[question.id] || []).map(String);
      return {
        qid: question.id,
        prompt: question.prompt,
        givenIds,
        correctIds: correctOptions.map((option) => String(option.id)),
        givenTexts: question.options.filter((option) => givenIds.includes(String(option.id))).map((option) => option.text),
        correctTexts: correctOptions.map((option) => option.text),
      };
    });

    try {
      const token = localStorage.getItem("token");
      const response = await fetch(`/api/mikrahot-tests?t=${Date.now()}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ score: score.percent, percent: score.percent, correctCount, total: questions.length, details }),
      });
      if (!response.ok) throw new Error(`שמירת המבחן נכשלה (${response.status})`);
      await reportSetResults(results);
    } catch (submissionError) {
      setSaveError(submissionError instanceof Error ? submissionError.message : "שמירת המבחן נכשלה");
    } finally {
      setIsSaving(false);
    }
  }

  const result = useMemo(() => finalScore || { correctCount: 0, total: questions.length, percent: 0 }, [finalScore, questions.length]);

  useEffect(() => {
    const beforeUnload = (event: BeforeUnloadEvent) => {
      if (!isSubmitted) event.preventDefault();
    };
    window.addEventListener("beforeunload", beforeUnload);
    return () => window.removeEventListener("beforeunload", beforeUnload);
  }, [isSubmitted]);

  if (loading) return <div className={`professionalQuizContainer ${styles.container}`}><h3>מטעין מבחן מקראות…</h3><p>אנא המתן.</p></div>;
  if (error) return <div className={`professionalQuizContainer ${styles.container}`}><h3>שגיאת טעינה</h3><p>לא ניתן לטעון את מבחן המקראות: {error}</p><button className={`btn ${styles.btn}`} onClick={onClose}>סגור</button></div>;
  if (!questions.length) return <div className={`professionalQuizContainer ${styles.container}`}><h3>אין שאלות זמינות</h3><button className={`btn ${styles.btn}`} onClick={onClose}>סגור</button></div>;

  const question = questions[currentQuestionIndex];
  const currentAnswers = answersByQuestionId[question.id] || [];
  const isMultiple = question.options.filter((option) => option.is_correct).length > 1;
  const progress = ((currentQuestionIndex + 1) / questions.length) * 100;

  return (
    <div className={`professionalQuizContainer ${styles.container}`}>
      <div className={`professionalQuizHeader ${styles.header}`}>
        <div className={`professionalQuizHeaderLeft ${styles.headerLeft}`}>
          <div className={`professionalQuizTitle ${styles.title}`}>מבחן מקראות — שאלה {currentQuestionIndex + 1} מתוך {questions.length}</div>
          {!isSubmitted && <div className={`professionalQuizTimerRow ${styles.timerRow}`}><div className={`professionalQuizTimer ${styles.timer}`}><span className={`professionalQuizTimerLabel ${styles.timerLabel}`}>סיום תוך</span><span className={`professionalQuizTimerValue ${styles.timerValue}`}><Timer secondsLeft={remainingSeconds} /></span></div></div>}
        </div>
      </div>

      {!isSubmitted ? (
        <div className={`professionalQuizCard ${styles.questionCard}`}>
          <div className={`professionalQuizPrompt ${styles.prompt}`}>{question.prompt}</div>
          <div className="professionalQuizOptionsList">
            {question.options.map((option) => {
              const checked = currentAnswers.includes(String(option.id));
              return <label key={option.id} className={`professionalQuizOptionLabel ${styles.optionLabel}${checked ? ` professionalQuizOptionLabelChecked ${styles.optionChecked}` : ""}`}>
                <span className={`professionalQuizOptionText ${styles.optionText}`}>{option.text}</span>
                <input type={isMultiple ? "checkbox" : "radio"} name={`q-${question.id}`} checked={checked} onChange={(event) => handleSelectOption(String(option.id), event.currentTarget.checked)} />
              </label>;
            })}
          </div>
          <div className={`professionalQuizProgressRow ${styles.progressWrap}`}><div className="professionalQuizProgressText">{currentQuestionIndex + 1}/{questions.length}</div><div className={`professionalQuizProgressBar ${styles.progressBar}`}><i style={{ width: `${progress}%` }} /><div className="professionalQuizProgressBarFill" style={{ width: `${progress}%` }} /></div></div>
          <div className={`professionalQuizControlsUnder ${styles.controlsUnder}`}>
            <button className={`btn ${styles.btn}`} onClick={() => setCurrentQuestionIndex((index) => Math.max(0, index - 1))}>הקודם</button>
            <button className={`btn ${styles.btn}`} onClick={() => setCurrentQuestionIndex((index) => Math.min(questions.length - 1, index + 1))}>הבא</button>
          </div>
          {currentQuestionIndex === questions.length - 1 && <div style={{ marginTop: 10, display: "flex", justifyContent: "flex-end" }}><button className={`btn primary ${styles.btn} ${styles.primary}`} onClick={() => void handleSubmit()}>שלח מבחן</button></div>}
        </div>
      ) : (
        <div className={`professionalQuizResult ${styles.result}`}>
          <div>תוצאות: <strong>{result.correctCount}/{result.total}</strong> — {result.percent}% ({result.percent} נקודות)</div>
          <div style={{ marginTop: 8 }}>מצב: {result.percent >= PASS_PERCENT ? <span className={`correct ${styles.correct}`}>עברת המבחן 🎉</span> : <span className={`wrong ${styles.wrong}`}>נכשלת — דרוש שיפור</span>}</div>
          {isSaving && <div style={{ marginTop: 8 }}>שומר תוצאה…</div>}
          {saveError && <div className={`wrong ${styles.wrong}`} style={{ marginTop: 8 }}>{saveError}</div>}
          <div style={{ marginTop: 10, display: "flex", gap: 8, justifyContent: "center" }}>
            <button className={`btn ${styles.btn}`} onClick={onClose}>סגור</button>
            <button className={`btn positive ${styles.btn} ${styles.positive}`} onClick={() => { setAnswersByQuestionId({}); setCurrentQuestionIndex(0); setIsSubmitted(false); setFinalScore(null); setSaveError(null); resetTimer(TOTAL_SECONDS); }}>נסה שוב</button>
            <button className={`btn ${styles.btn}`} style={{ background: "#f57c00", color: "#fff" }} onClick={() => { if (window.confirm("האם לאפס ולהתחיל מהתחלה?")) { void resetPool(); setAnswersByQuestionId({}); setCurrentQuestionIndex(0); setIsSubmitted(false); setFinalScore(null); resetTimer(TOTAL_SECONDS); } }}>אפס הכל</button>
          </div>
        </div>
      )}
    </div>
  );
}
