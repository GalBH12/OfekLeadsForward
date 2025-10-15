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
  avatar?: { data?: string; contentType?: string };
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

  if (loading) return <div>טוען חיילים...</div>;
  if (error) return <div style={{ color: "red" }}>{error}</div>;

  // Helper to render avatar
  const renderAvatar = (avatar?: { data?: string; contentType?: string }) => {
    if (avatar?.data && avatar?.contentType) {
      return (
        <img
          src={`data:${avatar.contentType};base64,${avatar.data}`}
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
            {renderAvatar(soldier.avatar)}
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
            {renderAvatar(selectedSoldier.avatar)}
            <h3>{selectedSoldier.displayName}</h3>
            <div><strong>מייל:</strong> {selectedSoldier.email}</div>
            <div><strong>פלוגה:</strong> {selectedSoldier.unitId || ""}</div>
            <div><strong>מגדר:</strong> {selectedSoldier.gender || ""}</div>
            <div><strong>כמות מבחנים:</strong> {selectedSoldier.stats?.testTaken ?? ""}</div>
            <div><strong>דרגה:</strong> {selectedSoldier.rank || ""}</div>
            <div><strong>שנות שירות:</strong> {selectedSoldier.serviceYears || ""}</div>
            <div><strong>קב"א:</strong> {selectedSoldier.kaba || ""}</div>
            {/* Motivation button */}
            <button
              style={{
                margin: "16px 0",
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
          </div>
        </div>
      )}
    </div>
  );
};

export default UnitProfilesPage;