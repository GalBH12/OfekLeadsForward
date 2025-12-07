/**
 * SoldierModal Component
 * -----------------------------------------------------
 * Displays a modal with detailed information about a soldier.
 * Shows avatar, personal details, motivation answers, sport results, professional and mikrahot test results.
 * Allows document upload and PDF viewing for soldier documents.
 * Supports extra actions and closes on Escape key or overlay click.
 */

import {
  useEffect,
  useState,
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
  extraActions?: ReactNode;
}

export default function SoldierModal({
  soldier,
  onClose,
  onDocUploaded,
  extraActions,
}: SoldierModalProps) {
  // State for local soldier object (syncs with prop)
  const [localSoldier, setLocalSoldier] = useState<Soldier>(soldier);

  // State for showing/hiding different panels
  const [showMotivation, setShowMotivation] = useState(false);
  const [showSportResults, setShowSportResults] = useState(false);
  const [showProfessionalResults, setShowProfessionalResults] = useState(false);
  const [showMikrahotResults, setShowMikrahotResults] = useState(false);

  // State for sport results data and loading/error indicators
  const [sportResults, setSportResults] = useState<any[]>([]);
  const [loadingSportResults, setLoadingSportResults] = useState(false);
  const [errorSportResults, setErrorSportResults] = useState<string | null>(null);

  // State for currently viewed PDF document URL
  const [viewingUrl, setViewingUrl] = useState<string | null>(null);

  /**
   * Handles Escape key to close modal.
   */
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose?.();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  /**
   * Syncs local soldier state when prop changes.
   */
  useEffect(() => {
    setLocalSoldier(soldier);
  }, [soldier]);

  // Extracts avatar image source from soldier object
  const avatarSrc: string | null =
    (localSoldier as any).avatar?.dataUrl ?? null;

  /**
   * Toggles visibility of panels (motivation, sport, professional, mikrahot).
   * Loads sport results if sport panel is opened.
   */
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

  // Motivation questions mapping for display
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

  /**
   * Fetches sport test results for the soldier from the API.
   * Updates loading and error states.
   */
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

  // Prepares document arrays for DocumentUploader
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

  // Extracts soldier ID for API calls and document uploads
  const soldierId = localSoldier._id ?? soldier._id;

  /**
   * Renders the modal content, including avatar, info, panels, document uploader, and PDF viewer.
   * Handles overlay click to close modal.
   */
  const modalContent = (
    <div
      className="soldierModalOverlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="soldierModalBox"
      >
        {/* Close button */}
        <button
          onClick={onClose}
          aria-label="Close"
          className="soldierModalCloseBtn"
        >
          ✕
        </button>

        {/* Avatar + info */}
        <div className="soldierModalInfo">
          {avatarSrc ? (
            <img
              src={avatarSrc}
              alt="avatar"
              className="soldierModalAvatar"
            />
          ) : (
            <div className="soldierModalAvatarPlaceholder">
              👤
            </div>
          )}

          <div className="soldierModalInfoDetails">
            <h2 style={{ margin: 0 }}>{localSoldier.displayName}</h2>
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

          {extraActions && (
            <div className="soldierModalExtraActions">
              {extraActions}
            </div>
          )}
        </div>

        {/* Buttons for opening panels */}
        <div className="soldierModalActionsRow">
          <button
            onClick={() => togglePanel("motivation")}
            className="soldierModalActionBtn motivation"
          >
            מוטיבציה
          </button>
          <button
            onClick={() => togglePanel("professional")}
            className="soldierModalActionBtn professional"
          >
            תוצאות מבחנים מקצועיים
          </button>
        </div>

        <div className="soldierModalActionsRow2">
          <button
            onClick={() => togglePanel("sport")}
            className="soldierModalActionBtn sport"
          >
            תוצאות מבחני הספורט
          </button>
          <button
            onClick={() => togglePanel("mikrahot")}
            className="soldierModalActionBtn mikrahot"
          >
            תוצאות מבחני מקראות
          </button>
        </div>

        {/* Panels for motivation, sport, professional, and mikrahot results */}
        <div className="soldierModalPanel">
          {showMotivation && (
            <div className="soldierModalPanelContent">
              <h3 style={{ marginTop: 0 }}>תשובות מוטיבציה:</h3>
              {localSoldier.motivationForm ? (
                <ul className="soldierModalMotivationList">
                  {Object.entries(localSoldier.motivationForm).map(
                    ([questionKey, answerValue]) => (
                      <li key={questionKey} className="soldierModalMotivationItem">
                        <div className="soldierModalMotivationQuestion">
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
            <div className="soldierModalPanelContent">
              <h3 style={{ marginTop: 0 }}>תוצאות מבחן ספורט:</h3>
              {loadingSportResults ? (
                <div>טוען...</div>
              ) : errorSportResults ? (
                <div className="soldierModalError">{errorSportResults}</div>
              ) : sportResults.length === 0 ? (
                <div>אין תוצאות שמורות.</div>
              ) : (
                <ul className="soldierModalSportList">
                  {sportResults.map((resultItem, resultIndex) => (
                    <li
                      key={resultIndex}
                      className="soldierModalSportItem"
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
                          <span className="soldierModalSportPassed">עבר</span>
                        ) : (
                          <span className="soldierModalSportFailed">לא עבר</span>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {showProfessionalResults && soldierId && (
            <div className="soldierModalPanelContent">
              <ProfessionalTestsResultsPage
                userId={soldierId}
                onClose={() => setShowProfessionalResults(false)}
              />
            </div>
          )}

          {showMikrahotResults && soldierId && (
            <div className="soldierModalPanelContent">
              <MikrahotTestsResultsPage
                userId={soldierId}
                onClose={() => setShowMikrahotResults(false)}
              />
            </div>
          )}

          {/* Document uploader for soldier documents */}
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

          {/* PDF viewer for viewing documents */}
          {viewingUrl && (
            <PdfViewer url={viewingUrl} onClose={() => setViewingUrl(null)} />
          )}
        </div>
      </div>
    </div>
  );

  // Renders the modal using React portal
  return ReactDOM.createPortal(modalContent, document.body);
}