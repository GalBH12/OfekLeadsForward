import React, { useEffect, useState } from "react";
import type { DocEntry, Soldier } from "../types";
import SoldierCard from "../components/SoldierCard";
import SoldierModal from "../components/SoldierModal";
import ProfessionalTestsResultsPage from "./ProfessionalTestsResultsPage";
import ReactDOM from "react-dom";
import StatisticsofSoldiers from "./StatisticsofSoldiers ";
import { episodesProfessional } from "../data/miktzohiEpisodes";
import { episodesMikrahot } from "../data/mikrahotEpisodes";

interface UnitProfilesPageProps {
  unitId: string;
  isAdmin?: boolean;
}

const UnitProfilesPage: React.FC<UnitProfilesPageProps> = ({ unitId, isAdmin = false }) => {
  const [soldiers, setSoldiers] = useState<Soldier[]>([]);
  const [selectedSoldier, setSelectedSoldier] = useState<Soldier | null>(null);
  const [search, setSearch] = useState("");
  const [commanderImgError, setCommanderImgError] = useState(false);
  const [commanders, setCommanders] = useState<Record<string, Soldier>>({});
  const [loading, setLoading] = useState(true);
  const [modalLoading, setModalLoading] = useState(false);
  const [showSoldierTests, setShowSoldierTests] = useState(false); // new
  const [activeTab, setActiveTab] = useState<"unit" | "stats">("unit");

  // compute viewer info synchronously (try localStorage.user then token) so UI shows immediately
  const getInitialViewer = () => {
    try {
      const raw = localStorage.getItem("user");
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          role: (parsed.role || parsed.Role || "").toString().toLowerCase() || undefined,
          unitId: (parsed.unitId || parsed.unit || "").toString().trim() || undefined
        };
      }
    } catch {}
    try {
      const token = localStorage.getItem("token");
      if (token) {
        const payload = token.split(".")[1] || "";
        const json = JSON.parse(decodeURIComponent(atob(payload.replace(/-/g, "+").replace(/_/g, "/")).split("").map(char => "%" + ("00" + char.charCodeAt(0).toString(16)).slice(-2)).join("")));
        return {
          role: (json.role || json.Role || "").toString().toLowerCase() || undefined,
          unitId: (json.unitId || json.unit || json.unit_id || "").toString().trim() || undefined
        };
      }
    } catch {}
    return { role: undefined, unitId: undefined };
  };

  const initialViewer = getInitialViewer();
  const [viewerRole, setViewerRole] = useState<string | undefined>(initialViewer.role);
  const [viewerUnitId, setViewerUnitId] = useState<string | undefined>(initialViewer.unitId);

  // keep the effect as a fallback to refresh from /api/me if needed
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const token = localStorage.getItem("token");
        if (!token) return;
        const res = await fetch("/api/me", { headers: { Authorization: `Bearer ${token}` } });
        if (!res.ok) return;
        const me = await res.json();
        if (!mounted) return;
        setViewerRole((me.role || me.Role || "").toString().toLowerCase() || undefined);
        setViewerUnitId((me.unitId || me.unit || "").toString().trim() || undefined);
      } catch (error) {}
    })();
    return () => { mounted = false; };
  }, []);

  // computed permission to show search: admin prop OR commander viewing their own unit
  const canSearch = isAdmin || (viewerRole === "commander" && viewerUnitId && String(viewerUnitId) === String(unitId));

  // update soldier in-memory + persist small cache to localStorage
  const handleDocUploaded = (soldierId: string, type: "hod" | "interview", entry: DocEntry) => {
    setSoldiers(previousSoldiers => {
      const next = previousSoldiers.map(s => s._id === soldierId ? { ...s, documents: { ...(s.documents || {}), [type]: entry } } : s);
      try { localStorage.setItem(`soldiers_${unitId}`, JSON.stringify(next)); } catch {}
      return next;
    });
    setSelectedSoldier(previousSelected => {
      if (!previousSelected || previousSelected._id !== soldierId) return previousSelected;
      return { ...previousSelected, documents: { ...(previousSelected.documents || {}), [type]: entry } };
    });
  };

  // On mount load either server result OR local cache then refresh from server
  useEffect(() => {
    let mounted = true;
    setLoading(true);
    const cached = localStorage.getItem(`soldiers_${unitId}`);
    if (cached) {
      try { setSoldiers(JSON.parse(cached)); } catch {}
    }

    (async () => {
      const token = localStorage.getItem("token");
      const url = isAdmin ? `/api/all-users` : `/api/unit/${unitId}/soldiers`;
      try {
        const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
        const fetchedData = await res.json();
        if (!mounted) return;
        setSoldiers(fetchedData);
        try { localStorage.setItem(`soldiers_${unitId}`, JSON.stringify(fetchedData)); } catch {}

        // if admin view, derive commanders map from returned users
        if (isAdmin) {
          const commanderMap: Record<string, Soldier> = {};
          (fetchedData || []).forEach((user: Soldier) => {
            if (user.role === "commander" && user.unitId) commanderMap[user.unitId] = user;
          });
          if (mounted) setCommanders(commanderMap);
        }
      } catch (fetchError) {
        // ignore / show fallback
      } finally {
        if (mounted) setLoading(false);
      }
    })();

    return () => { mounted = false; };
  }, [unitId, isAdmin]);

  // Helper to render avatar
  const renderAvatar = (soldier: Soldier) => {
    if (soldier.avatar && soldier._id) {
      const avatarUrl = `/api/profile/avatar/${soldier._id}`;
      return (
        <img
          src={avatarUrl}
          alt="avatar"
          style={{ width: 48, height: 48, borderRadius: "50%", objectFit: "cover" }}
          onError={event => {
            (event.currentTarget as HTMLImageElement).style.display = "none";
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


  // Group soldiers by unitId (for admin, this is all units)
  const groupedSoldiers: Record<string, Soldier[]> = {};
  soldiers.forEach(soldierItem => {
    if (soldierItem.role === "admin") return;
    const key = soldierItem.unitId ?? "לא ידוע";
    if (!groupedSoldiers[key]) groupedSoldiers[key] = [];
    groupedSoldiers[key].push(soldierItem);
  });

  // Filter by search (name or unit)
  const filteredGroupedSoldiers: Record<string, Soldier[]> = {};
  Object.entries(groupedSoldiers).forEach(([unitName, soldiersInUnit]) => {
    const queryLower = search.toLowerCase();
    const filtered = soldiersInUnit.filter(soldierInUnit =>
      (soldierInUnit.displayName || "").toLowerCase().includes(queryLower) ||
      ((soldierInUnit.unitId || "").toLowerCase().includes(queryLower))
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
    ? Object.keys(groupedSoldiers).filter(unitName => unitName.toLowerCase().includes(searchLower))
    : [];

  const isSearchingUnit = searchTrim !== "" && matchingUnitNames.length > 0;

  // soldier search results (exclude admin/commander)
  const searchResults: Soldier[] = searchTrim
    ? soldiers.filter(soldierItem =>
        soldierItem.role !== "admin" &&
        soldierItem.role !== "commander" &&
        soldierItem.displayName.toLowerCase().includes(searchLower)
      )
    : [];

  // helper to render a single unit block (reuse existing layout)
  const renderUnitBlock = (unitName: string, soldiersInUnit: Soldier[]) => {
    const soldiersWithoutCommander = soldiersInUnit.filter(soldierInUnit => soldierInUnit.role !== "commander");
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
          {soldiersWithoutCommander.map(soldierCard => (
            <SoldierCard key={soldierCard._id} soldier={soldierCard} onClick={clickedSoldier => openSoldier(clickedSoldier)} />
          ))}
        </div>
      </div>
    );
  };

  // replace in render where you setSelectedSoldier(s) with this helper:
  const openSoldier = async (soldierToOpen: Soldier) => {
    if (modalLoading) return; // prevent duplicate opens
    
    // if no id, just open the data we have
    if (!soldierToOpen._id) {
      setSelectedSoldier(soldierToOpen);
      return;
    }
    
    setModalLoading(true);
    try {
      const token = localStorage.getItem("token");
      const res = await fetch(`/api/soldier/${soldierToOpen._id}/documents`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      
      if (res.ok) {
        const docs = await res.json();
        // Ensure docs has the expected structure
        setSelectedSoldier({ 
          ...soldierToOpen, 
          documents: {
            hod: Array.isArray(docs?.hod) ? docs.hod : [],
            interview: Array.isArray(docs?.interview) ? docs.interview : []
          }
        });
      } else {
        console.warn("[openSoldier] Failed to fetch docs, status:", res.status);
        // Still open the soldier with empty documents
        setSelectedSoldier({ 
          ...soldierToOpen, 
          documents: { hod: [], interview: [] }
        });
      }
    } catch (requestError) {
      console.error("[openSoldier] Error fetching docs:", requestError);
      // Still open the soldier with empty documents
      setSelectedSoldier({ 
        ...soldierToOpen, 
        documents: { hod: [], interview: [] }
      });
    } finally {
      setModalLoading(false);
    }
  };

  // pass handler down to modal / soldier component
  // example when opening modal:
  // <SoldierModal soldier={selectedSoldier} onClose={() => setSelectedSoldier(null)} onDocUploaded={(type, entry) => handleDocUploaded(selectedSoldier!._id, type, entry)} />

  return (
    <>
      {loading && (
        <div style={{
          position: "fixed",
          inset: 0,
          background: "rgba(255,255,255,0.9)",
          zIndex: 9999,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          direction: "rtl"
        }}>
          <div style={{ textAlign: "center" }}>
            <div style={{ fontSize: 20, marginBottom: 12 }}>טוען נתונים...</div>
            <div style={{ width: 48, height: 48, borderRadius: 24, border: "4px solid #eee", borderTopColor: "#3498db", animation: "spin 1s linear infinite", margin: "0 auto" }} />
            <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
          </div>
        </div>
      )}
      {modalLoading && (
        <div style={{
          position: "fixed",
          inset: 0,
          background: "rgba(255,255,255,0.85)",
          zIndex: 10000,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          direction: "rtl"
        }}>
          <div style={{ textAlign: "center" }}>
            <div style={{ fontSize: 18, marginBottom: 10 }}>טוען פרופיל חייל...</div>
            <div style={{ width: 40, height: 40, borderRadius: 20, border: "4px solid #eee", borderTopColor: "#3498db", animation: "spin 1s linear infinite", margin: "0 auto" }} />
            <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
          </div>
        </div>
      )}
      <div>
        {/* Tab Switcher */}
        <div style={{ direction: "rtl", margin: "24px 0 28px 0", display: "flex", justifyContent: "center" }}>
          <div
            style={{
              direction: "ltr",
              position: "relative",
              display: "inline-flex",
              border: "2px solid #3498db",
              borderRadius: 48,
              background: "linear-gradient(145deg,#f2f9ff,#e9f4fd)",
              overflow: "hidden",
              boxShadow: "0 4px 10px rgba(0,0,0,0.08)",
              userSelect: "none"
            }}
          >
            {/* Indicator */}
            <div
              style={{
                position: "absolute",
                top: 0,
                bottom: 0,
                left: 0,
                width: "50%",
                background: "linear-gradient(135deg,#3498db,#2679b1)",
                borderRadius: 44,
                transform: activeTab === "unit" ? "translateX(0%)" : "translateX(100%)",
                transition: "transform .45s cubic-bezier(.65,.05,.36,1)",
                boxShadow: "inset 0 0 10px rgba(255,255,255,0.25)"
              }}
            />
            <button
              onClick={() => setActiveTab("unit")}
              style={{
                position: "relative",
                zIndex: 2,
                background: "none",
                border: "none",
                padding: "14px 34px",
                fontSize: 15,
                fontWeight: 600,
                cursor: "pointer",
                color: activeTab === "unit" ? "#fff" : "#1f4e68",
                letterSpacing: ".5px",
                transition: "color .35s",
                minWidth: 140
              }}
              aria-selected={activeTab === "unit"}
            >
              חיילי היחידה
            </button>
            {(isAdmin || viewerRole === "admin" || viewerRole === "commander") && (
              <button
                onClick={() => setActiveTab("stats")}
                style={{
                  position: "relative",
                  zIndex: 2,
                  background: "none",
                  border: "none",
                  padding: "14px 34px",
                  fontSize: 15,
                  fontWeight: 600,
                  cursor: "pointer",
                  color: activeTab === "stats" ? "#fff" : "#1f4e68",
                  letterSpacing: ".5px",
                  transition: "color .35s",
                  minWidth: 140
                }}
                aria-selected={activeTab === "stats"}
              >
                נתוני החיילים
              </button>
            )}
          </div>
        </div>

        {/* Tab Content */}
        {activeTab === "unit" ? (
          // ...existing unit soldiers rendering...
          <>
            <h2 style={{ marginTop: 35 }}>חיילי היחידה</h2>
            {/* הסר מכאן את שורת החיפוש */}
            {/* ...rest of unit tab code... */}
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
                    {searchResults.map(resultSoldier => (
                      <div
                        key={resultSoldier._id}
                        style={{
                          border: "1px solid #eee",
                          padding: 8,
                          borderRadius: 8,
                          cursor: "pointer",
                          textAlign: "center",
                        }}
                        onClick={() => openSoldier(resultSoldier)}
                      >
                        {renderAvatar(resultSoldier)}
                        <div style={{ marginTop: 8 }}><strong>{resultSoldier.displayName}</strong></div>
                        <div style={{ fontSize: 12, color: "#888" }}>{resultSoldier.unitId}</div>
                      </div>
                    ))}
                  </div>
                )
              )
            ) : (
              // no search -> original grouped display (filteredGroupedSoldiers)
              Object.entries(filteredGroupedSoldiers).map(([unitName, soldiersInUnit]) => renderUnitBlock(unitName, soldiersInUnit))
            )}
          </>
        ) : (
          // Statistics Table
          (isAdmin || viewerRole === "admin" || viewerRole === "commander") ? (
            <>
              {/* הוסף כאן את שורת החיפוש */}
              {canSearch && (
                <input
                  type="text"
                  placeholder="חפש לפי שם או מסגרת"
                  value={search}
                  onChange={event => setSearch(event.target.value)}
                  style={{
                    marginBottom: 16,
                    padding: "8px 12px",
                    borderRadius: 6,
                    border: "1px solid #ccc",
                    width: 220
                  }}
                />
              )}
              <StatisticsofSoldiers
                soldiers={soldiers}
                currentUser={{
                  isAdmin: isAdmin || viewerRole === "admin",
                  unit: viewerUnitId || unitId,
                }}
                episodesProfessional={episodesProfessional.map(e => ({
                  ...e,
                  id: String(e.id),
                  name: e.title,
                  questions: e.questions ? JSON.stringify(e.questions) : ""
                }))}
                episodesMikrahot={episodesMikrahot.map(e => ({
                  ...e,
                  id: String(e.id),
                  name: e.title,
                  questions: e.questions ? JSON.stringify(e.questions) : ""
                }))}
              />
            </>
          ) : (
            <div style={{ color: "red", textAlign: "center", marginTop: 40 }}>
              אין לך הרשאה לצפות בנתוני החיילים
            </div>
          )
        )}

        {/* Soldier details modal/page - מחוץ ל-tab content */}
        {selectedSoldier && (
          <>
            <SoldierModal
              soldier={selectedSoldier}
              onClose={() => setSelectedSoldier(null)}
              onDocUploaded={(type: "hod" | "interview", entry: DocEntry) => {
                if (!selectedSoldier?._id) return;
                handleDocUploaded(selectedSoldier._id, type, entry);
              }}
              extraActions={
                <div style={{ width: "100%", display: "flex", justifyContent: "center" }}>
                  <button
                    className="btn primary"
                    onClick={() => setShowSoldierTests(true)}
                    aria-label="Open professional tests for soldier"
                  >
                    תוצאות מבחנים מקצועיים
                  </button>
                </div>
              }
            />

            {/* modal for soldier tests */}
            {showSoldierTests && selectedSoldier &&
              ReactDOM.createPortal(
                <div
                  style={{
                    position: "fixed",
                    inset: 0,
                    background: "rgba(0,0,0,0.6)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    zIndex: 30000,
                    padding: 20,
                    direction: "rtl",
                  }}
                >
                  <div style={{ width: "min(1100px,96%)", maxHeight: "90vh", overflow: "auto", background: "#fff", borderRadius: 10 }}>
                    <ProfessionalTestsResultsPage userId={selectedSoldier._id} displayName={selectedSoldier.displayName} onClose={() => setShowSoldierTests(false)} />
                  </div>
                </div>,
                document.body
              )
            }
          </>
        )}
      </div>

      {/* New modal style example - מחוץ ל-tab content */}
      {selectedSoldier && (
        <div
          style={{
            position: "fixed",
            top: 60, // תן מרווח מהטאבים
            left: "50%",
            transform: "translateX(-50%)",
            background: "#fff",
            zIndex: 10000,
            borderRadius: 12,
            boxShadow: "0 8px 32px rgba(0,0,0,0.18)",
            padding: 24,
            minWidth: 340,
            maxWidth: "90vw",
            maxHeight: "80vh",
            overflowY: "auto"
          }}
        >
          {/* תוכן המודל */}
          <SoldierModal
            soldier={selectedSoldier}
            onClose={() => setSelectedSoldier(null)}
            onDocUploaded={(type: "hod" | "interview", entry: DocEntry) => {
              if (!selectedSoldier?._id) return;
              handleDocUploaded(selectedSoldier._id, type, entry);
            }}
            extraActions={
              <div style={{ width: "100%", display: "flex", justifyContent: "center" }}>
                <button
                  className="btn primary"
                  onClick={() => setShowSoldierTests(true)}
                  aria-label="Open professional tests for soldier"
                >
                  תוצאות מבחנים מקצועיים
                </button>
              </div>
            }
          />
        </div>
      )}
    </>
  );
};

export default UnitProfilesPage;