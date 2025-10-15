import React, { useEffect, useState } from "react";

interface Soldier {
  unitId: string;
  gender: string;
  stats: any;
  rank: string;
  serviceYears: string;
  kaba: string;
  _id: string;
  displayName: string;
  email: string;
  avatar?: { data?: string | Uint8Array; contentType?: string };
  motivationForm?: Record<string, any>;
  // Add other fields as needed
}

interface UnitProfilesPageProps {
  unitId: string;
}

const UnitProfilesPage: React.FC<UnitProfilesPageProps> = ({ unitId }) => {
  const [soldiers, setSoldiers] = useState<Soldier[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedSoldier, setSelectedSoldier] = useState<Soldier | null>(null);
  const [showMotivation, setShowMotivation] = useState(false);
  const [showSportResults, setShowSportResults] = useState(false);
  const [sportResults, setSportResults] = useState<any[]>([]);
  const [loadingSportResults, setLoadingSportResults] = useState(false);
  const [errorSportResults, setErrorSportResults] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/unit/${unitId}/soldiers`, {
      headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
    })
      .then(res => res.json())
      .then(data => {
        setSoldiers(data);
        setLoading(false);
      })
      .catch(() => {
        setError("שגיאה בטעינת החיילים");
        setLoading(false);
      });
  }, [unitId]);

  const fetchSportResults = async (soldierId: string) => {
    setLoadingSportResults(true);
    setErrorSportResults(null);
    const token = localStorage.getItem("token");
    try {
      const res = await fetch(`/api/sport-tests/${soldierId}`, {
        headers: { Authorization: `Bearer ${token}` }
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

  if (loading) return <div>טוען חיילים...</div>;
  if (error) return <div style={{ color: "red" }}>{error}</div>;

  // Helper to render avatar
  const renderAvatar = (soldier: Soldier) => {
    if (soldier.avatar && soldier._id) {
      const avatarUrl = `/api/profile/avatar/${soldier._id}`;
      return (
        <img
          src={avatarUrl}
          alt="avatar"
          style={{ width: 48, height: 48, borderRadius: "50%", objectFit: "cover" }}
        />
      );
    }
    // Default avatar
    return (
      <div style={{
        width: 48, height: 48, borderRadius: "50%",
        background: "#ccc", display: "flex", alignItems: "center", justifyContent: "center"
      }}>
        <span role="img" aria-label="avatar" style={{ fontSize: 32 }}>👤</span>
      </div>
    );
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

  return (
    <div>
      <h2>חיילי היחידה</h2>
      {soldiers.length === 0 && <div>אין חיילים בפלוגה זו.</div>}

      {/* List of soldiers */}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 16 }}>
        {soldiers.map(soldier => (
          <div
            key={soldier._id}
            style={{
              border: "1px solid #eee",
              margin: 8,
              padding: 8,
              borderRadius: 8,
              cursor: "pointer",
              width: 180,
              textAlign: "center"
            }}
            onClick={() => {
              setSelectedSoldier(soldier);
              setShowMotivation(false);
            }}
          >
            {renderAvatar(soldier)}
            <div style={{ marginTop: 8 }}><strong>{soldier.displayName}</strong></div>
          </div>
        ))}
      </div>

      {/* Soldier details modal/page */}
      {selectedSoldier && (
        <div style={{
          position: "fixed",
          top: 60,
          left: "50%",
          transform: "translateX(-50%)",
          background: "#fff",
          borderRadius: 12,
          boxShadow: "0 2px 16px #0002",
          padding: 32,
          zIndex: 200,
          minWidth: 320,
          maxWidth: 400
        }}>
          <button
            style={{ float: "left", background: "transparent", border: "none", fontSize: 20, cursor: "pointer" }}
            onClick={() => setSelectedSoldier(null)}
            title="סגור"
          >✖</button>
          <div style={{ textAlign: "center" }}>
            {renderAvatar(selectedSoldier)}
            <h3>{selectedSoldier.displayName}</h3>
            <div><strong>מייל:</strong> {selectedSoldier.email}</div>
            <div><strong>פלוגה:</strong> {selectedSoldier.unitId || ""}</div>
            <div><strong>מגדר:</strong> {selectedSoldier.gender || ""}</div>
            <div><strong>כמות מבחנים:</strong> {selectedSoldier.stats?.testTaken ?? ""}</div>
            <div><strong>דרגה:</strong> {selectedSoldier.rank || ""}</div>
            <div><strong>שנות שירות:</strong> {selectedSoldier.serviceYears || ""}</div>
            <div><strong>קב"א:</strong> {selectedSoldier.kaba || ""}</div>
            {/* Motivation and sport results buttons */}
            <div style={{ display: "flex", gap: 8, justifyContent: "center", margin: "16px 0" }}>
              <button
                style={{
                  background: "#3498db",
                  color: "#fff",
                  border: "none",
                  borderRadius: "6px",
                  padding: "8px 18px",
                  fontWeight: "bold",
                  cursor: "pointer"
                }}
                onClick={() => setShowMotivation((prev) => !prev)}
              >
                מוטיבציה
              </button>
              <button
                style={{
                  background: "#27ae60",
                  color: "#fff",
                  border: "none",
                  borderRadius: "6px",
                  padding: "8px 18px",
                  fontWeight: "bold",
                  cursor: "pointer"
                }}
                onClick={() => {
                  if (!showSportResults) fetchSportResults(selectedSoldier._id);
                  setShowSportResults((prev) => !prev);
                }}
              >
                תוצאות מבחן ספורט
              </button>
            </div>
            {showMotivation && (
              <div
                style={{
                  marginTop: 12,
                  textAlign: "right",
                  direction: "rtl",
                  maxHeight: 200,
                  overflowY: "auto",
                  border: "1px solid #eee",
                  borderRadius: 8,
                  padding: "8px"
                }}
              >
                <h3>תשובות מוטיבציה:</h3>
                {selectedSoldier.motivationForm
                  ? (
                    <ul style={{ paddingRight: 0, marginRight: 0 }}>
                      {Object.entries(selectedSoldier.motivationForm).map(([key, value]) => (
                        <li
                          key={key}
                          style={{ marginBottom: "16px", listStyle: "none" }}
                        >
                          <div style={{ fontWeight: "bold" }}>
                            {motivationQuestions[key] || key}
                          </div>
                          <div>
                            {String(value)
                              .split(",")
                              .map((part, idx) => (
                                <div key={idx}>{part.trim()}</div>
                              ))}
                          </div>
                        </li>
                      ))}
                    </ul>
                  )
                  : <div>לא מולא</div>}
              </div>
            )}
            {showSportResults && (
              <div
                style={{
                  marginTop: 12,
                  textAlign: "right",
                  direction: "rtl",
                  maxHeight: 200,
                  overflowY: "auto",
                  border: "1px solid #eee",
                  borderRadius: 8,
                  padding: "8px"
                }}
              >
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
                        <div>
                          <strong>מבחן {idx + 1} ({new Date(res.date ?? res.createdAt).toLocaleString("he-IL")}):</strong>
                        </div>
                        <div>מרחק: {res.distance} ק״מ</div>
                        <div>זמן: {res.time}</div>
                        <div>שכיבות סמיכה: {res.pushUps ?? 0}</div>
                        <div>
                          תוצאה:{" "}
                          {res.passed
                            ? <span style={{ color: "green" }}>עבר</span>
                            : <span style={{ color: "red" }}>לא עבר</span>
                          }
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default UnitProfilesPage;