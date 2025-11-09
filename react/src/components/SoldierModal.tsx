import { useEffect, useState } from "react";
import ReactDOM from "react-dom";
import type { Soldier } from "../types";
import DocumentUploader from "./DocumentUploader";
import PdfViewer from "../components/PdfViewer";
import ProfessionalTestsResultsPage from "../pages/ProfessionalTestsResultsPage";
import "../styles/SoldierModal.css";

export default function SoldierModal(props: any) {
  const { soldier, onClose, onDocUploaded } = props;

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose?.();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  const [localSoldier, setLocalSoldier] = useState<Soldier>(soldier);
  const [showMotivation, setShowMotivation] = useState(false);
  const [showSportResults, setShowSportResults] = useState(false);
  const [showProfessionalResults, setShowProfessionalResults] = useState(false); // fixed: keep both getter + setter
  const [sportResults, setSportResults] = useState<any[]>([]);
  const [loadingSportResults, setLoadingSportResults] = useState(false);
  const [errorSportResults, setErrorSportResults] = useState<string | null>(null);
  const [modalImgError, setModalImgError] = useState(false);
  const [viewingUrl, setViewingUrl] = useState<string | null>(null);

  // shared smaller action button style (same width)
  const actionBtnBase: any = {
    flex: "1 1 0",
    minWidth: 0,
    padding: "6px 10px",
    height: 34,
    borderRadius: 6,
    border: "none",
    cursor: "pointer",
    fontSize: 13,
    color: "#fff",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
  };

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
      const response = await fetch(`/api/sport-tests/${soldierId}`, {
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
      });
      if (response.ok) {
        const data = await response.json();
        setSportResults(data);
      } else {
        setErrorSportResults("שגיאה בטעינת תוצאות הספורט");
      }
    } catch {
      setErrorSportResults("שגיאה בטעינת תוצאות הספורט");
    }
    setLoadingSportResults(false);
  };

  useEffect(() => {
    setLocalSoldier(soldier);
    setModalImgError(false);
  }, [soldier]);

  if (!soldier) return null;

  const modalContent = (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 40000,
        background: "rgba(0,0,0,0.6)",
        display: "flex",
        alignItems: "stretch",
        justifyContent: "center",
        direction: "rtl",
        padding: 0,
      }}
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose?.(); }}
    >
      <div
        role="dialog"
        aria-modal="true"
        style={{
          width: "100%",
          height: "100%",
          overflow: "auto",
          background: "#fff",
          borderRadius: 0,
          boxShadow: "none",
          padding: 32,
          boxSizing: "border-box",
          position: "relative",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
        }}
      >
        {/* close X top-left */}
        <button
          onClick={() => onClose?.()}
          aria-label="Close"
          style={{
            position: "absolute",
            left: 16,
            top: 16,
            zIndex: 20,
            background: "transparent",
            border: "none",
            fontSize: 26,
            cursor: "pointer",
            lineHeight: 1,
            padding: 6,
          }}
        >
          ✕
        </button>

        {/* centered avatar + name + profile text */}
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 12, marginTop: 12 }}>
          {localSoldier.avatar && localSoldier._id && !modalImgError ? (
            <img
              src={`/api/profile/avatar/${localSoldier._id}`}
              alt="avatar"
              style={{ width: 140, height: 140, borderRadius: 999, objectFit: "cover", border: "4px solid #fff", boxShadow: "0 6px 20px rgba(0,0,0,0.12)" }}
              onError={() => setModalImgError(true)}
            />
          ) : (
            <div style={{ width: 140, height: 140, borderRadius: 999, background: "#f0f0f0", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 48 }}>
              👤
            </div>
          )}

          <div style={{ textAlign: "center" }}>
            <h2 style={{ margin: 0 }}>{localSoldier.displayName}</h2>
            <div style={{ color: "#000000ff", marginTop: 6 }}>
              <div><strong>מייל:</strong> {localSoldier.email}</div>
              <div><strong>מסגרת:</strong> {localSoldier.unitId || ""}</div>
              <div><strong>מגדר:</strong> {localSoldier.gender || ""}</div>
              <div><strong>כמות מבחנים:</strong> {localSoldier.stats?.testTaken ?? ""}</div>
              <div><strong>דרגה:</strong> {localSoldier.rank || ""}</div>
              <div><strong>שנות שירות:</strong> {localSoldier.serviceYears || ""}</div>
              <div><strong>קב"א:</strong> {localSoldier.kaba || ""}</div>
            </div>
          </div>
        </div>

        {/* action buttons: two buttons on one line (equal width, responsive) */}
        <div
          style={{
            marginTop: 20,
            display: "flex",
            gap: 6,
            justifyContent: "center",
            width: "100%",
            maxWidth: 840,
            paddingInline: 12,
            boxSizing: "border-box",
            flexWrap: "nowrap",
          }}
        >
          <button
            onClick={() => {
              setShowMotivation(prev => !prev);
              setShowSportResults(false);
              setShowProfessionalResults(false);
            }}
            style={{ ...actionBtnBase, background: "#da4c33ff" }}
          >
            מוטיבציה
          </button>

          <button
            onClick={() => {
              setShowProfessionalResults(prev => !prev);
              setShowSportResults(false);
              setShowMotivation(false);
            }}
            style={{ ...actionBtnBase, background: "#1976d2" }}
          >
            תוצאות מבחנים מקצועיים
          </button>
        </div>

        {/* sport results button takes its own column and fits the page */}
        <div style={{ width: "100%", maxWidth: 420, marginTop: 8, display: "flex", gap: 8 }}>
          <button
            onClick={() => {
              const soldierIdToUse = localSoldier._id ?? soldier._id;
              if (!soldierIdToUse) return;
              if (!showSportResults) fetchSportResults(soldierIdToUse);
              setShowSportResults(prev => !prev);
              setShowMotivation(false);
              setShowProfessionalResults(false);
            }}
            style={{ ...actionBtnBase, background: "#4caf50" }}
          >
            תוצאות מבחני הספורט
          </button>

          <button
            onClick={() => {
              setShowProfessionalResults(prev => !prev);
              setShowSportResults(false);
              setShowMotivation(false);
            }}
            style={{ ...actionBtnBase, background: "#1976d2" }}
          >
            תוצאות מבחני מקראות
          </button>
        </div>

        {/* body content: motivation / sport results / uploader */}
        <div
          style={{
            width: "100%",
            maxWidth: 980,
            marginTop: 20,
            padding: "0 18px",
            boxSizing: "border-box",
            display: "flex",
            flexDirection: "column",
            gap: 12,
          }}
        >
          {/* each panel is its own scrollable box */}
          {showMotivation && (
            <div
              style={{
                background: "#fafafa",
                borderRadius: 8,
                padding: 14,
                maxHeight: "55vh",
                overflowY: "auto",
                boxShadow: "inset 0 0 0 1px rgba(0,0,0,0.02)",
              }}
            >
              <h3 style={{ marginTop: 0 }}>תשובות מוטיבציה:</h3>
              {localSoldier.motivationForm ? (
                <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
                  {Object.entries(localSoldier.motivationForm).map(([questionKey, answerValue]) => (
                    <li key={questionKey} style={{ marginBottom: 8 }}>
                      <div style={{ fontWeight: 700 }}>{motivationQuestions[questionKey] || questionKey}</div>
                      <div>{String(answerValue).split(",").map((part, partIndex) => <div key={partIndex}>{part.trim()}</div>)}</div>
                    </li>
                  ))}
                </ul>
              ) : (
                <div>לא מולא</div>
              )}
            </div>
          )}

          {showSportResults && (
            <div
              style={{
                background: "#fafafa",
                borderRadius: 8,
                padding: 14,
                maxHeight: "55vh",
                overflowY: "auto",
                boxShadow: "inset 0 0 0 1px rgba(0,0,0,0.02)",
              }}
            >
              <h3 style={{ marginTop: 0 }}>תוצאות מבחן ספורט:</h3>
              {loadingSportResults ? (
                <div>טוען...</div>
              ) : errorSportResults ? (
                <div style={{ color: "crimson" }}>{errorSportResults}</div>
              ) : sportResults.length === 0 ? (
                <div>אין תוצאות שמורות.</div>
              ) : (
                <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
                  {sportResults.map((resultItem, resultIndex) => (
                    <li key={resultIndex} style={{ marginBottom: 12, paddingBottom: 8, borderBottom: "1px dashed #eee" }}>
                      <div><strong>מבחן {resultIndex + 1} ({new Date(resultItem.date ?? resultItem.createdAt).toLocaleString("he-IL")}):</strong></div>
                      <div>מרחק: {resultItem.distance} ק״מ</div>
                      <div>זמן: {resultItem.time}</div>
                      <div>שכיבות סמיכה: {resultItem.pushUps ?? 0}</div>
                      <div>תוצאה: {resultItem.passed ? <span style={{ color: "#1b9b1b" }}>עבר</span> : <span style={{ color: "#c62828" }}>לא עבר</span>}</div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {showProfessionalResults && (
            <div
              style={{
                background: "#fafafa",
                borderRadius: 8,
                padding: 14,
                maxHeight: "55vh",
                overflowY: "auto",
                boxShadow: "inset 0 0 0 1px rgba(0,0,0,0.02)",
              }}
            >
              <ProfessionalTestsResultsPage
                userId={localSoldier._id ?? soldier._id}
                onClose={() => setShowProfessionalResults(false)}
              />
            </div>
          )}

          {/* Document uploader stays below; make it a scrollable box too if needed */}
          <div
            style={{
              marginTop: 0,
              background: "#fff",
              borderRadius: 8,
              padding: 10,
              boxShadow: "inset 0 0 0 1px rgba(0,0,0,0.02)",
            }}
          >
            {(localSoldier._id ?? soldier._id) ? (
              <DocumentUploader
                soldierId={localSoldier._id ?? soldier._id!}
                docs={localSoldier.documents || {}}
                onUploaded={(type, entry) => {
                  setLocalSoldier(previousSoldier => ({ ...previousSoldier, documents: { ...(previousSoldier.documents||{}), [type]: entry } }));
                  onDocUploaded?.(type, entry);
                }}
                openViewer={viewerUrl => setViewingUrl(viewerUrl)}
              />
            ) : null}
          </div>
        </div>

        {viewingUrl && <PdfViewer url={viewingUrl} onClose={() => setViewingUrl(null)} />}
      </div>
    </div>
  );

  return ReactDOM.createPortal(modalContent, document.body);
};