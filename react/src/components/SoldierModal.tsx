import {
  useEffect,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import ReactDOM from "react-dom";
import type { Soldier, DocEntry } from "../types";
import DocumentUploader from "./DocumentUploader";
import PdfViewer from "../components/PdfViewer";
import ProfessionalTestsResultsPage from "../pages/ProfessionalTestsResultsPage";
import MikrahotTestsResultsPage from "../pages/MikrahotTestsResultsPage";
import "../styles/SoldierModal.css";

interface SoldierModalProps {
  soldier: Soldier;
  onClose: () => void;
  onDocUploaded?: (type: "hod" | "interview", entries: DocEntry[]) => void;
  extraActions?: ReactNode; // אקשנים נוספים (כפתורים וכו') שיופיעו במודאל
}

export default function SoldierModal({
  soldier,
  onClose,
  onDocUploaded,
  extraActions,
}: SoldierModalProps) {
  const [localSoldier, setLocalSoldier] = useState<Soldier>(soldier);

  const [showMotivation, setShowMotivation] = useState(false);
  const [showSportResults, setShowSportResults] = useState(false);
  const [showProfessionalResults, setShowProfessionalResults] = useState(false);
  const [showMikrahotResults, setShowMikrahotResults] = useState(false);

  const [sportResults, setSportResults] = useState<any[]>([]);
  const [loadingSportResults, setLoadingSportResults] = useState(false);
  const [errorSportResults, setErrorSportResults] = useState<string | null>(
    null
  );

  const [viewingUrl, setViewingUrl] = useState<string | null>(null);

  const actionBtnBase: CSSProperties = {
    padding: "10px 14px",
    borderRadius: 6,
    border: "none",
    color: "#fff",
    cursor: "pointer",
    flex: "1 1 0",
    minWidth: 0,
    fontSize: 13,
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
  };

  // ESC לסגירת המודאל
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose?.();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  // לעדכן localSoldier כשמגיע חייל חדש
  useEffect(() => {
    setLocalSoldier(soldier);
  }, [soldier]);

  // ✅ משתמשים בנתון מהשרת: avatar.dataUrl (base64 מוכן ל-img)
  const avatarSrc: string | null =
    (localSoldier as any).avatar?.dataUrl ?? null;

  const togglePanel = (
    panel: "motivation" | "sport" | "professional" | "mikrahot"
  ) => {
    const isOpen =
      (panel === "motivation" && showMotivation) ||
      (panel === "sport" && showSportResults) ||
      (panel === "professional" && showProfessionalResults) ||
      (panel === "mikrahot" && showMikrahotResults);

    if (isOpen) {
      setShowMotivation(false);
      setShowSportResults(false);
      setShowProfessionalResults(false);
      setShowMikrahotResults(false);
      return;
    }

    setShowMotivation(panel === "motivation");
    setShowSportResults(panel === "sport");
    setShowProfessionalResults(panel === "professional");
    setShowMikrahotResults(panel === "mikrahot");

    if (panel === "sport") {
      const soldierIdToUse = localSoldier._id ?? soldier._id;
      if (soldierIdToUse) fetchSportResults(soldierIdToUse);
    }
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
    question10Other: "הערות נוספות",
  };

  const fetchSportResults = async (soldierId: string) => {
    setLoadingSportResults(true);
    setErrorSportResults(null);
    try {
      const response = await fetch(`/api/sport-tests/${soldierId}`, {
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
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

  // normalize documents shape for DocumentUploader
  const docsForUploader: { hod?: DocEntry[]; interview?: DocEntry[] } = {
    hod: localSoldier.documents?.hod
      ? Array.isArray(localSoldier.documents.hod)
        ? (localSoldier.documents.hod as DocEntry[])
        : [localSoldier.documents.hod as DocEntry]
      : undefined,
    interview: localSoldier.documents?.interview
      ? Array.isArray(localSoldier.documents.interview)
        ? (localSoldier.documents.interview as DocEntry[])
        : [localSoldier.documents.interview as DocEntry]
      : undefined,
  };

  if (!soldier) return null;

  const soldierId = localSoldier._id ?? soldier._id;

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
      }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        style={{
          width: "100%",
          height: "100%",
          overflow: "auto",
          background: "#fff",
          padding: 32,
          boxSizing: "border-box",
          position: "relative",
          display: "flex",
          flexDirection: "column",
          alignItems: "stretch",
        }}
      >
        {/* Close button */}
        <button
          onClick={onClose}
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

        {/* Avatar + info */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 12,
            marginTop: 12,
          }}
        >
          {avatarSrc ? (
            <img
              src={avatarSrc}
              alt="avatar"
              style={{
                width: 140,
                height: 140,
                borderRadius: 999,
                objectFit: "cover",
                border: "4px solid #fff",
                boxShadow: "0 6px 20px rgba(0,0,0,0.12)",
              }}
            />
          ) : (
            <div
              style={{
                width: 140,
                height: 140,
                borderRadius: 999,
                background: "#f0f0f0",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 48,
              }}
            >
              👤
            </div>
          )}

          <div style={{ textAlign: "center" }}>
            <h2 style={{ margin: 0 }}>{localSoldier.displayName}</h2>
            <div style={{ color: "#000", marginTop: 6 }}>
              <div>
                <strong>מייל:</strong> {localSoldier.email}
              </div>
              <div>
                <strong>מסגרת:</strong> {localSoldier.unitId || ""}
              </div>
              <div>
                <strong>מגדר:</strong> {localSoldier.gender || ""}
              </div>
              <div>
                <strong>כמות מבחנים:</strong>{" "}
                {localSoldier.stats?.testsTaken ??
                  localSoldier.stats?.testTaken ??
                  ""}
              </div>
              <div>
                <strong>דרגה:</strong> {localSoldier.rank || ""}
              </div>
              <div>
                <strong>שנות שירות:</strong> {localSoldier.serviceYears || ""}
              </div>
              <div>
                <strong>מדד תכנוני:</strong> {localSoldier.kaba || ""}
              </div>
            </div>

            {/* 🌟 אקשנים נוספים (אופציונלי) */}
            {extraActions && (
              <div
                style={{
                  marginTop: 12,
                  display: "flex",
                  gap: 8,
                  justifyContent: "center",
                  flexWrap: "wrap",
                }}
              >
                {extraActions}
              </div>
            )}
          </div>
        </div>

        {/* Buttons */}
        <div
          style={{
            marginTop: 20,
            display: "flex",
            gap: 6,
            justifyContent: "center",
            width: "100%",
            maxWidth: 1160,
            paddingInline: 12,
            boxSizing: "border-box",
          }}
        >
          <button
            onClick={() => togglePanel("motivation")}
            style={{ ...actionBtnBase, background: "#da4c33ff" }}
          >
            מוטיבציה
          </button>

          <button
            onClick={() => togglePanel("professional")}
            style={{ ...actionBtnBase, background: "#1976d2" }}
          >
            תוצאות מבחנים מקצועיים
          </button>
        </div>

        <div
          style={{
            width: "100%",
            maxWidth: 1160,
            marginTop: 8,
            display: "flex",
            gap: 8,
            paddingInline: 12,
            boxSizing: "border-box",
            justifyContent: "center",
          }}
        >
          <button
            onClick={() => togglePanel("sport")}
            style={{ ...actionBtnBase, background: "#4caf50" }}
          >
            תוצאות מבחני הספורט
          </button>

          <button
            onClick={() => togglePanel("mikrahot")}
            style={{ ...actionBtnBase, background: "#ed7300ff" }}
          >
            תוצאות מבחני מקראות
          </button>
        </div>

        {/* Panels */}
        <div
          style={{
            width: "100%",
            maxWidth: 1160,
            margin: "12px auto",
            boxSizing: "border-box",
            display: "flex",
            flexDirection: "column",
            gap: 12,
          }}
        >
          {showMotivation && (
            <div
              style={{
                width: "100%",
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
                  {Object.entries(localSoldier.motivationForm).map(
                    ([questionKey, answerValue]) => (
                      <li key={questionKey} style={{ marginBottom: 8 }}>
                        <div style={{ fontWeight: 700 }}>
                          {motivationQuestions[questionKey] || questionKey}
                        </div>
                        <div>
                          {String(answerValue)
                            .split(",")
                            .map((part, partIndex) => (
                              <div key={partIndex}>{part.trim()}</div>
                            ))}
                        </div>
                      </li>
                    )
                  )}
                </ul>
              ) : (
                <div>לא מולא</div>
              )}
            </div>
          )}

          {showSportResults && (
            <div
              style={{
                width: "100%",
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
                    <li
                      key={resultIndex}
                      style={{
                        marginBottom: 12,
                        paddingBottom: 8,
                        borderBottom: "1px dashed #eee",
                      }}
                    >
                      <div>
                        <strong>
                          מבחן {resultIndex + 1} (
                          {new Date(
                            resultItem.date ?? resultItem.createdAt
                          ).toLocaleString("he-IL")}
                          ):
                        </strong>
                      </div>
                      <div>מרחק: {resultItem.distance} ק״מ</div>
                      <div>זמן: {resultItem.time}</div>
                      <div>שכיבות סמיכה: {resultItem.pushUps ?? 0}</div>
                      <div>
                        תוצאה:{" "}
                        {resultItem.passed ? (
                          <span style={{ color: "#1b9b1b" }}>עבר</span>
                        ) : (
                          <span style={{ color: "#c62828" }}>לא עבר</span>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {showProfessionalResults && soldierId && (
            <div
              style={{
                width: "100%",
                background: "#fafafa",
                borderRadius: 8,
                padding: 14,
                maxHeight: "55vh",
                overflowY: "auto",
                boxShadow: "inset 0 0 0 1px rgba(0,0,0,0.02)",
              }}
            >
              <ProfessionalTestsResultsPage
                userId={soldierId}
                onClose={() => setShowProfessionalResults(false)}
              />
            </div>
          )}

          {showMikrahotResults && soldierId && (
            <div
              style={{
                width: "100%",
                background: "#fafafa",
                borderRadius: 8,
                padding: 14,
                maxHeight: "55vh",
                overflowY: "auto",
                boxShadow: "inset 0 0 0 1px rgba(0,0,0,0.02)",
              }}
            >
              <MikrahotTestsResultsPage
                userId={soldierId}
                onClose={() => setShowMikrahotResults(false)}
              />
            </div>
          )}

          {/* Document uploader */}
          <div>
            {soldierId ? (
              <DocumentUploader
                soldierId={soldierId}
                docs={docsForUploader}
                onUploaded={(type, entries) => {
                  setLocalSoldier((prev) => ({
                    ...prev,
                    documents: {
                      ...(prev.documents || {}),
                      [type]: entries,
                    },
                  }));
                  onDocUploaded?.(type, entries);
                }}
                openViewer={(url) => setViewingUrl(url)}
              />
            ) : null}
          </div>

          {viewingUrl && (
            <PdfViewer url={viewingUrl} onClose={() => setViewingUrl(null)} />
          )}
        </div>
      </div>
    </div>
  );

  return ReactDOM.createPortal(modalContent, document.body);
}