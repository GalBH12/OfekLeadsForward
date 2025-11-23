import { useEffect, useMemo, useState } from "react";
import styles from "../styles/ProfessionalQuiz.module.css";
import useProfessionalQuestionPool from "../hooks/useProfessionalQuestionPool";
import useTimer from "../hooks/useTimer";
import Timer from "../components/Timer";
import { gradeAnswers } from "../utils/grading";

const TOTAL_SECONDS = 3600;
const PASS_PERCENT = 70;

export default function ProfessionalQuizImpl(props: { onClose?: () => void }) {
  const { questions, loading, error: loadError, reportSetResults, resetPool } = useProfessionalQuestionPool();

  const [answers, setAnswers] = useState<Record<string, string[]>>({});
  const [submitted, setSubmitted] = useState(false);
  const { secondsLeft, reset } = useTimer(TOTAL_SECONDS, () => setSubmitted(true));

  useEffect(() => {
    reset(TOTAL_SECONDS);
  }, []);

  const [index, setIndex] = useState(0);
  const [finalScore, setFinalScore] = useState<{ correctCount: number; total: number; percent: number } | null>(null);

  function onSelectOption(optId: string, checked?: boolean) {
    const q = questions[index];
    const givenAns = answers[q.id] || [];
    const isMulti = q.options.filter(o => o.is_correct).length > 1;

    if (isMulti) {
      const next = new Set(givenAns);
      if (checked) next.add(optId); else next.delete(optId);
      setAnswers(prev => ({ ...prev, [q.id]: Array.from(next) }));
    } else {
      setAnswers(prev => ({ ...prev, [q.id]: [optId] }));
      setTimeout(() => {
        if (index < questions.length - 1) setIndex(i => i + 1);
      }, 250);
    }
  }

  // הטיימר ממשיך עד שמגישים!
  function handleSubmit() {
    setSubmitted(true);

    // דווח תוצאות למערכת ניהול השאלות
    const results: Record<string, boolean> = {};
    for (const q of questions) {
      const given = (answers[q.id] ?? []).slice().sort().join("|");
      const correctOpts = q.options.filter(o => o.is_correct).map(o => o.id).sort().join("|");
      results[String(q.id)] = given === correctOpts;
    }

    // חשב את הציון לפני reportSetResults
    const currentScore = {
      correctCount: Object.values(results).filter(Boolean).length,
      total: questions.length,
      percent: Math.round((Object.values(results).filter(Boolean).length / questions.length) * 100)
    };

    setFinalScore(currentScore); // 👈 שמור את הציון הסופי

    // details כמו במקראות
    const detailsArray = questions.map(q => {
      const correctIds = q.options.filter(o => o.is_correct).map(o => String(o.id));
      const correctTexts = q.options.filter(o => o.is_correct).map(o => o.text);
      const givenIds = (answers[q.id] ?? []).map(String);
      const givenTexts = q.options.filter(o => givenIds.includes(String(o.id))).map(o => o.text);
      return {
        qid: q.id,
        prompt: q.prompt,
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
        const headers: Record<string,string> = { "Content-Type": "application/json" };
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

  const result = useMemo(() => {
    if (finalScore) return { ...finalScore, score: finalScore.percent, details: [] as any[] };
    if (!questions || questions.length === 0) return { correctCount: 0, total: 0, percent: 0, score: 0, details: [] as any[] };
    return gradeAnswers(questions, answers);
  }, [questions, answers, finalScore]);

  useEffect(() => {
    // אזהרת יציאה/רענון בזמן מבחן פעיל
    const onBefore = (e: BeforeUnloadEvent) => {
      if (!submitted) {
        const msg = "יש מבחן פעיל — שינויים במבחן לא ישמרו!";
        e.returnValue = msg;
        return msg;
      }
      return undefined;
    };
    window.addEventListener("beforeunload", onBefore);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "F5" || (e.ctrlKey && e.key === "r")) {
        if (!submitted && !window.confirm("רענון יאבד את המבחן הנוכחי. האם להמשיך?")) {
          e.preventDefault();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.removeEventListener("beforeunload", onBefore);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [submitted]);

  if (loading) {
    return (
      <div style={{ padding: 20, direction: "rtl" }}>
        <h3>מטעין מבחן מקצועי…</h3>
        <p>אנא המתן.</p>
      </div>
    );
  }

  if (loadError) {
    return (
      <div style={{ padding: 20, direction: "rtl" }}>
        <h3>שגיאת טעינה</h3>
        <p>לא ניתן לטעון את שאלון המקצועי: {loadError}</p>
        <button onClick={props.onClose}>סגור</button>
      </div>
    );
  }

  if (!questions || questions.length === 0) {
    return (
      <div style={{ padding: 20, direction: "rtl" }}>
        <h3>אין שאלות זמינות</h3>
        <button onClick={props.onClose}>סגור</button>
      </div>
    );
  }

  const q = questions[index];
  const total = questions.length;
  const givenAns = answers[q.id] || [];
  const correctCountForQ = q.options.filter(o => o.is_correct).length;
  const isMulti = correctCountForQ > 1;

  return (
    <div className={styles.container} style={{ maxWidth: 840, margin: "0 auto" }}>
      <div className={styles.header}>
        <div className={styles.headerLeft}>
          <div className={styles.title} title={`מבחן מקצועי — שאלה ${index + 1} מתוך ${total}`} style={{ fontSize: '16px' }}>
            מבחן מקצועי — שאלה {index + 1} מתוך {total}
          </div>
          {!submitted && (
            <div className={styles.timerRow}>
              <div className={styles.timer}>
                <span className={styles.timerLabel}>סיום תוך</span>
                <span className={styles.timerValue}><Timer secondsLeft={secondsLeft} /></span>
              </div>
            </div>
          )}
        </div>
      </div>

      {!submitted ? (
        <>
          <div style={{ marginTop: 16, padding: 18, borderRadius: 8, background: "#fff", boxShadow: "0 1px 6px rgba(0,0,0,0.06)" }}>
            <div style={{ fontWeight: 700, marginBottom: 10 }}>{q.prompt}</div>

            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {q.options.map(opt => {
                const checked = givenAns.includes(opt.id);
                return (
                  <label
                    key={opt.id}
                    className={`${styles.optionLabel} ${checked ? styles.optionChecked : ""}`}
                  >
                    <span className={styles.optionText}>{opt.text}</span>
                    <input
                      type={isMulti ? "checkbox" : "radio"}
                      name={`q-${q.id}`}
                      checked={checked}
                      onChange={e => onSelectOption(opt.id, e.currentTarget.checked)}
                    />
                  </label>
                );
              })}
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 14, alignItems: "center", gap: 12 }}>
              <div style={{ fontSize: 13, color: "#666" }}>{index + 1}/{total}</div>
              <div style={{ width: 180, height: 8, background: "#eee", borderRadius: 6, overflow: "hidden" }}>
                <div style={{ width: `${((index + 1) / total) * 100}%`, height: "100%", background: "#1a73e8" }} />
              </div>
            </div>

            <div className={styles.controlsUnder}>
              <button className="btn" onClick={() => { if (index > 0) setIndex(i => i - 1); }}>הקודם</button>
              <button className="btn" onClick={() => { if (index < total - 1) setIndex(i => i + 1); }}>הבא</button>
            </div>

            <div style={{ marginTop: 10, display: "flex", justifyContent: "flex-end" }}>
              {index === total - 1 ? (
                <button className="btn primary" onClick={handleSubmit}>שלח מבחן</button>
              ) : null}
            </div>
          </div>
        </>
      ) : (
        <div className={styles.result}>
          <div>
            תוצאות: <strong>{result.correctCount}/{result.total}</strong> — {result.percent}% ({result.score} נקודות)
          </div>
          <div style={{ marginTop: 8 }}>
            מצב:{" "}
            {result.percent >= PASS_PERCENT ? (
              <span className="correct">עברת המבחן 🎉</span>
            ) : (
              <span className="wrong">נכשלת — דרוש שיפור</span>
            )}
          </div>
          <div style={{ marginTop: 10, display: "flex", gap: 8, justifyContent: "center" }}>
            <button className="btn" onClick={props.onClose}>סגור</button>
            <button
              className="btn positive"
              onClick={() => {
                setAnswers({});
                setIndex(0);
                setSubmitted(false);
                setFinalScore(null);
                reset(TOTAL_SECONDS);
              }}
            >
              נסה שוב
            </button>
            <button
              className="btn"
              onClick={() => {
                if (window.confirm("האם לאפס את כל ההיסטוריה ולהתחיל מהתחלה?")) {
                  resetPool();
                  setAnswers({});
                  setIndex(0);
                  setSubmitted(false);
                  setFinalScore(null);
                  reset(TOTAL_SECONDS);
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