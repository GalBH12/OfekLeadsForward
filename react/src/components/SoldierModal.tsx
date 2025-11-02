import React, { useEffect, useState } from "react";
import type { Soldier, DocEntry } from "../types";
import DocumentUploader from "./DocumentUploader";
import PdfViewer from "../components/PdfViewer";

const SoldierModal: React.FC<{
  soldier: Soldier;
  onClose: () => void;
  onDocUploaded?: (type: "hod" | "interview", entry: DocEntry) => void;
}> = ({ soldier, onClose, onDocUploaded }) => {
  // keep a local copy so we can update documents/notes without relying on parent
  const [localSoldier, setLocalSoldier] = useState<Soldier>(soldier);

  const getCurrentUserId = (): string | undefined => {
    try {
      const raw = localStorage.getItem("user");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && (parsed._id || parsed.id)) return parsed._id ?? parsed.id;
      }
    } catch {}
    const token = localStorage.getItem("token");
    if (!token) return undefined;
    try {
      const payload = token.split(".")[1];
      const json = decodeURIComponent(
        atob(payload.replace(/-/g, "+").replace(/_/g, "/"))
          .split("")
          .map(c => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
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
    const currentId = getCurrentUserId();
    const token = localStorage.getItem("token");
    if (!currentId || String(currentId) !== String(soldier._id)) return;
    let mounted = true;
    fetch(`/api/soldier/${soldier._id}/documents`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {}
    })
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        if (!mounted || !data) return;
        setLocalSoldier(prev => ({ ...prev, documents: data }));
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
    <div
      // full-screen overlay
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 10000,
        background: "rgba(0,0,0,0.6)",
        display: "flex",
        alignItems: "stretch",   // allow content to fill vertically
        justifyContent: "center",
        padding: 0,              // zero padding so inner panel can be edge-to-edge
      }}
      onClick={onClose}
    >
      <div
        // full-screen panel
        onClick={(e) => e.stopPropagation()}
        style={{
          background: "#fff",
          width: "100%",
          height: "100%",
          maxWidth: "100%",
          maxHeight: "100%",
          borderRadius: 0,
          overflow: "auto",
          position: "relative",
          boxShadow: "none",
          padding: 20,
        }}
      >
        {/* close button in top-left */}
        <button
          onClick={onClose}
          style={{
            position: "absolute",
            top: 12,
            left: 12,
            right: "auto",
            zIndex: 10,
            background: "transparent",
            border: "none",
            fontSize: 40,
            cursor: "pointer",
            padding: 6,
            lineHeight: 1
          }}
          aria-label="Close"
        >
          ×
        </button>

        {/* center wrapper: keeps buttons centered but makes opened boxes fit the modal width */}
        <div style={{ paddingTop: 8, display: "flex", flexDirection: "column", alignItems: "center" }}>
          <div style={{ width: "100%", maxWidth: 900 }}>

           {localSoldier.avatar && localSoldier._id && !modalImgError ? (
             <img
               src={`/api/profile/avatar/${localSoldier._id}`}
               alt="avatar"
               style={{ width: 140, height: 140, borderRadius: "50%", objectFit: "cover", marginBottom: 12 }}
               onError={() => setModalImgError(true)}
             />
           ) : (
             <div style={{ width: 140, height: 140, borderRadius: "50%", background: "#ccc", display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 12 }}>
               <span role="img" aria-label="avatar" style={{ fontSize: 80 }}>👤</span>
             </div>
           )}

           <h3 style={{ margin: "6px 0 4px" }}>{localSoldier.displayName}</h3>
           <div><strong>מייל:</strong> {localSoldier.email}</div>
           <div><strong>מסגרת:</strong> {localSoldier.unitId || ""}</div>
           <div><strong>מגדר:</strong> {localSoldier.gender || ""}</div>
           <div><strong>כמות מבחנים:</strong> {localSoldier.stats?.testTaken ?? ""}</div>
           <div><strong>דרגה:</strong> {localSoldier.rank || ""}</div>
           <div><strong>שנות שירות:</strong> {localSoldier.serviceYears || ""}</div>
           <div><strong>קב"א:</strong> {localSoldier.kaba || ""}</div>

           {/* buttons: make them stretch to the same width as the boxes they open */}
           <div style={{ display: "flex", gap: 8, margin: "16px 0", width: "100%" }}>
             <button
               style={{
                 flex: 1,
                 minWidth: 0,
                 background: "#3498db",
                 color: "#fff",
                 border: "none",
                 borderRadius: "6px",
                 padding: "10px 12px",
                 fontWeight: "bold",
                 cursor: "pointer"
               }}
               onClick={() => { setShowMotivation(prev => !prev); setShowSportResults(false); }}
             >
               מוטיבציה
             </button>

             <button
               style={{
                 flex: 1,
                 minWidth: 0,
                 background: "#27ae60",
                 color: "#fff",
                 border: "none",
                 borderRadius: "6px",
                 padding: "10px 12px",
                 fontWeight: "bold",
                 cursor: "pointer"
               }}
               onClick={() => {
                 const id = localSoldier._id ?? soldier._id;
                 if (!id) return;
                 if (!showSportResults) fetchSportResults(id);
                 setShowSportResults(prev => !prev);
                 setShowMotivation(false);
               }}
             >
               תוצאות מבחני הספורט
             </button>
           </div>

           {showMotivation && (
             <div style={{ marginTop: 12, textAlign: "right", width: "92%", maxHeight: 400, overflowY: "auto", border: "1px solid #eee", borderRadius: 8, padding: "12px" }}>
               <h3>תשובות מוטיבציה:</h3>
               {localSoldier.motivationForm ? (
                 <ul style={{ paddingRight: 0, marginRight: 0 }}>
                   {Object.entries(localSoldier.motivationForm).map(([key, value]) => (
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
             <div style={{ marginTop: 12, textAlign: "right", width: "100%", maxHeight: 400, overflowY: "auto", border: "1px solid #eee", borderRadius: 8, padding: "12px" }}>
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

          { (localSoldier._id ?? soldier._id) ? (
            <div style={{ marginTop: 12, marginBottom: 35 /* gap from interview box to bottom */ }}>
              <DocumentUploader
                 soldierId={localSoldier._id ?? soldier._id!}
                 docs={localSoldier.documents || {}}
                 onUploaded={(type, entry) => {
                   // update modal immediately
                   setLocalSoldier(s => ({ ...s, documents: { ...(s.documents||{}), [type]: entry } }));
                   // propagate to parent page (updates list + selectedSoldier)
                   onDocUploaded?.(type, entry);
                 }}
                 openViewer={url => setViewingUrl(url)}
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