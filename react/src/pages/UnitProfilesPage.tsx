import React, {
  useEffect, useState, useMemo, useCallback} from "react";
import type { DocEntry, Soldier } from "../types";
import SoldierCard from "../components/SoldierCard";
import SoldierModal from "../components/SoldierModal";
import ProfessionalTestsResultsPage from "./ProfessionalTestsResultsPage";
import ReactDOM from "react-dom";
import StatisticsofSoldiers from "./StatisticsofSoldiers";
import { episodesProfessional } from "../data/miktzohiEpisodes";
import { episodesMikrahot } from "../data/mikrahotEpisodes";
import "../styles/UnitProfilesPage.css";

interface UnitProfilesPageProps {
  unitId: string;
  isAdmin?: boolean;
}

// Synchronously computes the initial viewer from localStorage or token for fast UI rendering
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
  // State for soldiers list
  const [soldiers, setSoldiers] = useState<Soldier[]>([]);
  // State for currently selected soldier (for modal)
  const [selectedSoldier, setSelectedSoldier] =
    useState<Soldier | null>(null);
  // State for search input
  const [search, setSearch] = useState("");
  // State to handle commander image loading errors
  const [commanderImgError, setCommanderImgError] = useState(false);
  // State for commanders mapping by unit
  const [commanders, setCommanders] = useState<
    Record<string, Soldier>
  >({});
  // State for loading indicator
  const [loading, setLoading] = useState(true);
  // State for modal loading indicator
  const [modalLoading, setModalLoading] = useState(false);
  // State to show soldier tests modal
  const [showSoldierTests, setShowSoldierTests] = useState(false);
  // State for active tab ("unit" or "stats")
  const [activeTab, setActiveTab] = useState<"unit" | "stats">("unit");

  // Memoized initial viewer (from localStorage or token)
  const initialViewer = useMemo(() => getInitialViewer(), []);
  // State for viewer's role
  const [viewerRole, setViewerRole] = useState<string | undefined>(
    initialViewer.role
  );
  // State for viewer's unitId
  const [viewerUnitId, setViewerUnitId] = useState<string | undefined>(
    initialViewer.unitId
  );

  // Fallback to /api/me for up-to-date viewer info from server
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

  // Determines if the user can search (admin or commander of the unit)
  const canSearch =
    isAdmin ||
    (viewerRole === "commander" &&
      viewerUnitId &&
      String(viewerUnitId) === String(unitId));

  // Updates soldier in memory and cache, compatible with onDocUploaded (entries: DocEntry[])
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

  // Loads soldiers from server (with cache)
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
        // fallback from cache already handled
      } finally {
        if (mounted) setLoading(false);
      }
    })();

    return () => {
      mounted = false;
    };
  }, [unitId, isAdmin]);

  // Renders avatar based on dataUrl (like SoldierCard)
  const renderAvatar = useCallback((soldier: Soldier) => {
    const avatarSrc: string | null =
      (soldier as any).avatar?.dataUrl ?? null;

    if (avatarSrc) {
      return (
        <img
          src={avatarSrc}
          alt="avatar"
          className="unitProfilesCommanderAvatar"
          onError={(event) => {
            (event.currentTarget as HTMLImageElement).style.display =
              "none";
          }}
        />
      );
    }

    return (
      <div className="unitProfilesCommanderAvatarFallback">
        <span role="img" aria-label="avatar" style={{ fontSize: 32 }}>
          👤
        </span>
      </div>
    );
  }, []);

  const searchTrim = search.trim();
  const searchLower = searchTrim.toLowerCase();

  // Groups soldiers by unitId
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

  // Filters grouped soldiers (search by name/unit)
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

  // Finds matching unit names for search
  const matchingUnitNames = useMemo(
    () =>
      searchTrim
        ? Object.keys(groupedSoldiers).filter((unitName) =>
            unitName.toLowerCase().includes(searchLower)
          )
        : [],
    [groupedSoldiers, searchTrim, searchLower]
  );

  // Determines if searching by unit
  const isSearchingUnit =
    searchTrim !== "" && matchingUnitNames.length > 0;

  // Search results for soldiers by name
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

  // Opens soldier modal and fetches documents if needed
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

  // Renders a unit block with commander and soldiers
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
          <h3 className="unitProfilesUnitTitle">{unitName}</h3>

          {isAdmin && commander && (
            <div className="unitProfilesCommanderCard">
              {!commanderImgError && commanderAvatarSrc ? (
                <img
                  src={commanderAvatarSrc}
                  alt="commander avatar"
                  className="unitProfilesCommanderAvatar"
                  onError={() => setCommanderImgError(true)}
                />
              ) : (
                <div className="unitProfilesCommanderAvatarFallback">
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
                <div className="unitProfilesCommanderName">
                  {commander.displayName}
                </div>
                <div className="unitProfilesCommanderRole">
                  מפקד/ת מסגרת
                </div>
                <div className="unitProfilesCommanderEmail">
                  {commander.email}
                </div>
                <div className="unitProfilesCommanderRank">
                  {commander.rank}
                </div>
              </div>
            </div>
          )}

          <div className="unitProfilesSoldiersGrid">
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
      {/* Loading overlay for main data */}
      {loading && (
        <div className="unitProfilesLoadingOverlay">
          <div className="unitProfilesLoadingCenter">
            <div className="unitProfilesLoadingText">
              טוען נתונים...
            </div>
            <div className="unitProfilesLoadingSpinner" />
          </div>
        </div>
      )}

      {/* Loading overlay for modal */}
      {modalLoading && (
        <div className="unitProfilesModalLoadingOverlay">
          <div className="unitProfilesModalLoadingCenter">
            <div className="unitProfilesModalLoadingText">
              טוען פרופיל חייל...
            </div>
            <div className="unitProfilesModalLoadingSpinner" />
          </div>
        </div>
      )}

      <div id="unit-profiles-root">
        {/* Tab Switcher */}
        <div className="unitProfilesTabsRow">
          <div className="unitProfilesTabsWrap">
            <div
              className="unitProfilesTabsActiveBg"
              style={{
                transform:
                  activeTab === "unit"
                    ? "translateX(0%)"
                    : "translateX(100%)",
              }}
            />
            <button
              onClick={() => setActiveTab("unit")}
              className={`unitProfilesTabBtn unit${
                activeTab === "unit" ? "" : " inactive"
              }`}
              aria-selected={activeTab === "unit"}
            >
              חיילי היחידה
            </button>
            {(isAdmin ||
              viewerRole === "admin" ||
              viewerRole === "commander") && (
              <button
                onClick={() => setActiveTab("stats")}
                className={`unitProfilesTabBtn stats${
                  activeTab === "stats" ? " active" : ""
                }`}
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
                className="unitProfilesSearchInput"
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
                  className="unitProfilesSoldiersGrid"
                  style={{ marginBottom: 24 }}
                >
                  {searchResults.map((resultSoldier) => (
                    <div
                      key={resultSoldier._id}
                      className="unitProfilesSearchResultCard"
                      onClick={() =>
                        openSoldier(resultSoldier)
                      }
                    >
                      {renderAvatar(resultSoldier)}
                      <div className="unitProfilesSearchResultAvatar">
                        <strong className="unitProfilesSearchResultName">
                          {resultSoldier.displayName}
                        </strong>
                      </div>
                      <div className="unitProfilesSearchResultUnit">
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
            onStartTour={() => {
              if (typeof window !== "undefined" && typeof (window as any).onStartTourStats === "function") {
                (window as any).onStartTourStats();
              }
            }}
          />
        ) : (
          <div className="unitProfilesNoPermission">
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
                ></div>
              }
            />

            {showSoldierTests &&
              selectedSoldier &&
              ReactDOM.createPortal(
                <div className="unitProfilesModalOverlay">
                  <div className="unitProfilesModalContent">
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