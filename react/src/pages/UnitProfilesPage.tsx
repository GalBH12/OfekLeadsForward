import React, {
  useEffect,
  useState,
  useMemo,
  useCallback,
} from "react";
import type { DocEntry, Soldier } from "../types";
import SoldierCard from "../components/SoldierCard";
import SoldierModal from "../components/SoldierModal";
import ProfessionalTestsResultsPage from "./ProfessionalTestsResultsPage";
import ReactDOM from "react-dom";
import StatisticsofSoldiers from "./StatisticsofSoldiers";
import { episodesProfessional } from "../data/miktzohiEpisodes";
import { episodesMikrahot } from "../data/mikrahotEpisodes";

interface UnitProfilesPageProps {
  unitId: string;
  isAdmin?: boolean;
}

// מחושב סינכרונית מה־localStorage / token בשביל טען UI מהיר
const getInitialViewer = () => {
  try {
    const raw = localStorage.getItem("user");
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        role:
          (parsed.role || parsed.Role || "")
            .toString()
            .toLowerCase() || undefined,
        unitId:
          (parsed.unitId || parsed.unit || "")
            .toString()
            .trim() || undefined,
      };
    }
  } catch {}
  try {
    const token = localStorage.getItem("token");
    if (token) {
      const payload = token.split(".")[1] || "";
      const json = JSON.parse(
        decodeURIComponent(
          atob(payload.replace(/-/g, "+").replace(/_/g, "/"))
            .split("")
            .map(
              (char) =>
                "%" +
                ("00" + char.charCodeAt(0).toString(16)).slice(-2)
            )
            .join("")
        )
      );
      return {
        role:
          (json.role || json.Role || "")
            .toString()
            .toLowerCase() || undefined,
        unitId:
          (json.unitId || json.unit || json.unit_id || "")
            .toString()
            .trim() || undefined,
      };
    }
  } catch {}
  return { role: undefined, unitId: undefined };
};

const UnitProfilesPage: React.FC<UnitProfilesPageProps> = ({
  unitId,
  isAdmin = false,
}) => {
  const [soldiers, setSoldiers] = useState<Soldier[]>([]);
  const [selectedSoldier, setSelectedSoldier] =
    useState<Soldier | null>(null);
  const [search, setSearch] = useState("");
  const [commanderImgError, setCommanderImgError] = useState(false);
  const [commanders, setCommanders] = useState<
    Record<string, Soldier>
  >({});
  const [loading, setLoading] = useState(true);
  const [modalLoading, setModalLoading] = useState(false);
  const [showSoldierTests, setShowSoldierTests] = useState(false);
  const [activeTab, setActiveTab] = useState<"unit" | "stats">("unit");

  const initialViewer = useMemo(() => getInitialViewer(), []);
  const [viewerRole, setViewerRole] = useState<string | undefined>(
    initialViewer.role
  );
  const [viewerUnitId, setViewerUnitId] = useState<string | undefined>(
    initialViewer.unitId
  );

  // fallback ל־/api/me בשביל רענון עדכני מהשרת
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const token = localStorage.getItem("token");
        if (!token) return;
        const res = await fetch("/api/me", {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) return;
        const me = await res.json();
        if (!mounted) return;
        setViewerRole(
          (me.role || me.Role || "")
            .toString()
            .toLowerCase() || undefined
        );
        setViewerUnitId(
          (me.unitId || me.unit || "")
            .toString()
            .trim() || undefined
        );
      } catch (error) {}
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const canSearch =
    isAdmin ||
    (viewerRole === "commander" &&
      viewerUnitId &&
      String(viewerUnitId) === String(unitId));

  // ✅ עדכון soldier בזיכרון + cache, תואם ל־onDocUploaded החדש (entries: DocEntry[])
  const handleDocUploaded = useCallback(
    (
      soldierId: string,
      type: "hod" | "interview",
      entries: DocEntry[]
    ) => {
      setSoldiers((previousSoldiers) => {
        const next = previousSoldiers.map((s) =>
          s._id === soldierId
            ? {
                ...s,
                documents: {
                  ...(s.documents || {}),
                  [type]: entries,
                },
              }
            : s
        );
        try {
          localStorage.setItem(
            `soldiers_${unitId}`,
            JSON.stringify(next)
          );
        } catch {}
        return next;
      });

      setSelectedSoldier((previousSelected) => {
        if (!previousSelected || previousSelected._id !== soldierId)
          return previousSelected;
        return {
          ...previousSelected,
          documents: {
            ...(previousSelected.documents || {}),
            [type]: entries,
          },
        };
      });
    },
    [unitId]
  );

  // טעינת חיילים מהשרת (עם cache)
  useEffect(() => {
    let mounted = true;
    setLoading(true);

    const cached = localStorage.getItem(`soldiers_${unitId}`);
    if (cached) {
      try {
        setSoldiers(JSON.parse(cached));
      } catch {}
    }

    (async () => {
      const token = localStorage.getItem("token");
      const url = isAdmin
        ? `/api/all-users`
        : `/api/unit/${unitId}/soldiers`;
      try {
        const res = await fetch(url, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const fetchedData = await res.json();
        if (!mounted) return;
        setSoldiers(fetchedData);
        try {
          localStorage.setItem(
            `soldiers_${unitId}`,
            JSON.stringify(fetchedData)
          );
        } catch {}

        if (isAdmin) {
          const commanderMap: Record<string, Soldier> = {};
          (fetchedData || []).forEach((user: Soldier) => {
            if (user.role === "commander" && user.unitId) {
              commanderMap[user.unitId] = user;
            }
          });
          if (mounted) setCommanders(commanderMap);
        }
      } catch (fetchError) {
        // fallback כבר מה־cache
      } finally {
        if (mounted) setLoading(false);
      }
    })();

    return () => {
      mounted = false;
    };
  }, [unitId, isAdmin]);

  // ✅ Avatar לפי dataUrl (כמו SoldierCard)
  const renderAvatar = useCallback((soldier: Soldier) => {
    const avatarSrc: string | null =
      (soldier as any).avatar?.dataUrl ?? null;

    if (avatarSrc) {
      return (
        <img
          src={avatarSrc}
          alt="avatar"
          style={{
            width: 48,
            height: 48,
            borderRadius: "50%",
            objectFit: "cover",
          }}
          onError={(event) => {
            (event.currentTarget as HTMLImageElement).style.display =
              "none";
          }}
        />
      );
    }

    return (
      <div
        style={{
          width: 48,
          height: 48,
          borderRadius: "50%",
          background: "#ccc",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <span
          role="img"
          aria-label="avatar"
          style={{ fontSize: 32 }}
        >
          👤
        </span>
      </div>
    );
  }, []);

  const searchTrim = search.trim();
  const searchLower = searchTrim.toLowerCase();

  // Group soldiers by unitId
  const groupedSoldiers = useMemo(() => {
    const grouped: Record<string, Soldier[]> = {};
    soldiers.forEach((soldierItem) => {
      if (soldierItem.role === "admin") return;
      const key = soldierItem.unitId ?? "לא ידוע";
      if (!grouped[key]) grouped[key] = [];
      grouped[key].push(soldierItem);
    });
    return grouped;
  }, [soldiers]);

  // Filtered grouped soldiers (search by name / unit)
  const filteredGroupedSoldiers = useMemo(() => {
    if (!searchTrim) return groupedSoldiers;
    const result: Record<string, Soldier[]> = {};
    Object.entries(groupedSoldiers).forEach(
      ([unitName, soldiersInUnit]) => {
        const filtered = soldiersInUnit.filter(
          (soldierInUnit) =>
            (soldierInUnit.displayName || "")
              .toLowerCase()
              .includes(searchLower) ||
            (soldierInUnit.unitId || "")
              .toLowerCase()
              .includes(searchLower)
        );
        if (filtered.length > 0) {
          result[unitName] = filtered;
        }
      }
    );
    return result;
  }, [groupedSoldiers, searchTrim, searchLower]);

  const matchingUnitNames = useMemo(
    () =>
      searchTrim
        ? Object.keys(groupedSoldiers).filter((unitName) =>
            unitName.toLowerCase().includes(searchLower)
          )
        : [],
    [groupedSoldiers, searchTrim, searchLower]
  );

  const isSearchingUnit =
    searchTrim !== "" && matchingUnitNames.length > 0;

  const searchResults: Soldier[] = useMemo(
    () =>
      searchTrim
        ? soldiers.filter(
            (soldierItem) =>
              soldierItem.role !== "admin" &&
              soldierItem.role !== "commander" &&
              (soldierItem.displayName || "")
                .toLowerCase()
                .includes(searchLower)
          )
        : [],
    [soldiers, searchTrim, searchLower]
  );

  const openSoldier = useCallback(
    async (soldierToOpen: Soldier) => {
      if (modalLoading) return;

      if (!soldierToOpen._id) {
        setSelectedSoldier(soldierToOpen);
        return;
      }

      setModalLoading(true);
      try {
        const token = localStorage.getItem("token");
        const res = await fetch(
          `/api/soldier/${soldierToOpen._id}/documents`,
          {
            headers: token
              ? { Authorization: `Bearer ${token}` }
              : {},
          }
        );

        if (res.ok) {
          const docs = await res.json();
          setSelectedSoldier({
            ...soldierToOpen,
            documents: {
              hod: Array.isArray(docs?.hod) ? docs.hod : [],
              interview: Array.isArray(docs?.interview)
                ? docs.interview
                : [],
            },
          });
        } else {
          console.warn(
            "[openSoldier] Failed to fetch docs, status:",
            res.status
          );
          setSelectedSoldier({
            ...soldierToOpen,
            documents: { hod: [], interview: [] },
          });
        }
      } catch (requestError) {
        console.error(
          "[openSoldier] Error fetching docs:",
          requestError
        );
        setSelectedSoldier({
          ...soldierToOpen,
          documents: { hod: [], interview: [] },
        });
      } finally {
        setModalLoading(false);
      }
    },
    [modalLoading]
  );

  const renderUnitBlock = useCallback(
    (unitName: string, soldiersInUnit: Soldier[]) => {
      const soldiersWithoutCommander = soldiersInUnit.filter(
        (soldierInUnit) => soldierInUnit.role !== "commander"
      );
      const commander = commanders[unitName];
      const commanderAvatarSrc: string | null =
        commander && (commander as any).avatar?.dataUrl
          ? (commander as any).avatar.dataUrl
          : null;

      return (
        <div key={unitName} style={{ marginBottom: 32 }}>
          <h3
            style={{
              margin: "16px 0 8px 0",
              color: "#3498db",
            }}
          >
            {unitName}
          </h3>

          {isAdmin && commander && (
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
                maxWidth: 340,
              }}
            >
              {!commanderImgError && commanderAvatarSrc ? (
                <img
                  src={commanderAvatarSrc}
                  alt="commander avatar"
                  style={{
                    width: 64,
                    height: 64,
                    borderRadius: "50%",
                    objectFit: "cover",
                    marginLeft: 8,
                  }}
                  onError={() => setCommanderImgError(true)}
                />
              ) : (
                <div
                  style={{
                    width: 64,
                    height: 64,
                    borderRadius: "50%",
                    background: "#ccc",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    marginLeft: 8,
                  }}
                >
                  <span
                    role="img"
                    aria-label="avatar"
                    style={{ fontSize: 40 }}
                  >
                    👤
                  </span>
                </div>
              )}
              <div>
                <div
                  style={{ fontWeight: "bold", fontSize: 18 }}
                >
                  {commander.displayName}
                </div>
                <div
                  style={{
                    color: "#3498db",
                    fontWeight: "bold",
                  }}
                >
                  מפקד/ת מסגרת
                </div>
                <div
                  style={{ fontSize: 13, color: "#888" }}
                >
                  {commander.email}
                </div>
                <div
                  style={{ fontSize: 13, color: "#888" }}
                >
                  {commander.rank}
                </div>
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
            {soldiersWithoutCommander.map((soldierCard) => (
              <SoldierCard
                key={soldierCard._id}
                soldier={soldierCard}
                onClick={(clickedSoldier) =>
                  openSoldier(clickedSoldier)
                }
              />
            ))}
          </div>
        </div>
      );
    },
    [isAdmin, commanders, commanderImgError, openSoldier]
  );

  return (
    <>
      {loading && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(255,255,255,0.9)",
            zIndex: 9999,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            direction: "rtl",
          }}
        >
          <div style={{ textAlign: "center" }}>
            <div style={{ fontSize: 20, marginBottom: 12 }}>
              טוען נתונים...
            </div>
            <div
              style={{
                width: 48,
                height: 48,
                borderRadius: 24,
                border: "4px solid #eee",
                borderTopColor: "#3498db",
                animation: "spin 1s linear infinite",
                margin: "0 auto",
              }}
            />
            <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
          </div>
        </div>
      )}

      {modalLoading && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(255,255,255,0.85)",
            zIndex: 10000,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            direction: "rtl",
          }}
        >
          <div style={{ textAlign: "center" }}>
            <div style={{ fontSize: 18, marginBottom: 10 }}>
              טוען פרופיל חייל...
            </div>
            <div
              style={{
                width: 40,
                height: 40,
                borderRadius: 20,
                border: "4px solid #eee",
                borderTopColor: "#3498db",
                animation: "spin 1s linear infinite",
                margin: "0 auto",
              }}
            />
            <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
          </div>
        </div>
      )}

      <div>
        {/* Tab Switcher */}
        <div
          style={{
            direction: "rtl",
            margin: "24px 0 28px 0",
            display: "flex",
            justifyContent: "center",
          }}
        >
          <div
            style={{
              direction: "ltr",
              position: "relative",
              display: "inline-flex",
              border: "2px solid #3498db",
              borderRadius: 48,
              background:
                "linear-gradient(145deg,#f2f9ff,#e9f4fd)",
              overflow: "hidden",
              boxShadow: "0 4px 10px rgba(0,0,0,0.08)",
              userSelect: "none",
            }}
          >
            <div
              style={{
                position: "absolute",
                top: 0,
                bottom: 0,
                left: 0,
                width: "50%",
                background:
                  "linear-gradient(135deg,#3498db,#2679b1)",
                borderRadius: 44,
                transform:
                  activeTab === "unit"
                    ? "translateX(0%)"
                    : "translateX(100%)",
                transition:
                  "transform .45s cubic-bezier(.65,.05,.36,1)",
                boxShadow:
                  "inset 0 0 10px rgba(255,255,255,0.25)",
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
                color:
                  activeTab === "unit" ? "#fff" : "#1f4e68",
                letterSpacing: ".5px",
                transition: "color .35s",
                minWidth: 140,
              }}
              aria-selected={activeTab === "unit"}
            >
              חיילי היחידה
            </button>
            {(isAdmin ||
              viewerRole === "admin" ||
              viewerRole === "commander") && (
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
                  color:
                    activeTab === "stats" ? "#fff" : "#1f4e68",
                  letterSpacing: ".5px",
                  transition: "color .35s",
                  minWidth: 140,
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
          <>
            <h2 style={{ marginTop: 35 }}>חיילי היחידה</h2>
            {canSearch && (
              <input
                type="text"
                placeholder="חפש לפי שם או מסגרת"
                value={search}
                onChange={(event) =>
                  setSearch(event.target.value)
                }
                style={{
                  marginBottom: 16,
                  padding: "8px 12px",
                  borderRadius: 6,
                  border: "1px solid #ccc",
                  width: 220,
                }}
              />
            )}

            {searchTrim ? (
              isSearchingUnit ? (
                matchingUnitNames.map((unitName) =>
                  renderUnitBlock(
                    unitName,
                    groupedSoldiers[unitName] || []
                  )
                )
              ) : searchResults.length === 0 ? (
                <div>לא נמצאו חיילים בשם זה.</div>
              ) : (
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(2, 1fr)",
                    gap: 16,
                    marginBottom: 24,
                  }}
                >
                  {searchResults.map((resultSoldier) => (
                    <div
                      key={resultSoldier._id}
                      style={{
                        border: "1px solid #eee",
                        padding: 8,
                        borderRadius: 8,
                        cursor: "pointer",
                        textAlign: "center",
                      }}
                      onClick={() =>
                        openSoldier(resultSoldier)
                      }
                    >
                      {renderAvatar(resultSoldier)}
                      <div style={{ marginTop: 8 }}>
                        <strong>
                          {resultSoldier.displayName}
                        </strong>
                      </div>
                      <div
                        style={{
                          fontSize: 12,
                          color: "#888",
                        }}
                      >
                        {resultSoldier.unitId}
                      </div>
                    </div>
                  ))}
                </div>
              )
            ) : (
              Object.entries(filteredGroupedSoldiers).map(
                ([unitName, soldiersInUnit]) =>
                  renderUnitBlock(unitName, soldiersInUnit)
              )
            )}
          </>
        ) : isAdmin ||
          viewerRole === "admin" ||
          viewerRole === "commander" ? (
          <StatisticsofSoldiers
            soldiers={soldiers}
            currentUser={{
              isAdmin: isAdmin || viewerRole === "admin",
              unit: viewerUnitId || unitId,
            }}
            episodesProfessional={episodesProfessional.map(
              (e) => ({
                ...e,
                id: String(e.id),
                name: e.title,
                questions: e.questions
                  ? JSON.stringify(e.questions)
                  : "",
              })
            )}
            episodesMikrahot={episodesMikrahot.map((e) => ({
              ...e,
              id: String(e.id),
              name: e.title,
              questions: e.questions
                ? JSON.stringify(e.questions)
                : "",
            }))}
          />
        ) : (
          <div
            style={{
              color: "red",
              textAlign: "center",
              marginTop: 40,
            }}
          >
            אין לך הרשאה לצפות בנתוני החיילים
          </div>
        )}

        {/* Soldier details modal/page */}
        {selectedSoldier && (
          <>
            <SoldierModal
              soldier={selectedSoldier}
              onClose={() => setSelectedSoldier(null)}
              onDocUploaded={(
                type: "hod" | "interview",
                entries: DocEntry[]
              ) => {
                if (!selectedSoldier?._id) return;
                handleDocUploaded(
                  selectedSoldier._id,
                  type,
                  entries
                );
              }}
              extraActions={
                <div
                  style={{
                    width: "100%",
                    display: "flex",
                    justifyContent: "center",
                  }}
                >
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

            {showSoldierTests &&
              selectedSoldier &&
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
                  <div
                    style={{
                      width: "min(1100px,96%)",
                      maxHeight: "90vh",
                      overflow: "auto",
                      background: "#fff",
                      borderRadius: 10,
                    }}
                  >
                    <ProfessionalTestsResultsPage
                      userId={selectedSoldier._id}
                      displayName={
                        selectedSoldier.displayName
                      }
                      onClose={() =>
                        setShowSoldierTests(false)
                      }
                    />
                  </div>
                </div>,
                document.body
              )}
          </>
        )}
      </div>
    </>
  );
};

export default UnitProfilesPage;