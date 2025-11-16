import { useEffect, useMemo, useRef, useState } from "react";
import styles from "../styles/ProfessionalQuiz.module.css";
import useProfessionalQuestionPool from "../hooks/useProfessionalQuestionPool";
import useTimer from "../hooks/useTimer";
import Timer from "../components/Timer";
import { gradeAnswers } from "../utils/grading";

const TOTAL_SECONDS = 3600;
const PASS_PERCENT = 70;
const STORAGE_KEY = "pq_state_v1";
const OPEN_FLAG = "professional_quiz_open";

export default function ProfessionalQuizImpl(props: { onClose?: () => void }) {
  const { questions, loading, error: loadError, reportSetResults, resetPool } = useProfessionalQuestionPool();

  const [answers, setAnswers] = useState<Record<string, string[]>>({});
  const [, setShowCorrectFor] = useState<Record<string, boolean>>({});
  const [submitted, setSubmitted] = useState(false);
  const { secondsLeft, reset } = useTimer(TOTAL_SECONDS, () => setSubmitted(true));

  const [index, setIndex] = useState(0);
  const startedAtRef = useRef<number | null>(null);

  // mark quiz in-progress
  useEffect(() => {
    try {
      localStorage.setItem("pq_in_progress", "1");
      localStorage.removeItem("pq_allow_exit");
      localStorage.removeItem(OPEN_FLAG);
    } catch {}

    // beforeunload warning
    const onBefore = (e: BeforeUnloadEvent) => {
      if (!submitted) {
        const msg = "יש מבחן פעיל — שינויים במבחן לא ישמרו!";
        e.returnValue = msg;
        return msg;
      }
      return undefined;
    };
    window.addEventListener("beforeunload", onBefore);

    // F5 warning
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "F5" || (e.ctrlKey && e.key === "r")) {
        if (!submitted && !window.confirm("רענון יאבד את את המבחן הנוכחי. האם להמשיך?")) {
          e.preventDefault();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.removeEventListener("beforeunload", onBefore);
      window.removeEventListener("keydown", onKeyDown);
      try {
        localStorage.removeItem("pq_in_progress");
        localStorage.removeItem("pq_allow_exit");
        localStorage.removeItem(OPEN_FLAG);
      } catch {}
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [submitted]);

  // restore basic state (answers/index) from storage
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const saved = JSON.parse(raw);
        if (saved?.answers) setAnswers(saved.answers);
        if (typeof saved?.index === "number") setIndex(saved.index);
        if (saved?.startedAt) {
          startedAtRef.current = saved.startedAt;
          const elapsed = Math.floor((Date.now() - saved.startedAt) / 1000);
          const left = Math.max(0, TOTAL_SECONDS - elapsed);
          reset(left);
        } else {
          startedAtRef.current = Date.now();
          reset(TOTAL_SECONDS);
        }
      } else {
        startedAtRef.current = Date.now();
        reset(TOTAL_SECONDS);
      }
    } catch {}

    const onBefore = () => persistStateNow();
    window.addEventListener("beforeunload", onBefore);
    return () => window.removeEventListener("beforeunload", onBefore);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // debounced persist
  const persistTimeout = useRef<number | null>(null);
  function persistState() {
    if (persistTimeout.current) {
      window.clearTimeout(persistTimeout.current);
    }
    persistTimeout.current = window.setTimeout(() => {
      try {
        const cur = {
          index,
          answers,
          startedAt: startedAtRef.current ?? Date.now(),
          completed: submitted,
        };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(cur));
      } catch (e) {
        // ignore
      }
    }, 150);
  }

  // replace persistStateNow with stronger version that verifies the write
  function persistStateNow() {
    try {
      const cur = {
        index,
        answers,
        startedAt: startedAtRef.current ?? Date.now(),
        completed: submitted,
      };
      const str = JSON.stringify(cur);
      localStorage.setItem(STORAGE_KEY, str);
    } catch (e) {
      console.warn("pq: persist failed", e);
    }
  }

  function updateAnswer(qid: string, ids: string[]) {
    setAnswers(prev => {
      const next = { ...prev, [qid]: ids };
      persistStateNow();
      return next;
    });
    const q = questions.find(x => x.id === qid);
    if (!q) return;
    const correctIds = q.options.filter(o => o.is_correct).map(o => o.id).sort();
    const given = ids.slice().sort();
    setShowCorrectFor(prev => ({ ...prev, [qid]: JSON.stringify(correctIds) !== JSON.stringify(given) }));
  }

  function handleSubmit() {
    setSubmitted(true);
    const reveal: Record<string, boolean> = {};
    questions.forEach(q => (reveal[q.id] = true));
    setShowCorrectFor(reveal);

    // דווח תוצאות למערכת ניהול השאלות
    const results: Record<string, boolean> = {};
    for (const q of questions) {
      const givenIds = (answers[q.id] ?? []).sort();
      const correctIds = q.options.filter(o => o.is_correct).map(o => o.id).sort();
      results[String(q.id)] = JSON.stringify(givenIds) === JSON.stringify(correctIds);
    }
    reportSetResults(results);

    const details = questions.map(q => {
      const givenIds = answers[q.id] ?? [];
      const givenTexts = givenIds.map(id => q.options.find(o => o.id === id)?.text ?? id);
      const correctOptions = q.options.filter(o => o.is_correct);
      const correctIds = correctOptions.map(o => o.id);
      const correctTexts = correctOptions.map(o => o.text);
      return {
        qid: q.id,
        prompt: q.prompt,
        givenIds,
        givenTexts,
        correctIds,
        correctTexts,
      };
    });

    (async () => {
      try {
        const token = localStorage.getItem("token") || localStorage.getItem("authToken");
        const payload = {
          score: result.score,
          percent: result.percent,
          correctCount: result.correctCount,
          total: result.total,
          details,
        };
        await fetch("/api/professional-tests", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify(payload),
        });
      } catch (e) {
        console.warn("Failed to send test result", e);
      }
    })();
  }

  // when submitted allow exit and clear open flag
  useEffect(() => {
    if (!submitted) return;
    try {
      localStorage.removeItem("pq_in_progress");
      localStorage.setItem("pq_allow_exit", "1");
      localStorage.removeItem(OPEN_FLAG);
      window.dispatchEvent(new Event("professionalQuizFinished"));
    } catch {}
    persistState();
  }, [submitted]);

  // persist index changes immediately
  useEffect(() => {
    persistStateNow();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);

  const result = useMemo(() => {
    if (!questions || questions.length === 0) return { correctCount: 0, total: 0, percent: 0, score: 0, details: [] as any[] };
    return gradeAnswers(questions, answers);
  }, [questions, answers]);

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
        <button onClick={() => { localStorage.removeItem(OPEN_FLAG); props.onClose?.(); }}>סגור</button>
      </div>
    );
  }

  if (!questions || questions.length === 0) {
    return (
      <div style={{ padding: 20, direction: "rtl" }}>
        <h3>אין שאלות זמינות</h3>
        <button onClick={() => { localStorage.removeItem(OPEN_FLAG); props.onClose?.(); }}>סגור</button>
      </div>
    );
  }

  const q = questions[index];
  const total = questions.length;
  const givenAns = answers[q.id] || [];
  const correctCountForQ = q.options.filter(o => o.is_correct).length;
  const isMulti = correctCountForQ > 1;

  function onSelectOption(optId: string, checked?: boolean) {
    if (isMulti) {
      const next = new Set(givenAns);
      if (checked) next.add(optId); else next.delete(optId);
      updateAnswer(q.id, Array.from(next));
    } else {
      updateAnswer(q.id, [optId]);
      setTimeout(() => {
        if (index < total - 1) setIndex(i => i + 1);
      }, 250);
    }
  }

  return (
    <div className={styles.container} style={{ maxWidth: 840, margin: "0 auto" }}>
      <div className={styles.header}>
        <div className={styles.headerLeft}>
          <div className={styles.title} title={`מבחן מקצועי — שאלה ${index + 1} מתוך ${total}`} style={{ fontSize: '16px' }}>
            מבחן מקצועי — שאלה {index + 1} מתוך {total}
          </div>

          <div className={styles.timerRow}>
            <div className={styles.timer}>
              <span className={styles.timerLabel}>סיום תוך</span>
              <span className={styles.timerValue}><Timer secondsLeft={secondsLeft} /></span>
            </div>
          </div>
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
            <button className="btn" onClick={() => { localStorage.removeItem(STORAGE_KEY); localStorage.removeItem(OPEN_FLAG); props.onClose?.(); }}>סגור</button>
            <button
              className="btn positive"
              onClick={() => {
                localStorage.removeItem(STORAGE_KEY);
                setAnswers({});
                setIndex(0);
                setSubmitted(false);
                startedAtRef.current = Date.now();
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
                  localStorage.removeItem(STORAGE_KEY);
                  setAnswers({});
                  setIndex(0);
                  setSubmitted(false);
                  startedAtRef.current = Date.now();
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