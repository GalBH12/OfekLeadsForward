import { useState, useEffect } from "react";
import { episodesProfessional } from "../data/miktzohiEpisodes";
import { episodesMikrahot } from "../data/mikrahotEpisodes";

function QuestionsModal({ questions, onClose, episodeId, category }: { questions: any[]; onClose: () => void; episodeId: number | string; category: string }) {
  // Prevent background scroll when modal is open
  useEffect(() => {
    const original = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = original;
    };
  }, []);

  const [current, setCurrent] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [showResult, setShowResult] = useState(false);
  const [answers, setAnswers] = useState<(number | null)[]>(Array(questions.length).fill(null));
  const [finished, setFinished] = useState(false);

  useEffect(() => {
    if (showResult && current < questions.length - 1) {
      const timeout = setTimeout(() => {
        setAnswers(ans => {
          const next = [...ans];
          next[current] = selected;
          return next;
        });
        setShowResult(false);
        setSelected(null);
        setCurrent(c => c + 1);
      }, 2000); // 2 שניות
      return () => clearTimeout(timeout);
    }
    // בסיום המבחן לא לעשות כלום
  }, [showResult, current, questions.length, selected]);

  const markQuizAnswered = async () => {
    const token = localStorage.getItem("token");
    if (!token || !episodeId) return;
    // מצא את שם הפרק לפי id
    let episodeTitle = "";
    if (category === "professional") {
      const ep = episodesProfessional.find((e: any) => String(e.id) === String(episodeId));
      episodeTitle = ep?.title || `פרק ${episodeId}`;
    } else if (category === "mikrahot") {
      const ep = episodesMikrahot.find((e: any) => String(e.id) === String(episodeId));
      episodeTitle = ep?.title || `פרק ${episodeId}`;
    }
    try {
      await fetch("/api/booklet-progress", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          category,
          episodeId,
          title: episodeTitle,
          quizAnswered: true
        })
      });
    } catch {}
  };

  if (!questions || questions.length === 0) {
    return (
      <div style={{
        position: "fixed",
        top: 0, left: 0, width: "100vw", height: "100vh",
        background: "rgba(0,0,0,0.8)",
        zIndex: 10001,
        display: "flex",
        alignItems: "center",
        justifyContent: "center"
      }}>
        <div style={{
          background: "#fff",
          borderRadius: 12,
          padding: 32,
          minWidth: 320,
          maxWidth: 400,
          boxShadow: "0 0 24px #000",
          textAlign: "center"
        }}>
          <div>אין שאלות לפרק זה.</div>
          <button
            style={{
              background: "#c00",
              color: "#fff",
              border: "none",
              borderRadius: 4,
              padding: "8px 16px",
              fontSize: "1em",
              cursor: "pointer",
              marginTop: 16,
            }}
            onClick={onClose}
          >
            סגור
          </button>
        </div>
      </div>
    );
  }

  // סיום המבחן - הצגת תוצאות
  if (finished) {
    const wrong = questions
      .map((q, i) => ({
        ...q,
        userAnswer: answers[i]
      }))
      .filter(q => q.userAnswer !== q.answer);

    const correctCount = questions.length - wrong.length;
    const grade = Math.round((correctCount / questions.length) * 100);

    return (
      <div style={{
        position: "fixed",
        top: 0, left: 0, width: "100vw", height: "100vh",
        background: "rgba(0, 0, 0, 1)",
        zIndex: 10001,
        display: "flex",
        alignItems: "center",
        justifyContent: "center"
      }}>
        <div style={{
          background: "#fff",
          borderRadius: 12,
          padding: 32,
          minWidth: 320,
          maxWidth: 500,
          boxShadow: "0 0 24px #000",
          textAlign: "center",
          position: "relative"
        }}>
          <button
            onClick={onClose}
            style={{
              position: "absolute",
              top: -10,
              left: 8,
              background: "transparent",
              border: "none",
              fontSize: 40,
              color: "#888",
              cursor: "pointer",
              fontWeight: "bold",
              lineHeight: 1
            }}
            aria-label="סגור"
            title="סגור"
          >
            ×
          </button>
          <h2 style={{ marginBottom: 12 }}>סיימת את המבחן!</h2>
          <div style={{ fontSize: 22, marginBottom: 18 }}>
            הציון שלך: <b>{grade}</b>
          </div>
          {wrong.length > 0 ? (
            <>
              <div style={{ marginBottom: 10, color: "#c00" }}>
                טעית ב-{wrong.length} שאלות:
              </div>
              <ul
                style={{
                  textAlign: "right",
                  direction: "rtl",
                  padding: 0,
                  listStyle: "none",
                  maxHeight: 250, // or any height you want
                  overflowY: "auto",
                  margin: 0
                }}
              >
                {wrong.map((q, idx) => (
                  <li key={idx} style={{ marginBottom: 18, background: "#fff6f6", borderRadius: 8, padding: 10, border: "1px solid #fbb" }}>
                    <div style={{ fontWeight: "bold" }}>{q.question}</div>
                    <div>
                      <span style={{ color: "#c00" }}>התשובה שלך: {q.options[q.userAnswer!] ?? "לא ענית"}</span>
                    </div>
                    <div>
                      <span style={{ color: "#27ae60" }}>התשובה הנכונה: {q.options[q.answer]}</span>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <div style={{ color: "#27ae60", marginBottom: 10 }}>כל התשובות נכונות! כל הכבוד!</div>
          )}
          <button
            style={{
              background: "#2980b9",
              color: "#fff",
              border: "none",
              borderRadius: 4,
              padding: "8px 16px",
              fontSize: "1em",
              cursor: "pointer",
              marginTop: 12
            }}
            onClick={onClose}
          >
            סגור
          </button>
        </div>
      </div>
    );
  }

  const q = questions[current];

  return (
    <div style={{
      position: "fixed",
      top: 0, left: 0, width: "100vw", height: "100vh",
      background: "rgba(0, 0, 0, 1)",
      zIndex: 10001,
      display: "flex",
      alignItems: "center",
      justifyContent: "center"
    }}>
      <div style={{
        background: "#fff",
        borderRadius: 12,
        padding: 32,
        minWidth: 320,
        maxWidth: 400,
        boxShadow: "0 0 24px #000",
        textAlign: "center",
        position: "relative"
      }}>
        {/* X button at top left */}
        <button
          onClick={onClose}
          style={{
            position: "absolute",
            top: -10,
            left: 8,
            background: "transparent",
            border: "none",
            fontSize: 40,
            color: "#888",
            cursor: "pointer",
            fontWeight: "bold",
            lineHeight: 1
          }}
          aria-label="סגור"
          title="סגור"
        >
          ×
        </button>
        <h3 style={{ marginBottom: 16 }}>{q.question}</h3>
        <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 16 }}>
          {q.options.map((opt: string, i: number) => {
            let border = "1px solid #ccc";
            let background = "#fff";
            // After checking, color the selected answer
            if (showResult && selected === i) {
              if (selected === q.answer) {
                border = "2px solid #27ae60"; // green
                background = "#eaffea";
              } else {
                border = "2px solid #c00"; // red
                background = "#ffeaea";
              }
            } else if (selected === i) {
              border = "2px solid #2980b9";
              background = "#e3f2fd";
            }
            return (
              <button
                key={i}
                style={{
                  padding: "8px 12px",
                  borderRadius: 6,
                  border,
                  background,
                  color: "#222",
                  cursor: "pointer"
                }}
                onClick={() => setSelected(i)}
                disabled={showResult}
              >
                {opt}
              </button>
            );
          })}
        </div>
        {!showResult ? (
          <button
            style={{
              background: "#27ae60",
              color: "#fff",
              border: "none",
              borderRadius: 4,
              padding: "8px 16px",
              fontSize: "1em",
              cursor: "pointer",
              marginBottom: 8
            }}
            onClick={() => setShowResult(true)}
            disabled={selected === null}
          >
            המשך
          </button>
        ) : (
          <div style={{ marginBottom: 8 }}>
            <div style={{ marginBottom: 8 }}>
              {selected === q.answer ? (
                "נכון!"
              ) : (
                <>
                  לא נכון<br />
                  <span style={{ color: "#27ae60", fontWeight: "bold" }}>
                    התשובה הנכונה: {q.options[q.answer]}
                  </span>
                </>
              )}
            </div>
            <div style={{ display: "flex", gap: 12, justifyContent: "center" }}>
              {current < questions.length - 1 && (
                <span style={{ color: "#888", fontSize: 14 }}>
                  עובר לשאלה הבאה...
                </span>
              )}
              {current === questions.length - 1 && (
                <button
                  style={{
                    background: "#27ae60",
                    color: "#fff",
                    border: "none",
                    borderRadius: 4,
                    padding: "8px 16px",
                    fontSize: "1em",
                    cursor: "pointer"
                  }}
                  onClick={() => {
                    setAnswers(ans => {
                      const next = [...ans];
                      next[current] = selected;
                      return next;
                    });
                    setFinished(true);
                    markQuizAnswered();
                  }}
                >
                  סיים מבחן
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default QuestionsModal;