/**
 * ProfessionalGuidePage Component
 * -----------------------------------------------------
 * Displays the guide and instructions for the professional quiz.
 * Explains allowed actions, restrictions, and how the quiz works.
 * Handles quiz start, results viewing, and returning to the guide.
 * Manages local state for quiz progress and results modal visibility.
 * Integrates ProfessionalQuizPage and ProfessionalTestsResultsPage components.
 * Sets up event listeners to block navigation and page unload during the quiz.
 * Cleans up event listeners and localStorage flags on unmount.
 */

import React, { Suspense, useEffect, useState } from "react";
import styles from "../styles/ProfessionalQuiz.module.css";

const ProfessionalQuizImpl = React.lazy(() => import("./ProfessionalQuizPage"));
import ProfessionalTestsResultsPage from "./ProfessionalTestsResultsPage";

export default function ProfessionalGuidePage(props: {
  onStart: () => void;
  onClose: () => void;
  onOpenResults?: () => void;
}) {
  const [showGuide] = useState(true);
  const [blockMsgVisible] = useState(false);
  const [showResults, setShowResults] = useState(false);

  // Sets up navigation and unload blockers to prevent quiz interruption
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
  const handleCloseResults = () => setShowResults(false);

  /**
   * Renders the professional quiz guide UI, including instructions,
   * allowed and forbidden actions, quiz details, and control buttons.
   * Also renders the quiz and results modal as needed.
   */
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
          <h2 style={{ marginTop: 0 }}>מדריך מבחן מקצועי</h2>

          <p style={{ color: "#333" }}>
            לפני שמתחילים — קראו בעיון. ההנחיות חשובות כדי למנוע איבוד תוצאה ולשמור על תקינות המבחן.
          </p>

          <div style={{ marginTop: 10 }}>
            <strong>מה מותר:</strong>
            <ul style={{ direction: "rtl", textAlign: "right", paddingInlineStart: 18 }}>
              <li>לסמן תשובות ולחזור לשאלות קודמות או לדלג קדימה.</li>
              <li>להקפיד על הזמן — בסוף הטיימר המבחן ייסגר והתוצאה תישמר בהתאם.</li>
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
              <li>שאלות נבחרות אקראית מתוך מאגר השאלות של מקצועי.</li>
              <li>שאלות יכולות להיות בחירה יחידה או מרובות — במבחן מרובה יש לבחור את כל התשובות הנכונות.</li>
              <li>יש לכם כ-60 דקות למבחן. הטיימר נמצא בראש המבחן.</li>
            </ul>
          </div>

          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 18 }}>
            {props.onOpenResults ? (
              <button className="btn" onClick={props.onOpenResults}>תוצאות מבחנים</button>
            ) : null}
            <button className="btn" onClick={props.onClose}>ביטול</button>
            <button className="btn primary" onClick={props.onStart}>התחל מבחן</button>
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

          {/* Inline temporary block message for active quiz */}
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
        // Render results as a fullscreen modal so it is always visible above the guide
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