import { useState, useEffect } from "react";

function QuestionsModal({ questions, onClose }: { questions: any[]; onClose: () => void }) {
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
            בדוק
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
                <button
                  style={{
                    background: "#2980b9",
                    color: "#fff",
                    border: "none",
                    borderRadius: 4,
                    padding: "8px 16px",
                    fontSize: "1em",
                    cursor: "pointer"
                  }}
                  onClick={() => {
                    setShowResult(false);
                    setSelected(null);
                    setCurrent(c => c + 1);
                  }}
                >
                  לשאלה הבאה
                </button>
              )}
              <button
                style={{
                  background: "#c00",
                  color: "#fff",
                  border: "none",
                  borderRadius: 4,
                  padding: "8px 16px",
                  fontSize: "1em",
                  cursor: "pointer"
                }}
                onClick={onClose}
              >
                סגור
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default QuestionsModal;