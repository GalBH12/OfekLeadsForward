/**
 * MikrahotGuidePage Component
 * -----------------------------------------------------
 * Displays the guide and instructions for the Mikrahot quiz.
 * Explains allowed actions, restrictions, and how the quiz works.
 * Provides buttons to start the quiz, view results, or cancel.
 * Handles quiz start by updating localStorage and calling the onStart callback.
 */

import { useCallback } from "react";

export default function MikrahotGuidePage(props: {
  onStart: () => void;
  onClose: () => void;
  onOpenResults?: () => void;
}) {
  const { onStart, onClose, onOpenResults } = props;

  // Handles starting the quiz and updates localStorage
  const handleStart = useCallback(() => {
    try { localStorage.setItem("mikrahot_quiz_open", "1"); } catch {}
    onStart();
  }, [onStart]);

  /**
   * Renders the Mikrahot quiz guide UI, including instructions,
   * allowed and forbidden actions, quiz details, and control buttons.
   */
  return (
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
      <h2 style={{ marginTop: 0 }}>מדריך מבחן מקראות</h2>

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
          <li>שאלות נבחרות אקראית מתוך מאגר השאלות של מקראות.</li>
          <li>שאלות יכולות להיות בחירה יחידה או מרובות — במבחן מרובה יש לבחור את כל התשובות הנכונות.</li>
          <li>יש לכם כ-60 דקות למבחן. הטיימר נמצא בראש המבחן.</li>
        </ul>
      </div>

      <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 18 }}>
        {onOpenResults ? (
          <button className="btn" onClick={onOpenResults}>תוצאות מקראות</button>
        ) : null}
        <button className="btn" onClick={onClose}>ביטול</button>
        <button className="btn primary" onClick={handleStart}>התחל מבחן</button>
      </div>
    </div>
  );
}