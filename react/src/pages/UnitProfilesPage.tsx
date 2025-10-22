import React, { useEffect, useState } from "react";

interface Soldier {
  role: string;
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
}

interface UnitProfilesPageProps {
  unitId: string;
  isAdmin?: boolean;
}

const UnitProfilesPage: React.FC<UnitProfilesPageProps> = ({ unitId, isAdmin = false }) => {
  const [soldiers, setSoldiers] = useState<Soldier[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedSoldier, setSelectedSoldier] = useState<Soldier | null>(null);
  const [showMotivation, setShowMotivation] = useState(false);
  const [showSportResults, setShowSportResults] = useState(false);
  const [sportResults, setSportResults] = useState<any[]>([]);
  const [loadingSportResults, setLoadingSportResults] = useState(false);
  const [errorSportResults, setErrorSportResults] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [commanderImgError, setCommanderImgError] = useState(false);
  const [commanders, setCommanders] = useState<Record<string, Soldier>>({});
  const [modalImgError, setModalImgError] = useState(false);

  useEffect(() => {
    setLoading(true);
    let url = `/api/unit/${unitId}/soldiers`;
    if (isAdmin) {
      url = `/api/all-users`;
    }
    fetch(url, {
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
  }, [unitId, isAdmin]);

  useEffect(() => {
    if (isAdmin) {
      fetch("/api/all-users", {
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
      })
        .then(res => res.json())
        .then(data => {
          const commanderMap: Record<string, Soldier> = {};
          data.forEach((user: Soldier) => {
            if (user.role === "commander") {
              commanderMap[user.unitId] = user;
            }
          });
          setCommanders(commanderMap);
        });
    }
  }, [isAdmin]);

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

  if (loading) return (<div>טוען חיילים...</div>);
  if (error) return (<div style={{ color: "red" }}>{error}</div>);

  // Helper to render avatar
  const renderAvatar = (soldier: Soldier) => {
    if (soldier.avatar && soldier._id) {
      const avatarUrl = `/api/profile/avatar/${soldier._id}`;
      return (
        <img
          src={avatarUrl}
          alt="avatar"
          style={{ width: 48, height: 48, borderRadius: "50%", objectFit: "cover" }}
          onError={e => {
            (e.currentTarget as HTMLImageElement).style.display = "none";
          }}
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

  // Group soldiers by unitId (for admin, this is all units)
  const groupedSoldiers: Record<string, Soldier[]> = {};
  soldiers.forEach(soldier => {
    if (soldier.role === "admin") return;
    if (!groupedSoldiers[soldier.unitId]) {
      groupedSoldiers[soldier.unitId] = [];
    }
    groupedSoldiers[soldier.unitId].push(soldier);
  });

  // Filter by search (name or unit)
  const filteredGroupedSoldiers: Record<string, Soldier[]> = {};
  Object.entries(groupedSoldiers).forEach(([unitName, soldiersInUnit]) => {
    const filtered = soldiersInUnit.filter(s =>
      s.displayName.toLowerCase().includes(search.toLowerCase()) ||
      s.unitId.toLowerCase().includes(search.toLowerCase())
    );
    if (filtered.length > 0) {
      filteredGroupedSoldiers[unitName] = filtered;
    }
  });

  // after groupedSoldiers is computed
  const searchTrim = search.trim();
  const searchLower = searchTrim.toLowerCase();

  // detect if the search refers to a unit (מסגרת) by matching unit names/ids
  const matchingUnitNames = searchTrim
    ? Object.keys(groupedSoldiers).filter(u => u.toLowerCase().includes(searchLower))
    : [];

  const isSearchingUnit = searchTrim !== "" && matchingUnitNames.length > 0;

  // soldier search results (exclude admin/commander)
  const searchResults: Soldier[] = searchTrim
    ? soldiers.filter(s =>
        s.role !== "admin" &&
        s.role !== "commander" &&
        s.displayName.toLowerCase().includes(searchLower)
      )
    : [];

  // helper to render a single unit block (reuse existing layout)
  const renderUnitBlock = (unitName: string, soldiersInUnit: Soldier[]) => {
    const soldiersWithoutCommander = soldiersInUnit.filter(s => s.role !== "commander");
    return (
      <div key={unitName} style={{ marginBottom: 32 }}>
        <h3 style={{ margin: "16px 0 8px 0", color: "#3498db" }}>{unitName}</h3>

        {isAdmin && commanders[unitName] && (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 16,
              background: "#f3f8ff",
              border: "2px solid #3498db",
              borderRadius: 12,
              padding: "12px 18px",
              marginBottom: 18,
              maxWidth: 340
            }}
          >
            {(!commanderImgError && commanders[unitName].avatar && commanders[unitName]._id) ? (
              <img
                src={`/api/profile/avatar/${commanders[unitName]._id}`}
                alt="commander avatar"
                style={{
                  width: 64,
                  height: 64,
                  borderRadius: "50%",
                  objectFit: "cover",
                  marginLeft: 8
                }}
                onError={() => setCommanderImgError(true)}
              />
            ) : (
              <div style={{
                width: 64, height: 64, borderRadius: "50%",
                background: "#ccc", display: "flex", alignItems: "center", justifyContent: "center", marginLeft: 8
              }}>
                <span role="img" aria-label="avatar" style={{ fontSize: 40 }}>👤</span>
              </div>
            )}
            <div>
              <div style={{ fontWeight: "bold", fontSize: 18 }}>
                {commanders[unitName].displayName}
              </div>
              <div style={{ color: "#3498db", fontWeight: "bold" }}>מפקד/ת מסגרת</div>
              <div style={{ fontSize: 13, color: "#888" }}>{commanders[unitName].email}</div>
              <div style={{ fontSize: 13, color: "#888" }}>{commanders[unitName].rank}</div>
            </div>
          </div>
        )}

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(2, 1fr)",
            gap: 16,
          }}
        >
          {soldiersWithoutCommander.map(soldier => (
            <div
              key={soldier._id}
              style={{
                border: "1px solid #eee",
                padding: 8,
                borderRadius: 8,
                cursor: "pointer",
                textAlign: "center",
              }}
              onClick={() => {
                setSelectedSoldier(soldier);
                setShowMotivation(false);
                setShowSportResults(false);
              }}
            >
              {renderAvatar(soldier)}
              <div style={{ marginTop: 8 }}><strong>{soldier.displayName}</strong></div>
              <div style={{ fontSize: 12, color: "#888" }}>{soldier.unitId}</div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div>
      <h2>חיילי היחידה</h2>
      {/* Search bar for admin */}
      {isAdmin && (
        <input
          type="text"
          placeholder="חפש לפי שם או מסגרת"
          value={search}
          onChange={e => setSearch(e.target.value)}
          style={{
            marginBottom: 16,
            padding: "8px 12px",
            borderRadius: 6,
            border: "1px solid #ccc",
            width: 220
          }}
        />
      )}

      {/* Search behavior:
            - if searching a unit (מסגרת) -> show grouped view for matching unit(s)
            - else if searching a soldier -> show only matching soldier(s) (no commanders)
            - if no search -> show normal grouped view (all filteredGroupedSoldiers)
      */}
      {searchTrim ? (
        isSearchingUnit ? (
          // show grouped view for matched units (full unit content)
          matchingUnitNames.map(unitName => renderUnitBlock(unitName, groupedSoldiers[unitName] || []))
        ) : (
          // show flat grid of matched soldiers (exclude commanders/admin)
          searchResults.length === 0 ? (
            <div>לא נמצאו חיילים בשם זה.</div>
          ) : (
            <div style={{
              display: "grid",
              gridTemplateColumns: "repeat(2, 1fr)",
              gap: 16,
              marginBottom: 24
            }}>
              {searchResults.map(soldier => (
                <div
                  key={soldier._id}
                  style={{
                    border: "1px solid #eee",
                    padding: 8,
                    borderRadius: 8,
                    cursor: "pointer",
                    textAlign: "center",
                  }}
                  onClick={() => {
                    setSelectedSoldier(soldier);
                    setShowMotivation(false);
                    setShowSportResults(false);
                  }}
                >
                  {renderAvatar(soldier)}
                  <div style={{ marginTop: 8 }}><strong>{soldier.displayName}</strong></div>
                  <div style={{ fontSize: 12, color: "#888" }}>{soldier.unitId}</div>
                </div>
              ))}
            </div>
          )
        )
      ) : (
        // no search -> original grouped display (filteredGroupedSoldiers)
        Object.entries(filteredGroupedSoldiers).map(([unitName, soldiersInUnit]) => renderUnitBlock(unitName, soldiersInUnit))
      )}

      {/* Soldier details modal/page */}
      {selectedSoldier && (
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
          maxHeight: "calc(100vh - 80px)",   // limit height to viewport
          overflowY: "auto",                 // enable scrolling when content is tall
          boxSizing: "border-box"
        }}>
          <button
            style={{
              position: "absolute",
              top: 12,
              left: 12,
              background: "transparent",
              border: "none",
              fontSize: 20,
              cursor: "pointer"
            }}
            onClick={() => setSelectedSoldier(null)}
            title="סגור"
          >✖</button>

          <div style={{ textAlign: "center", paddingTop: 8 }}>
            {selectedSoldier.avatar && selectedSoldier._id && !modalImgError ? (
              <img
                src={`/api/profile/avatar/${selectedSoldier._id}`}
                alt="avatar"
                style={{
                  width: 140,
                  height: 140,
                  borderRadius: "50%",
                  objectFit: "cover",
                  marginBottom: 12,
                  display: "inline-block"
                }}
                onError={() => setModalImgError(true)}
              />
            ) : (
              <div style={{
                width: 140, height: 140, borderRadius: "50%",
                background: "#ccc", display: "flex", alignItems: "center", justifyContent: "center",
                marginBottom: 12
              }}>
                <span role="img" aria-label="avatar" style={{ fontSize: 80 }}>👤</span>
              </div>
            )}
            <h3>{selectedSoldier.displayName}</h3>
            <div><strong>מייל:</strong> {selectedSoldier.email}</div>
            <div><strong>מסגרת:</strong> {selectedSoldier.unitId || ""}</div>
            <div><strong>מגדר:</strong> {selectedSoldier.gender || ""}</div>
            <div><strong>כמות מבחנים:</strong> {selectedSoldier.stats?.testTaken ?? ""}</div>
            <div><strong>דרגה:</strong> {selectedSoldier.rank || ""}</div>
            <div><strong>שנות שירות:</strong> {selectedSoldier.serviceYears || ""}</div>
            <div><strong>קב"א:</strong> {selectedSoldier.kaba || ""}</div>
            {/* Motivation and sport results buttons */}
            <div style={{ display: "flex", gap: 8, justifyContent: "center", margin: "16px 0" }}>
              {/* Motivation button */}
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
                onClick={() => {
                  setShowMotivation(prev => !prev);
                  setShowSportResults(false); // Close sport results if opening motivation
                }}
              >
                מוטיבציה
              </button>

              {/* Sport results button */}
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
                  setShowSportResults(prev => !prev);
                  setShowMotivation(false); // Close motivation if opening sport results
                }}
              >
                תוצאות מבחני הספורט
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