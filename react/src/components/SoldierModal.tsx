import { useEffect, useState } from "react";
import type { Soldier, DocEntry } from "../types";
import DocumentUploader from "./DocumentUploader";
import PdfViewer from "../components/PdfViewer";

export default function SoldierModal({
  soldier,
  onClose,
  onDocUploaded
}: {
  soldier: Soldier;
  onClose: () => void;
  onDocUploaded?: (type: "hod" | "interview", entry: DocEntry) => void;
}) {
  const [localSoldier, setLocalSoldier] = useState<Soldier>(soldier);
  useEffect(() => setLocalSoldier(soldier), [soldier]);

  const [showMotivation, setShowMotivation] = useState(false);
  const [showSportResults, setShowSportResults] = useState(false);
  const [sportResults, setSportResults] = useState<any[]>([]);
  const [loadingSportResults, setLoadingSportResults] = useState(false);
  const [errorSportResults, setErrorSportResults] = useState<string | null>(null);
  const [modalImgError, setModalImgError] = useState(false);
  const [viewingUrl, setViewingUrl] = useState<string | null>(null);

  const motivationQuestions: Record<string, string> = {
    question1: "למה בחרת להגיע למפקדה?",
    question2: "מה אתה מצפה מהשירות שלך?",
    question3: "מה החוזקות שלך?",
    question4: "מה החולשות שלך?",
    question5: "איך אתה מתמודד עם לחץ?",
    question6: "מה חשוב לך בסביבה העבודה?",
    question7: "איך אתה עובד בצוות?",
    question8: "מה תרצה ללמוד?",
    question9: "מה תעשה אם תיתקל בקושי?",
    question10: "משהו נוסף שתרצה לשתף?",
    question10Other: "הערות נוספות"
  };

  const fetchSportResults = async (soldierId: string) => {
    setLoadingSportResults(true);
    setErrorSportResults(null);
    try {
      const res = await fetch(`/api/sport-tests/${soldierId}`, {
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
      });
      if (res.ok) {
        const data = await res.json();
        setSportResults(data);
      } else {
        setErrorSportResults("שגיאה בטעינת תוצאות הספורט");
      }
    } catch {
      setErrorSportResults("שגיאה בטעינת תוצאות הספורט");
    }
    setLoadingSportResults(false);
  };

  return (
    <div style={{
      position: "fixed",
      top: 40,
      left: "50%",
      transform: "translateX(-50%)",
      background: "#fff",
      borderRadius: 12,
      boxShadow: "0 2px 16px #0002",
      padding: 24,
      zIndex: 200,
      width: "min(92%, 720px)",
      maxWidth: 520,
      maxHeight: "calc(100vh - 80px)",
      overflowY: "auto",
      boxSizing: "border-box",
      textAlign: "center",
      direction: "rtl"
    }}>
      <button
        style={{ position: "absolute", top: 12, left: 12, background: "transparent", border: "none", fontSize: 20, cursor: "pointer" }}
        onClick={onClose}
        title="סגור"
      >✖</button>

      <div style={{ paddingTop: 8 }}>
        {soldier.avatar && soldier._id && !modalImgError ? (
          <img
            src={`/api/profile/avatar/${soldier._id}`}
            alt="avatar"
            style={{ width: 140, height: 140, borderRadius: "50%", objectFit: "cover", marginBottom: 12, display: "inline-block" }}
            onError={() => setModalImgError(true)}
          />
        ) : (
          <div style={{ width: 140, height: 140, borderRadius: "50%", background: "#ccc", display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 12 }}>
            <span role="img" aria-label="avatar" style={{ fontSize: 80 }}>👤</span>
          </div>
        )}

        <h3>{soldier.displayName}</h3>
        <div><strong>מייל:</strong> {soldier.email}</div>
        <div><strong>מסגרת:</strong> {soldier.unitId || ""}</div>
        <div><strong>מגדר:</strong> {soldier.gender || ""}</div>
        <div><strong>כמות מבחנים:</strong> {soldier.stats?.testTaken ?? ""}</div>
        <div><strong>דרגה:</strong> {soldier.rank || ""}</div>
        <div><strong>שנות שירות:</strong> {soldier.serviceYears || ""}</div>
        <div><strong>קב"א:</strong> {soldier.kaba || ""}</div>

        <div style={{ display: "flex", gap: 8, justifyContent: "center", margin: "16px 0" }}>
          <button
            style={{ background: "#3498db", color: "#fff", border: "none", borderRadius: "6px", padding: "8px 18px", fontWeight: "bold", cursor: "pointer" }}
            onClick={() => { setShowMotivation(prev => !prev); setShowSportResults(false); }}
          >
            מוטיבציה
          </button>

          <button
            style={{ background: "#27ae60", color: "#fff", border: "none", borderRadius: "6px", padding: "8px 18px", fontWeight: "bold", cursor: "pointer" }}
            onClick={() => { if (!showSportResults) fetchSportResults(soldier._id); setShowSportResults(prev => !prev); setShowMotivation(false); }}
          >
            תוצאות מבחני הספורט
          </button>
        </div>

        {showMotivation && (
          <div style={{ marginTop: 12, textAlign: "right", maxHeight: 200, overflowY: "auto", border: "1px solid #eee", borderRadius: 8, padding: "8px" }}>
            <h3>תשובות מוטיבציה:</h3>
            {soldier.motivationForm ? (
              <ul style={{ paddingRight: 0, marginRight: 0 }}>
                {Object.entries(soldier.motivationForm).map(([key, value]) => (
                  <li key={key} style={{ marginBottom: "16px", listStyle: "none" }}>
                    <div style={{ fontWeight: "bold" }}>{motivationQuestions[key] || key}</div>
                    <div>{String(value).split(",").map((part, idx) => <div key={idx}>{part.trim()}</div>)}</div>
                  </li>
                ))}
              </ul>
            ) : <div>לא מולא</div>}
          </div>
        )}

        {showSportResults && (
          <div style={{ marginTop: 12, textAlign: "right", maxHeight: 200, overflowY: "auto", border: "1px solid #eee", borderRadius: 8, padding: "8px" }}>
            <h3>תוצאות מבחן ספורט:</h3>
            {loadingSportResults ? (
              <div>טוען...</div>
            ) : errorSportResults ? (
              <div style={{ color: "red" }}>{errorSportResults}</div>
            ) : sportResults.length === 0 ? (
              <div>אין תוצאות שמורות.</div>
            ) : (
              <ul style={{ paddingRight: 0, marginRight: 0 }}>
                {sportResults.map((res, idx) => (
                  <li key={idx} style={{ marginBottom: "16px", listStyle: "none" }}>
                    <div><strong>מבחן {idx + 1} ({new Date(res.date ?? res.createdAt).toLocaleString("he-IL")}):</strong></div>
                    <div>מרחק: {res.distance} ק״מ</div>
                    <div>זמן: {res.time}</div>
                    <div>שכיבות סמיכה: {res.pushUps ?? 0}</div>
                    <div>תוצאה: {res.passed ? <span style={{ color: "green" }}>עבר</span> : <span style={{ color: "red" }}>לא עבר</span>}</div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <DocumentUploader
          soldierId={localSoldier._id}
          docs={localSoldier.documents || {}}
          onUploaded={(type, entry) => {
            // update modal immediately
            setLocalSoldier(s => ({ ...s, documents: { ...(s.documents||{}), [type]: entry } }));
            // propagate to parent page (updates list + selectedSoldier)
            onDocUploaded?.(type, entry);
          }}
          openViewer={url => setViewingUrl(url)}
        />

        {viewingUrl && <PdfViewer url={viewingUrl} onClose={() => setViewingUrl(null)} />}
      </div>
    </div>
  );
}