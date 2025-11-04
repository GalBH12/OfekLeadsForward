import React, { useEffect, useState } from "react";
import type { Soldier, DocEntry } from "../types";
import DocumentUploader from "./DocumentUploader";
import PdfViewer from "../components/PdfViewer";
import "../styles/SoldierModal.css";

const SoldierModal: React.FC<{
  soldier: Soldier;
  onClose: () => void;
  onDocUploaded?: (type: "hod" | "interview", entry: DocEntry) => void;
}> = ({ soldier, onClose, onDocUploaded }) => {
  // keep a local copy so we can update documents/notes without relying on parent
  const [localSoldier, setLocalSoldier] = useState<Soldier>(soldier);

  const getCurrentUserId = (): string | undefined => {
    try {
      const rawUser = localStorage.getItem("user");
      if (rawUser) {
        const parsedUser = JSON.parse(rawUser);
        if (parsedUser && (parsedUser._id || parsedUser.id)) return parsedUser._id ?? parsedUser.id;
      }
    } catch {}
    const token = localStorage.getItem("token");
    if (!token) return undefined;
    try {
      const payload = token.split(".")[1];
      const json = decodeURIComponent(
        atob(payload.replace(/-/g, "+").replace(/_/g, "/"))
          .split("")
          .map(char => "%" + ("00" + char.charCodeAt(0).toString(16)).slice(-2))
          .join("")
      );
      const obj = JSON.parse(json);
      return obj._id ?? obj.sub ?? obj.id ?? obj.userId;
    } catch {
      return undefined;
    }
  };

  // sync localSoldier when prop changes
  useEffect(() => { setLocalSoldier(soldier); }, [soldier]);

  // If the current user is the owner, fetch /api/soldier/:id/documents so they see commander notes
  useEffect(() => {
    const currentUserId = getCurrentUserId();
    const token = localStorage.getItem("token");
    if (!currentUserId || String(currentUserId) !== String(soldier._id)) return;
    let mounted = true;
    fetch(`/api/soldier/${soldier._id}/documents`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {}
    })
      .then(response => response.ok ? response.json() : null)
      .then(docData => {
        if (!mounted || !docData) return;
        setLocalSoldier(previous => ({ ...previous, documents: docData }));
      })
      .catch(() => {});
    return () => { mounted = false; };
  }, [soldier._id]);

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

  return (
    <div
      className="soldierModalOverlay"
      onClick={onClose}
    >
      <div
        onClick={(event) => event.stopPropagation()}
        className="soldierModalPanel"
      >
        {/* close button in top-left */}
        <button
          onClick={onClose}
          className="soldierModalClose"
          aria-label="Close"
        >
          ×
        </button>

        {/* center wrapper */}
        <div className="soldierCenterWrapper">
          <div className="soldierInner">

           {localSoldier.avatar && localSoldier._id && !modalImgError ? (
             <img
               src={`/api/profile/avatar/${localSoldier._id}`}
               alt="avatar"
               className="soldierAvatarImg"
               onError={() => setModalImgError(true)}
             />
           ) : (
             <div className="soldierAvatarPlaceholder">
               <span role="img" aria-label="avatar" className="avatarEmoji">👤</span>
             </div>
           )}

           <h3 className="soldierName">{localSoldier.displayName}</h3>
           <div className="soldierInfoRow"><strong>מייל:</strong> {localSoldier.email}</div>
           <div className="soldierInfoRow"><strong>מסגרת:</strong> {localSoldier.unitId || ""}</div>
           <div className="soldierInfoRow"><strong>מגדר:</strong> {localSoldier.gender || ""}</div>
           <div className="soldierInfoRow"><strong>כמות מבחנים:</strong> {localSoldier.stats?.testTaken ?? ""}</div>
           <div className="soldierInfoRow"><strong>דרגה:</strong> {localSoldier.rank || ""}</div>
           <div className="soldierInfoRow"><strong>שנות שירות:</strong> {localSoldier.serviceYears || ""}</div>
           <div className="soldierInfoRow"><strong>קב"א:</strong> {localSoldier.kaba || ""}</div>

           {/* buttons */}
           <div className="actionButtons">
             <button
               className="actionButton actionButtonBlue"
               onClick={() => { setShowMotivation(prev => !prev); setShowSportResults(false); }}
             >
               מוטיבציה
             </button>

             <button
               className="actionButton actionButtonGreen"
               onClick={() => {
                 const soldierIdToUse = localSoldier._id ?? soldier._id;
                 if (!soldierIdToUse) return;
                 if (!showSportResults) fetchSportResults(soldierIdToUse);
                 setShowSportResults(prev => !prev);
                 setShowMotivation(false);
               }}
             >
               תוצאות מבחני הספורט
             </button>
           </div>

           {showMotivation && (
             <div className="motivationBox">
               <h3>תשובות מוטיבציה:</h3>
               {localSoldier.motivationForm ? (
                 <ul className="noList">
                   {Object.entries(localSoldier.motivationForm).map(([questionKey, answerValue]) => (
                     <li key={questionKey} className="listItem">
                       <div className="listQuestion">{motivationQuestions[questionKey] || questionKey}</div>
                       <div>{String(answerValue).split(",").map((part, partIndex) => <div key={partIndex}>{part.trim()}</div>)}</div>
                     </li>
                   ))}
                 </ul>
               ) : <div>לא מולא</div>}
             </div>
           )}

           {showSportResults && (
             <div className="sportBox">
               <h3>תוצאות מבחן ספורט:</h3>
               {loadingSportResults ? (
                 <div>טוען...</div>
               ) : errorSportResults ? (
                 <div className="errorText">{errorSportResults}</div>
               ) : sportResults.length === 0 ? (
                 <div>אין תוצאות שמורות.</div>
               ) : (
                 <ul className="noList">
                   {sportResults.map((resultItem, resultIndex) => (
                     <li key={resultIndex} className="listItem">
                       <div><strong>מבחן {resultIndex + 1} ({new Date(resultItem.date ?? resultItem.createdAt).toLocaleString("he-IL")}):</strong></div>
                       <div>מרחק: {resultItem.distance} ק״מ</div>
                       <div>זמן: {resultItem.time}</div>
                       <div>שכיבות סמיכה: {resultItem.pushUps ?? 0}</div>
                       <div>תוצאה: {resultItem.passed ? <span className="resultPassed">עבר</span> : <span className="resultFailed">לא עבר</span>}</div>
                     </li>
                   ))}
                 </ul>
               )}
             </div>
           )}

          { (localSoldier._id ?? soldier._id) ? (
            <div className="uploaderWrap">
              <DocumentUploader
                 soldierId={localSoldier._id ?? soldier._id!}
                 docs={localSoldier.documents || {}}
                 onUploaded={(type, entry) => {
                   // update modal immediately
                   setLocalSoldier(previousSoldier => ({ ...previousSoldier, documents: { ...(previousSoldier.documents||{}), [type]: entry } }));
                   // propagate to parent page (updates list + selectedSoldier)
                   onDocUploaded?.(type, entry);
                 }}
                 openViewer={viewerUrl => setViewingUrl(viewerUrl)}
              />
            </div>
          ) : null}

          </div>{/* end maxWidth wrapper */}
        </div>{/* end center wrapper */}

           {viewingUrl && <PdfViewer url={viewingUrl} onClose={() => setViewingUrl(null)} />}
         </div>
       </div>
 );
};
export default SoldierModal;