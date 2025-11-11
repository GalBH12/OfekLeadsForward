import { useState, useEffect, useRef, useMemo } from "react";
import useMikrahotQuestionPool from "../hooks/useMikrahotQuestionPool";
import styles from "../styles/ProfessionalQuiz.module.css";
import Timer from "../components/Timer";

const TOTAL_SECONDS = 3600;
const PASS_PERCENT = 75;
const STORAGE_KEY = "pq_state_v1";
const OPEN_FLAG = "professional_quiz_open";

export default function MikrahotQuizPage(_props: { onOpenResults?: () => void; onClose?: () => void }) {
  const { questions, loading, error, reportSetResults, resetPool } = useMikrahotQuestionPool();
  const { onClose } = _props;

  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string[]>>({});
  const [showResult, setShowResult] = useState(false);
  const [showResultModal, setShowResultModal] = useState(false);
  const [savingResult, setSavingResult] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [, setSavedTestId] = useState<string | null>(null);
  const DEFAULT_DURATION = TOTAL_SECONDS;
  const [remaining, setRemaining] = useState<number>(DEFAULT_DURATION);
  const startedAtRef = useRef<number | null>(null);

  useEffect(() => {
    if (!questions.length) {
      setIdx(0);
      return;
    }
    if (idx >= questions.length || idx < 0) {
      setIdx(0);
    }
  }, [questions, idx]);

  // restore/save basic state
  useEffect(() => {
      try {
         try { localStorage.removeItem(STORAGE_KEY); } catch {}
          const raw = localStorage.getItem(STORAGE_KEY);
          if (raw) {
              const saved = JSON.parse(raw) as any;
              if (saved?.answers) setAnswers(saved.answers);
              if (typeof saved?.index === "number") setIdx(saved.index);
              if (saved?.startedAt) {
                  startedAtRef.current = saved.startedAt;
                  const elapsed = Math.floor((Date.now() - saved.startedAt) / 1000);
                  const rem = Math.max(TOTAL_SECONDS - elapsed, 0);
                  setRemaining(rem);
                  if (rem <= 0) setShowResult(true);
              } else {
                  startedAtRef.current = Date.now();
              }
          } else {
              startedAtRef.current = Date.now();
          }
      } catch {
          startedAtRef.current = Date.now();
      }
      try { localStorage.setItem(OPEN_FLAG, "1"); } catch {}
      
      // beforeunload warning
      const onBefore = (e: BeforeUnloadEvent) => {
          if (!showResult) {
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
              if (!showResult && !window.confirm("רענון יאבד את המבחן הנוכחי. האם להמשיך?")) {
                  e.preventDefault();
              }
          }
      };
      window.addEventListener("keydown", onKeyDown);
      
      return () => {
          window.removeEventListener("beforeunload", onBefore);
          window.removeEventListener("keydown", onKeyDown);
          try { localStorage.removeItem(OPEN_FLAG); } catch {}
      };
  }, [showResult]);

  useEffect(() => {
      const persist = () => {
          try {
              const toSave = { answers, index: idx, startedAt: startedAtRef.current || Date.now(), completed: showResult || false };
              localStorage.setItem(STORAGE_KEY, JSON.stringify(toSave));
          } catch {}
      };
      const t = window.setTimeout(persist, 200);
      return () => window.clearTimeout(t);
  }, [answers, idx, showResult]);

  useEffect(() => {
      if (!questions || questions.length === 0) {
          setRemaining(DEFAULT_DURATION);
          return;
      }
      if (!startedAtRef.current) {
          startedAtRef.current = Date.now();
          setRemaining(DEFAULT_DURATION);
      }
  }, [questions]);

  useEffect(() => {
      if (showResult) return;
      if (!questions.length) return;
      const t = setInterval(() => {
          setRemaining((r) => {
              if (r <= 1) {
                  setShowResult(true);
                  clearInterval(t);
                  return 0;
              }
              return r - 1;
          });
      }, 1000);
      return () => clearInterval(t);
  }, [questions, showResult]);

  async function submitResult() {
    if (savingResult) return;
    setSavingResult(true);
    setSaveError(null);

    // דווח תוצאות למערכת ניהול השאלות
    const results: Record<string, boolean> = {};
    for (const q of questions) {
      const given = (answers[q.id] ?? []).slice().sort().join("|");
      const correctOpts = (q.options ?? []).filter((o: any) => o.is_correct).map((o: any) => o.id).sort().join("|");
      results[String(q.id)] = given === correctOpts;
    }
    
    // 👇 חשב את הציון לפני reportSetResults (כי זה ישנה את questions!)
    const currentScore = {
      correct: Object.values(results).filter(Boolean).length,
      total: questions.length,
      percent: Math.round((Object.values(results).filter(Boolean).length / questions.length) * 100)
    };

    const detailsArray = (questions || []).map((q: any) => {
      const correctIds = (q.options ?? []).filter((o: any) => o.is_correct).map((o: any) => String(o.id));
      const correctTexts = (q.options ?? []).filter((o: any) => o.is_correct).map((o: any) => o.text);
      const givenIds = (answers[q.id] ?? []).map(String);
      const givenTexts = (q.options ?? []).filter((o: any) => givenIds.includes(String(o.id))).map((o: any) => o.text);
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
      correctCount: currentScore.correct,
      total: currentScore.total,
      details: detailsArray,
    };

    try {
      const token = localStorage.getItem("token") || localStorage.getItem("authToken") || localStorage.getItem("jwt");
      const headers: Record<string,string> = { "Content-Type": "application/json" };
      if (token) headers["Authorization"] = `Bearer ${token}`;

      const res = await fetch("/api/mikrahot-tests?t=" + Date.now(), {
        method: "POST",
        headers,
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: "failed" }));
        throw new Error(err?.error || res.statusText || "Failed to save");
      }

      const json = await res.json();
      setSavedTestId(json._id || (json && json.id) || null);
      
      // 👇 שמור את הציון הנוכחי ל-state לפני שה-questions משתנים
      setFinalScore(currentScore);
      
      // 👇 רק עכשיו דווח תוצאות (זה יביא שאלות חדשות)
      reportSetResults(results);
      
    } catch (err: any) {
      console.error("Save mikrahot test failed:", err);
      setSaveError(err?.message || "שגיאה בששמירה");
    } finally {
      setSavingResult(false);
      setShowResultModal(true);
    }
  }

  // 👇 הוסף state לציון הסופי
  const [finalScore, setFinalScore] = useState<{ correct: number; total: number; percent: number } | null>(null);

  const score = useMemo(() => {
      // 👇 אם יש ציון סופי, השתמש בו (זה הציון האמיתי)
      if (finalScore) return finalScore;
      
      if (!questions.length) return { correct: 0, total: 0, percent: 0 };
      let correct = 0;
      const total = questions.length;
      for (const question of questions) {
          const given = (answers[question.id] ?? []).slice().sort().join("|");
          const correctOpts = (question.options ?? []).filter((o: any) => o.is_correct).map((o: any) => o.id).sort().join("|");
          if (given && given === correctOpts) correct++;
      }
      return { correct, total, percent: Math.round((correct / total) * 100) };
  }, [questions, answers, finalScore]);

  if (loading) return <div style={{ padding: 20 }}>טוען שאלות…</div>;
  if (error) return <div style={{ padding: 20, color: "crimson" }}>שגיאה: {error}</div>;
  if (!questions || questions.length === 0) return <div style={{ padding: 20 }}>אין שאלות</div>;

  const q = questions[idx] ?? { id: "__noq", prompt: "", options: [] };
  const correctCountForQ = (q.options ?? []).filter((o: any) => o.is_correct).length;
  const isMulti = (q.type === "multiple" || q.type === "multi") || correctCountForQ > 1;

  function updateAnswer(qid: string, ids: string[]) {
      setAnswers(prev => ({ ...prev, [qid]: ids }));
  }

  const total = questions.length;
  const progressPercent = Math.round(((idx + 1) / total) * 100);

  const outerCenter: React.CSSProperties = { display: "flex", justifyContent: "center", padding: "36px 12px" };
  const frameStyle: React.CSSProperties = {
    width: "min(1200px, 98vw)",
    maxWidth: "1200px",
    background: "linear-gradient(180deg,#fff,#fbfdff)",
    borderRadius: 18,
    padding: 28,
    boxShadow: "0 18px 40px rgba(23,42,69,0.08)"
  };
  const cardStyle: React.CSSProperties = {
    background: "#fff",
    borderRadius: 12,
    padding: 24,
    boxShadow: "0 6px 18px rgba(8,15,52,0.06)"
  };
  const optionStyle: React.CSSProperties = {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    padding: "14px 5px",
    borderRadius: 10,
    border: "1px solid #e9eef7",
    background: "#fff",
    cursor: "pointer"
  };

  return (
      <div className={styles.overlay} style={{ padding: 0 }}>
          <div style={outerCenter}>
              <div style={frameStyle}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                      <div style={{ textAlign: "right" }}>
                        <div style={{ fontStyle: "bold",fontSize: 20, fontWeight: 800, color: "#111" }}>מבחן מקראות — שאלה <span>{idx + 1}</span> מתוך <span>{total}</span></div>
                        <div style={{ marginTop: 6, fontSize: 13, color: "#1976d2", fontWeight: 700, display: "inline-flex", alignItems: "center", gap: 8, direction: "rtl" }}>
                            <span style={{ color: "#666", marginLeft: 0 }}>סיום תוך</span>
                            <span><Timer secondsLeft={remaining} /></span>
                        </div>
                      </div>
                  </div>

                  <div style={cardStyle}>
                      <div style={{ textAlign: "center", fontWeight: 800, fontSize: 20, marginBottom: 14 }}>{q.prompt}</div>

                      <div style={{ display: "grid", gap: 10 }}>
                          {(q.options ?? []).map((opt: any) => {
                              const selected = (answers[q.id] ?? []).includes(String(opt.id));

                              return (
                                  <label
                                      key={opt.id}
                                      style={{
                                          ...optionStyle,
                                          display: "flex",
                                          width: "100%",
                                          flexDirection: "row-reverse",
                                          alignItems: "center",
                                          border: selected ? "2px solid #1976d2" : optionStyle.border,
                                          background: selected ? "#e8f0ff" : optionStyle.background,
                                          cursor: "pointer",
                                          userSelect: "none",
                                      }}
                                  >
                                      <div style={{ textAlign: "right", flex: 1, marginRight: 12 }}>
                                          {opt.text}
                                      </div>

                                      <div style={{ width: 28, height: 28, display: "flex", alignItems: "center", justifyContent: "center" }}>
                                          <input
                                              type={isMulti ? "checkbox" : "radio"}
                                              checked={selected}
                                              onChange={() => {
                                                  if (isMulti) {
                                                      const cur = answers[q.id] ?? [];
                                                      const s = new Set(cur);
                                                      if (s.has(String(opt.id))) s.delete(String(opt.id)); else s.add(String(opt.id));
                                                      updateAnswer(q.id, Array.from(s));
                                                  } else {
                                                      updateAnswer(q.id, [String(opt.id)]);
                                                      setTimeout(() => { if (idx < total - 1) setIdx(i => i + 1); }, 200);
                                                  }
                                              }}
                                          />
                                      </div>
                                  </label>
                              );
                          })}
                      </div>

                      <div style={{ marginTop: 14, display: "flex", alignItems: "center", gap: 12, justifyContent: "space-between" }}>
                          <div style={{fontSize: 13, color: "#666", minWidth: 56, textAlign: "right" }}>{idx + 1}/{total}</div>
                          <div style={{flex: 1, height: 8, background: "#f0f3f8", borderRadius: 8, overflow: "hidden", marginRight: 2 }}>
                              <div style={{ width: `${progressPercent}%`, height: "100%", background: "#1976d2", transition: "width .25s ease" }} />
                          </div>
                      </div>

                      <div style={{ display: "flex", gap: 12, justifyContent: "center", alignItems: "center", marginTop: 16 }}>
                          <button
                              className="btn navButton"
                              onClick={() => setIdx(i => Math.max(i - 1, 0))}
                              disabled={idx === 0}
                              aria-disabled={idx === 0}
                          >
                              הקודם
                          </button>

                          <button
                              className="btn navButton"
                              onClick={() => setIdx(i => Math.min(i + 1, total - 1))}
                              disabled={idx === total - 1}
                              aria-disabled={idx === total - 1}
                          >
                              הבא
                          </button>

                          {idx === total - 1 && (
                            <button
                              className="btn primary navButton"
                              onClick={() => submitResult()}
                              style={{ minWidth: 140 }}
                              disabled={savingResult}
                              aria-disabled={savingResult}
                            >
                              {savingResult ? "שומר..." : "שמור ושלח"}
                            </button>
                          )}
                      </div>
                  </div>

                    {showResultModal && (
                        <div style={{
                            position: "fixed",
                            left: 0, top: 0, right: 0, bottom: 0,
                            background: "rgba(0,0,0,0.45)",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            zIndex: 9999
                        }}>
                            <div style={{
                                width: 920,
                                maxWidth: "94vw",
                                background: "#fff",
                                borderRadius: 12,
                                padding: 20,
                                boxShadow: "0 24px 60px rgba(2,12,30,0.45)",
                                textAlign: "center"
                            }}>
                                <div style={{ fontSize: 20, fontWeight: 800, marginBottom: 8 }}>תוצאות המבחן</div>
                                <div style={{ marginTop: 6, fontSize: 16 }}>תוצאה: <strong>{score.correct} / {score.total}</strong> <strong>תשובות נכונות</strong></div>
                                <div style={{ marginTop: 6, fontSize: 16, fontWeight: 700 }}>ציון: <strong>{score.percent} / 100</strong></div>
                                {savingResult && <div style={{ marginTop: 8, color: "#1976d2" }}>שומר לתיקיית המבחנים...</div>}
                                {saveError && <div style={{ marginTop: 8, color: "#d32f2f" }}>{saveError}</div>}
                                <div style={{ marginTop: 10 }}>
                                    {score.percent >= PASS_PERCENT ? (
                                        <div style={{ color: "#0f9d58", fontWeight: 800 }}>עברת המבחן 🎉 (נדרש {PASS_PERCENT}%)</div>
                                    ) : (
                                        <div style={{ color: "#d32f2f", fontWeight: 800 }}>נכשלת — דרוש {PASS_PERCENT}% לעבור</div>
                                    )}
                                </div>

                                <div style={{ display: "flex", gap: 12, justifyContent: "center", marginTop: 18 }}>
                                    <button
                                        className="btn"
                                        onClick={() => {
                                            try { localStorage.removeItem(STORAGE_KEY); } catch {}
                                            try { localStorage.removeItem(OPEN_FLAG); } catch {}
                                            setShowResult(true);
                                            setShowResultModal(false);
                                            onClose?.();
                                        }}
                                    >
                                        סגור
                                    </button>
                                    <button
                                        className="btn positive"
                                        onClick={() => {
                                            // נסה שוב: אפס הכל כולל הציון הסופי
                                            setAnswers({});
                                            setIdx(0);
                                            setShowResultModal(false);
                                            setShowResult(false);
                                            setFinalScore(null); // 👈 אפס את הציון הסופי
                                            startedAtRef.current = Date.now();
                                            setRemaining(DEFAULT_DURATION);
                                            try { localStorage.removeItem(STORAGE_KEY); } catch {}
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
                                                setIdx(0);
                                                setShowResultModal(false);
                                                setShowResult(false);
                                                setFinalScore(null); // 👈 אפס את הציון הסופי
                                                startedAtRef.current = Date.now();
                                                setRemaining(DEFAULT_DURATION);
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