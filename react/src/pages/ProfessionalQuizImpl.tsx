import { useEffect, useMemo, useRef, useState } from "react";
import styles from "../styles/ProfessionalQuiz.module.css";
import type { Question } from "../types";
import { shuffleArray } from "../utils/shuffle";
import useTimer from "../hooks/useTimer";
import Timer from "../components/Timer";
import { gradeAnswers } from "../utils/grading";

const TOTAL_SECONDS = 3600;
const PASS_PERCENT = 70;
const STORAGE_KEY = "pq_state_v1";
const OPEN_FLAG = "professional_quiz_open";

type SavedState = {
  questions?: Question[];
  index?: number;
  answers?: Record<string, string[]>;
  startedAt?: number;
  completed?: boolean;
};

export default function ProfessionalQuizImpl(props: { onClose?: () => void }) {
  const [questions, setQuestions] = useState<Question[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [answers, setAnswers] = useState<Record<string, string[]>>({});
  const [, setShowCorrectFor] = useState<Record<string, boolean>>({});
  const [submitted, setSubmitted] = useState(false);
  const { secondsLeft, reset } = useTimer(TOTAL_SECONDS, () => setSubmitted(true));

  const [index, setIndex] = useState(0); // current question index
  const startedAtRef = useRef<number | null>(null);
  const mountedRef = useRef(true);
  const restoredFromStorageRef = useRef(false);

  // mark quiz in-progress so outer wrapper can block exit
  useEffect(() => {
    try {
      localStorage.setItem("pq_in_progress", "1");
      localStorage.removeItem("pq_allow_exit");
      // do NOT set professional_quiz_open — prevent auto-reopen after refresh
      localStorage.removeItem(OPEN_FLAG);
    } catch {}
    return () => {
      try {
        localStorage.removeItem("pq_in_progress");
        localStorage.removeItem("pq_allow_exit");
        localStorage.removeItem(OPEN_FLAG);
      } catch {}
    };
  }, []);

  // --- restore from storage immediately if possible (prevents reshuffle / timer reset) ---
  useEffect(() => {
    mountedRef.current = true;

    // Try to read saved state synchronously first
    let saved: SavedState | null = null;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) saved = JSON.parse(raw) as SavedState;
    } catch (e) {
      console.debug("pq: failed to parse saved state", e);
    }

    if (saved && Array.isArray(saved.questions) && saved.questions.length) {
      console.debug("pq: restoring saved quiz from storage");
      restoredFromStorageRef.current = true;
      // Restore immediately so UI/timer reflect exact saved state
      setQuestions(saved.questions);
      if (saved.answers) setAnswers(saved.answers);
      if (typeof saved.index === "number") setIndex(saved.index);
      if (saved.completed) setSubmitted(true);
      if (saved.startedAt) {
        startedAtRef.current = saved.startedAt;
        const elapsed = Math.floor((Date.now() - saved.startedAt) / 1000);
        const left = Math.max(0, TOTAL_SECONDS - elapsed);
        reset(left);
      } else {
        startedAtRef.current = Date.now();
        reset(TOTAL_SECONDS);
      }
    }

    // Fetch question bank in background but DO NOT overwrite restored questions
    (async () => {
      try {
        const base = import.meta.env.BASE_URL || "/";
        const resp = await fetch(`${base}data/question_bank_miktzohi.json?t=${Date.now()}`);
        if (!resp.ok) throw new Error(`Failed to fetch question bank: ${resp.status}`);
        const data = (await resp.json()) as Question[];

        if (!mountedRef.current) return;

        // Double-check localStorage now — if a saved quiz exists, keep it.
        try {
          const rawNow = localStorage.getItem(STORAGE_KEY);
          if (rawNow) {
            const savedNow = JSON.parse(rawNow) as SavedState;
            if (savedNow && Array.isArray(savedNow.questions) && savedNow.questions.length) {
              console.debug("pq: saved state present after fetch — skipping overwrite");
              restoredFromStorageRef.current = true;
              return;
            }
          }
        } catch (e) {
          console.debug("pq: unable to check storage after fetch", e);
        }

        // otherwise choose/shuffle now
        const copy = data.slice();
        const chosen = shuffleArray(copy).slice(0, 40);
        chosen.forEach(q => {
          if (q.shuffle_options !== false) q.options = shuffleArray(q.options);
        });
        setQuestions(chosen);
        startedAtRef.current = Date.now();
        reset(TOTAL_SECONDS);
        // persist initial state
        persistStateNow({
          questions: chosen,
          index: 0,
          answers: {},
          startedAt: startedAtRef.current,
          completed: false,
        });
      } catch (err: any) {
        console.error("Failed to load question bank", err);
        if (mountedRef.current) setLoadError(String(err?.message ?? err));
      }
    })();

    // persist on unload
    const onBefore = () => {
      persistStateNow();
    };
    window.addEventListener("beforeunload", onBefore);

    return () => {
      mountedRef.current = false;
      window.removeEventListener("beforeunload", onBefore);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // debounced persist
  const persistTimeout = useRef<number | null>(null);
  function persistState(state?: SavedState) {
    if (persistTimeout.current) {
      window.clearTimeout(persistTimeout.current);
    }
    persistTimeout.current = window.setTimeout(() => {
      try {
        const cur: SavedState = {
          questions: state?.questions ?? questions ?? undefined,
          index: state?.index ?? index,
          answers: state?.answers ?? answers,
          startedAt: state?.startedAt ?? startedAtRef.current ?? Date.now(),
          completed: state?.completed ?? submitted,
        };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(cur));
      } catch (e) {
        // ignore
      }
    }, 150);
  }

  // replace persistStateNow with stronger version that verifies the write
  function persistStateNow(state?: SavedState) {
    try {
      const cur: SavedState = {
        questions: state?.questions ?? questions ?? undefined,
        index: state?.index ?? index,
        answers: state?.answers ?? answers,
        startedAt: state?.startedAt ?? startedAtRef.current ?? Date.now(),
        completed: state?.completed ?? submitted,
      };
      const str = JSON.stringify(cur);
      localStorage.setItem(STORAGE_KEY, str);

      // verify write immediately (logs only)
      try {
        const check = localStorage.getItem(STORAGE_KEY);
        if (check !== str) {
          console.warn("pq: persisted value mismatch", { expected: str, actual: check });
        } else {
          console.debug("pq: persisted state OK", { size: str.length, questions: cur.questions?.length ?? 0 });
        }
      } catch (e) {
        console.warn("pq: verify persist failed", e);
      }
    } catch (e) {
      console.warn("pq: persist failed", e);
    }
  }

  function updateAnswer(qid: string, ids: string[]) {
    setAnswers(prev => {
      const next = { ...prev, [qid]: ids };
      // persist immediately so refresh won't lose it
      persistStateNow({ answers: next });
      return next;
    });
    const q = questions?.find(x => x.id === qid);
    if (!q) return;
    const correctIds = q.options.filter(o => o.is_correct).map(o => o.id).sort();
    const given = ids.slice().sort();
    setShowCorrectFor(prev => ({ ...prev, [qid]: JSON.stringify(correctIds) !== JSON.stringify(given) }));
  }

  function handleSubmit() {
    // reveal answers in UI
    setSubmitted(true);
    const reveal: Record<string, boolean> = {};
    questions?.forEach(q => (reveal[q.id] = true));
    setShowCorrectFor(reveal);

    // build detailed per-question info: prompt, given answer texts, correct answer texts
    const details = (questions ?? []).map(q => {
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

    // send result to server (non-blocking)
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
      localStorage.removeItem(OPEN_FLAG); // no longer need to reopen after refresh
      window.dispatchEvent(new Event("professionalQuizFinished"));
    } catch {}
    persistState({ completed: true });
  }, [submitted]);

  // persist index changes immediately
  useEffect(() => {
    persistStateNow();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);

  // ensure that when questions become available we persist them immediately
  useEffect(() => {
    if (!questions) return;
    // persist full state now so refresh will restore exact questions + startedAt
    persistStateNow();
    console.debug("pq: questions set -> persisted immediately", { count: questions.length });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [questions]);

  const result = useMemo(() => {
    if (!questions) return { correctCount: 0, total: 0, percent: 0, score: 0, details: [] as any[] };
    return gradeAnswers(questions, answers);
  }, [questions, answers]);

  if (loadError) {
    return (
      <div style={{ padding: 20, direction: "rtl" }}>
        <h3>שגיאת טעינה</h3>
        <p>לא ניתן לטעון את שאלון המקצועי: {loadError}</p>
        <button onClick={() => { localStorage.removeItem(OPEN_FLAG); props.onClose?.(); }}>סגור</button>
      </div>
    );
  }

  if (!questions) {
    return (
      <div style={{ padding: 20, direction: "rtl" }}>
        <h3>מטעין מבחן מקצועי…</h3>
        <p>אנא המתן.</p>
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
      // auto-advance after a short delay for single-choice
      setTimeout(() => {
        if (index < total - 1) setIndex(i => i + 1);
      }, 250);
    }
  }

  return (
    <div className={styles.container} style={{ maxWidth: 840, margin: "0 auto" }}>
      <div className={styles.header}>
        <div className={styles.headerLeft}>
          <div className={styles.title} title={`מבחן מקצועי — שאלה ${index + 1} מתוך ${total}`}>
            מבחן מקצועי — שאלה {index + 1} מתוך {total}
          </div>

          {/* timer row - label and timer on same line */}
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

            {/* progress */}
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
          <div style={{ marginTop: 10 }}>
            <button className="btn" onClick={() => { localStorage.removeItem(STORAGE_KEY); localStorage.removeItem(OPEN_FLAG); props.onClose?.(); }}>סגור</button>
            <button className="btn positive" onClick={() => { localStorage.removeItem(STORAGE_KEY); window.location.reload(); }}>נסה שוב</button>
          </div>
        </div>
      )}
    </div>
  );
}