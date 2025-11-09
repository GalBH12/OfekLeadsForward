import React, { Suspense, useCallback, useEffect, useState } from "react";
import styles from "../styles/ProfessionalQuiz.module.css";

const ProfessionalQuizImpl = React.lazy(() => import("./ProfessionalQuizImpl"));
import ProfessionalTestsResultsPage from "./ProfessionalTestsResultsPage";

export default function ProfessionalQuiz(props: { onClose?: () => void }) {
  const [showGuide, setShowGuide] = useState(true);
  const [blockMsgVisible] = useState(false);
  const [showResults, setShowResults] = useState(false);

  // keep existing unload/popstate blockers (unchanged)
  useEffect(() => {
    function beforeUnload(e: BeforeUnloadEvent) {
      try {
        const allow = localStorage.getItem("pq_allow_exit") === "1";
        if (!allow) {
          e.preventDefault();
          e.returnValue = "";
          return "";
        }
      } catch {}
      return undefined;
    }

    const initialState = { pq_block: 1 };
    window.history.replaceState(initialState, "");
    function onPopState() {
      try {
        const allow = localStorage.getItem("pq_allow_exit") === "1";
        if (!allow) {
          window.history.pushState(initialState, "");
        }
      } catch {}
    }

    function onFinished() {
      try {
        localStorage.setItem("pq_allow_exit", "1");
        localStorage.removeItem("pq_in_progress");
      } catch {}
    }

    window.addEventListener("beforeunload", beforeUnload);
    window.addEventListener("popstate", onPopState);
    window.addEventListener("professionalQuizFinished", onFinished);

    return () => {
      window.removeEventListener("beforeunload", beforeUnload);
      window.removeEventListener("popstate", onPopState);
      window.removeEventListener("professionalQuizFinished", onFinished);
      try {
        localStorage.removeItem("pq_in_progress");
      } catch {}
    };
  }, []);

  // Start pressed on guide -> show quiz
  const handleStart = useCallback(() => {
    try {
      localStorage.setItem("professional_quiz_open", "1");
    } catch {}
    setShowGuide(false);
  }, []);

  // Cancel/close guide -> close overlay
  const handleCancel = useCallback(() => {
    try {
      localStorage.removeItem("professional_quiz_open");
    } catch {}
    props.onClose?.();
  }, [props]);

  // open results modal
  const handleOpenResults = useCallback(() => {
    setShowResults(true);
  }, []);
  const handleCloseResults = useCallback(() => setShowResults(false), []);

  return (
    <div className={styles.overlay}>
      {showGuide ? (
        <div
          style={{
            maxWidth: 720,
            margin: "40px auto",
            background: "#fff",
            padding: 20,
            borderRadius: 12,
            boxShadow: "0 10px 30px rgba(0,0,0,0.3)",
            direction: "rtl",
          }}
        >
          <h2 style={{ marginTop: 0 }}>מדריך המבחן</h2>

          <p style={{ color: "#333" }}>
            לפני שמתחילים — קראו בעיון. ההנחיות חשובות לשמירה על תקינות המבחן ולמניעת איבוד תוצאות.
          </p>

          <div style={{ marginTop: 10 }}>
            <strong>מה מותר:</strong>
            <ul style={{ direction: "rtl", textAlign: "right", paddingInlineStart: 18 }}>
              <li>לסמן תשובות ולחזור לשאלות קודמות ולדלג לשאלות הבאות באמצעות הכפתורים.</li>
              <li>להקדיש תשומת לב לזמן, בסוף הטיימר המבחן יסגר והתוצאה תהיה לפי מה שהספקתם.</li>
            </ul>
          </div>

          <div style={{ marginTop: 6 }}>
            <strong>מה לא מומלץ / אסור:</strong>
            <ul style={{ direction: "rtl", textAlign: "right", paddingInlineStart: 18 }}>
              <li>לא לצאת מהעמוד או לסגור את החלון במהלך המבחן.</li>
              <li>אין להעתיק או לשתף תשובות עם אחרים.</li>
            </ul>
          </div>

          <div style={{ marginTop: 10 }}>
            <strong>איך המבחן עובד:</strong>
            <ul style={{ direction: "rtl", textAlign: "right", paddingInlineStart: 18 }}>
              <li>שימו לב לבדוק את עצמכם שעניתם על כל התשובות</li>
              <li>מבחן בן מספר שאלות (נבחרות אקראית). כל שאלה יכולה להיות בחירה יחידה או מרובות.</li>
              <li>אם מדובר ב-בחירה יחידה — לאחר בחירת תשובה המבחן יעבור לשאלה הבאה אוטומטית.</li>
              <li>יש לכם כ-60 דקות למבחן הטיימר נמצא בראש המבחן.</li>
            </ul>
          </div>

          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 18 }}>
            <button className="btn" onClick={handleOpenResults}>תוצאות מבחנים</button>
            <button className="btn" onClick={handleCancel}>ביטול</button>
            <button className="btn primary" onClick={handleStart}>התחל מבחן</button>
          </div>
        </div>
      ) : (
        <>
          <Suspense
            fallback={
              <div style={{ padding: 40, textAlign: "center" }}>
                <h3>טוען מבחן…</h3>
              </div>
            }
          >
            <ProfessionalQuizImpl {...props} />
          </Suspense>

          {/* inline temporary block message */}
          {blockMsgVisible ? (
            <div
              style={{
                position: "fixed",
                top: 84,
                right: 24,
                zIndex: 99999,
                background: "rgba(0,0,0,0.85)",
                color: "#fff",
                padding: "10px 14px",
                borderRadius: 8,
                boxShadow: "0 6px 18px rgba(0,0,0,0.35)",
                direction: "rtl",
              }}
            >
              המבחן פעיל — לא ניתן לצאת עד לסיום המבחן או תום הזמן.
            </div>
          ) : null}
        </>
      )}

      {/* Results modal (opens on guide) */}
      {showResults ? (
        // render results as a fullscreen modal so it is always visible above the guide
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 300000,
            background: "rgba(0,0,0,0.6)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 20,
          }}
        >
          <div style={{ width: "min(1100px,96%)", maxHeight: "90vh", overflow: "auto", background: "#fff", borderRadius: 10 }}>
            <ProfessionalTestsResultsPage showOnlyMine={true} onClose={handleCloseResults} />
          </div>
        </div>
      ) : null}
    </div>
  );
}