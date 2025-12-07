import React, { useEffect, useState, useMemo } from "react";
import OnboardingTour from "../lib/OnboardingTour";
import {
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import { ResponsiveContainer } from "recharts";
import "../styles/StatisticsofSoldiers.css";

// --------------------------------------
// Constants – thresholds and chart colors
// --------------------------------------
const PASS_GRADE = 75;
const PIE_COLORS = ["#1b7e3c", "#b20909", "#f7b32b", "#2b7af7", "#a32bf7", "#f72b7a"];
const BAR_COLORS_PROF = ["#1b7e3c", "#b20909"];
const BAR_COLORS_MIKRAHOT = ["#2b7af7", "#f7b32b"];
const BAR_COLORS_AVG = ["#1b7e3c", "#2b7af7", "#f7b32b"];

// --------------------------------------
// Type definitions for data structures
// --------------------------------------
interface Booklet {
  id: number;
  name: string;
  watched: boolean;
  quizAnswered: boolean;
}

interface SoldierStats {
  [x: string]: any;
  id: string | number;
  name: string;
  unit: string;
  booklets: Booklet[];
  mikraotBooklets: Booklet[];
  sportsScores: number[];
  mikraotScores: number[];
  professionalScores: number[];
  mikraotTests?: { date?: string; createdAt?: string }[];
  professionalTests?: { date?: string; createdAt?: string }[];
}

interface Episode {
  id: string;
  name: string;
  title?: string;
}

interface StatisticsofSoldiersProps {
  soldiers?: any[];
  currentUser: { isAdmin: boolean; unit: string };
  episodesProfessional: Episode[];
  episodesMikrahot: Episode[];
  onStartTour?: () => void;
}

// --------------------------------------
// Helper functions (pure calculations)
// --------------------------------------
const avg = (arr: number[]) =>
  arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0;

const calcTotal = (soldier: SoldierStats) => {
  const allScores = [...soldier.mikraotScores, ...soldier.professionalScores];
  return avg(allScores);
};

// --------------------------------------
// Onboarding steps configuration for Joyride
// Each step is attached to a specific DOM element by id
// --------------------------------------
const steps = [
  {
    target: "#soldiers-stats-tab-btn",
    content: "כאן תוכל לעבור בין נתוני החיילים לחיילי היחידה.",
    placement: "bottom" as const
  },
  {
    target: "#soldiers-stats-root",
    content: "זהו דף נתוני החיילים. כאן תוכל לראות את כל המידע על היחידה.",
    placement: "bottom" as const
  },
  {
    target: "#soldiers-stats-search",
    content: "כאן אפשר לחפש חייל לפי שם או מסגרת.",
    placement: "bottom" as const
  },
  {
    target: "#soldiers-stats-graphs",
    content: "כאן תראה סקירה גרפית של מצב החיילים.",
    placement: "bottom" as const
  },
  {
    target: "#soldiers-stats-table",
    content: "כאן תראה טבלת פירוט מלאה לכל חייל.",
    placement: "top" as const
  }
];

const StatisticsofSoldiers: React.FC<StatisticsofSoldiersProps> = ({
  currentUser,
  episodesProfessional,
  episodesMikrahot,
}) => {
  // --------------------------------------
  // Component state: data, loading and UI state
  // --------------------------------------
  const [stats, setStats] = useState<SoldierStats[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [showTour, setShowTour] = useState(false);

  // --------------------------------------
  // Data loading effect
  // - Loads cached data from localStorage (per unit)
  // - Fetches fresh data from /api/stats/soldiers
  // - Updates cache on successful fetch
  // --------------------------------------
  useEffect(() => {
    let mounted = true;
    setLoading(true);

    const cacheKey = `soldierStats_${currentUser.unit}`;
    const cached = localStorage.getItem(cacheKey);
    if (cached) {
      try {
        setStats(JSON.parse(cached));
      } catch {}
    }

    (async () => {
      try {
        const token = localStorage.getItem("token");
        const res = await fetch("/api/stats/soldiers", {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        if (!res.ok) return;
        const data = await res.json();
        if (!mounted) return;
        setStats(data);
        try {
          localStorage.setItem(cacheKey, JSON.stringify(data));
        } catch {}
      } catch (err) {
        // Optional: handle error state or show a user-friendly message
      } finally {
        if (mounted) setLoading(false);
      }
    })();

    return () => {
      mounted = false;
    };
  }, [currentUser.unit]);

  // --------------------------------------
  // Onboarding – run automatically the first time
  // Uses localStorage flag to avoid showing the tour again
  // --------------------------------------
  useEffect(() => {
    const seen = localStorage.getItem("onboarding_seen_stats");
    if (!seen) {
      setShowTour(true);
      localStorage.setItem("onboarding_seen_stats", "true");
    }
  }, []);

  // --------------------------------------
  // Expose a global callback so other parts of the app
  // can trigger the tour (e.g. from a help button)
  // --------------------------------------
  useEffect(() => {
    if (typeof window !== "undefined") {
      (window as any).onStartTourStats = () => setShowTour(true);
    }
    return () => {
      if (typeof window !== "undefined") {
        (window as any).onStartTourStats = undefined;
      }
    };
  }, []);

  // --------------------------------------
  // Derived data: visible soldiers (filtered by user role)
  // - Admin sees all units
  // - Non-admin sees only their own unit
  // --------------------------------------
  const visibleSoldiers = useMemo(
    () =>
      currentUser.isAdmin
        ? stats
        : stats.filter((soldier) => soldier.unit === currentUser.unit),
    [stats, currentUser]
  );

  // --------------------------------------
  // Derived data: filter soldiers by search term
  // - Search by soldier name or unit (case-insensitive)
  // --------------------------------------
  const filteredSoldiers = useMemo(
    () =>
      visibleSoldiers.filter(
        (soldier) =>
          soldier.name.toLowerCase().includes(search.toLowerCase()) ||
          soldier.unit.toLowerCase().includes(search.toLowerCase())
      ),
    [visibleSoldiers, search]
  );

  // --------------------------------------
  // Group soldiers by unit for the table view
  // --------------------------------------
  const grouped = useMemo(
    () =>
      filteredSoldiers.reduce<Record<string, SoldierStats[]>>((acc, soldier) => {
        if (!acc[soldier.unit]) acc[soldier.unit] = [];
        acc[soldier.unit].push(soldier);
        return acc;
      }, {}),
    [filteredSoldiers]
  );

  // --------------------------------------
  // Sorted list of unit names (for section order in table)
  // --------------------------------------
  const sortedUnits = useMemo(() => Object.keys(grouped).sort(), [grouped]);

  // --------------------------------------
  // Pie chart data: sports pass/fail
  // --------------------------------------
  const sportPassed = visibleSoldiers.filter(
    (s) => s.sportsScores.length && Math.max(...s.sportsScores) >= PASS_GRADE
  ).length;
  const sportFailed = visibleSoldiers.length - sportPassed;
  const sportPieData = [
    { name: "עברו ספורט", value: sportPassed },
    { name: "לא עברו ספורט", value: sportFailed },
  ];

  // --------------------------------------
  // Pie chart data: overall threshold (total + sports)
  // --------------------------------------
  const totalPassed = visibleSoldiers.filter(
    (s) =>
      calcTotal(s) >= PASS_GRADE &&
      s.sportsScores.length &&
      Math.max(...s.sportsScores) >= PASS_GRADE
  ).length;
  const totalFailed = visibleSoldiers.length - totalPassed;
  const passPieData = [
    { name: "עברו רף", value: totalPassed },
    { name: "לא עברו רף", value: totalFailed },
  ];

  // --------------------------------------
  // Bar chart data: average scores per soldier
  // - Mikraot
  // - Professional
  // - Overall combined
  // --------------------------------------
  const barData = visibleSoldiers.map((s) => ({
    name: s.name,
    מקראות: Number(avg(s.mikraotScores).toFixed(1)),
    מקצועיים: Number(avg(s.professionalScores).toFixed(1)),
    "ציון כולל": Number(calcTotal(s).toFixed(1)),
  }));

  // --------------------------------------
  // Bar chart data: reading status per professional booklet
  // --------------------------------------
  const bookletReadBarData = episodesProfessional.map((ep, idx) => {
    const read = visibleSoldiers.filter((s) =>
      s.booklets.some((b) => String(b.id) === String(ep.id) && b.watched)
    ).length;
    const unread = visibleSoldiers.length - read;
    return {
      name: `פרק ${idx + 1}`,
      קראו: read,
      "לא קראו": unread,
    };
  });

  // --------------------------------------
  // Bar chart data: viewing status per Mikrahot booklet
  // --------------------------------------
  const mikrahotReadBarData = episodesMikrahot.map((ep, idx) => {
    const read = visibleSoldiers.filter((s) =>
      s.mikraotBooklets.some((b) => String(b.id) === String(ep.id) && b.watched)
    ).length;
    const unread = visibleSoldiers.length - read;
    return {
      name: `פרק ${idx + 1}`,
      צפו: read,
      "לא צפו": unread,
    };
  });

  // --------------------------------------
  // Render: loading overlay while data is fetched
  // --------------------------------------
  if (loading)
    return (
      <div className="soldiersStatsLoadingOverlay">
        <div className="soldiersStatsLoadingCenter">
          <div className="soldiersStatsLoadingText">טוען נתונים...</div>
          <div className="soldiersStatsLoadingSpinner" />
        </div>
      </div>
    );

  return (
    // Root container for the soldiers stats page – used as a Joyride step target
    <div id="soldiers-stats-root">
      <OnboardingTour run={showTour} onFinish={() => setShowTour(false)} steps={steps} />
      {/* Search row: input for filtering soldiers by name or unit */}
      <div className="soldiersStatsSearchRow" id="soldiers-stats-search">
        <input
          type="text"
          placeholder="חפש לפי שם או מסגרת"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="soldiersStatsSearchInput"
        />
      </div>

      {/* Graphical overview section – only shown when there is no active search */}
      {!search && (
        <div
          className="soldiersStatsGraphSection"
          id="soldiers-stats-graphs"
        >
          <h2 className="soldiersStatsGraphTitle">סקירה גרפית</h2>

          {/* 1. Bar chart: reading status by professional booklet */}
          <div className="soldiersStatsBarSection">
            <h4 className="soldiersStatsBarTitle">
              סטטוס קריאה לפי חוברת מקצועית
            </h4>
            <div
              className="soldiersStatsBarChartWrap"
              style={{
                minWidth: Math.max(episodesProfessional.length * 80, 600),
              }}
            >
              <ResponsiveContainer width="100%" height={320}>
                <BarChart
                  data={bookletReadBarData}
                  margin={{
                    top: 20,
                    right: -40,
                    left: 10,
                    bottom: 40,
                  }}
                  barCategoryGap={10}
                >
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis
                    dataKey="name"
                    interval={0}
                    angle={-30}
                    textAnchor="end"
                    style={{ fontSize: 13 }}
                  />
                  <YAxis
                    yAxisId="left"
                    orientation="left"
                    allowDecimals={false}
                  />
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    allowDecimals={false}
                  />
                  <Tooltip />
                  <Legend />
                  {/* Bar series for professional booklet reading status */}
                  <Bar dataKey="קראו" yAxisId="left" fill={BAR_COLORS_PROF[0]} />
                  <Bar dataKey="לא קראו" yAxisId="right" fill={BAR_COLORS_PROF[1]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* 2. Bar chart: viewing status by Mikrahot booklet */}
          <div className="soldiersStatsBarSection">
            <h4 className="soldiersStatsBarTitle">
              סטטוס צפייה לפי חוברת מקראות ישראל
            </h4>
            <div
              className="soldiersStatsBarChartWrap"
              style={{
                minWidth: Math.max(episodesMikrahot.length * 80, 600),
              }}
            >
              <ResponsiveContainer width="100%" height={320}>
                <BarChart
                  data={mikrahotReadBarData}
                  margin={{
                    top: 20,
                    right: -40,
                    left: 10,
                    bottom: 40,
                  }}
                  barCategoryGap={10}
                >
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis
                    dataKey="name"
                    interval={0}
                    angle={-30}
                    textAnchor="end"
                    style={{ fontSize: 13 }}
                  />
                  <YAxis
                    yAxisId="left"
                    orientation="left"
                    allowDecimals={false}
                  />
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    allowDecimals={false}
                  />
                  <Tooltip />
                  <Legend />
                  {/* Bar series for Mikrahot booklet viewing status */}
                  <Bar dataKey="צפו" yAxisId="left" fill={BAR_COLORS_MIKRAHOT[0]} />
                  <Bar dataKey="לא צפו" yAxisId="right" fill={BAR_COLORS_MIKRAHOT[1]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* 3. Pie charts: sports completion and overall threshold */}
          <div className="soldiersStatsPieSection">
            <div>
              <h4 className="soldiersStatsPieTitle">מעבר מבחני ספורט</h4>
              <ResponsiveContainer width={220} height={220}>
                <PieChart>
                  <Pie
                    data={sportPieData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={70}
                    label
                  >
                    {sportPieData.map((_, idx) => (
                      <Cell
                        key={`cell-${idx}`}
                        fill={PIE_COLORS[idx % PIE_COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div>
              <h4 className="soldiersStatsPieTitle">מעבר רף כולל</h4>
              <ResponsiveContainer width={220} height={220}>
                <PieChart>
                  <Pie
                    data={passPieData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={70}
                    label
                  >
                    {passPieData.map((_, idx) => (
                      <Cell
                        key={`cell-pass-${idx}`}
                        fill={PIE_COLORS[idx % PIE_COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* 4. Bar chart: average scores for Mikraot, Professional and total */}
          <div
            className="soldiersStatsBarSection"
            style={{ maxWidth: 900, marginTop: 40 }}
          >
            <h4 className="soldiersStatsBarTitle">
              ממוצע מקראות, מקצועיים וציון כולל
            </h4>
            <ResponsiveContainer width="100%" height={320}>
              <BarChart
                data={barData}
                margin={{
                  top: 20,
                  right: -40,
                  left: 10,
                  bottom: 40,
                }}
              >
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis yAxisId="left" orientation="left" />
                <YAxis yAxisId="right" orientation="right" />
                <Tooltip />
                <Legend />
                {/* Bar series for averages */}
                <Bar dataKey="מקראות" yAxisId="left" fill={BAR_COLORS_AVG[0]} />
                <Bar dataKey="מקצועיים" yAxisId="right" fill={BAR_COLORS_AVG[1]} />
                <Bar dataKey="ציון כולל" yAxisId="left" fill={BAR_COLORS_AVG[2]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Soldiers data table – detailed per-unit breakdown */}
      <h2 className="soldiersStatsTableTitle">נתוני החיילים</h2>

      <div id="soldiers-stats-table">
        {sortedUnits.map((unit) => (
          <div key={unit} className="soldiersStatsUnitSection">
            <h3 className="soldiersStatsUnitTitle">{unit}</h3>
            <div className="soldiersStatsTableWrap">
              <table className="soldiersStatsTable">
                <thead>
                  <tr className="soldiersStatsTableHeadRow">
                    {[
                      "שם",
                      "חוברות מקצועית",
                      "חוברות מקראות ישראל",
                      "מבחני ספורט",
                      "מבחני מקראות",
                      "מבחנים מקצועיים",
                      "ציון כולל",
                      "עבר רף?",
                    ].map((h) => (
                      <th
                        key={h}
                        className={`soldiersStatsTableHeadCell${
                          h === "שם" ? " name" : ""
                        }`}
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {grouped[unit].map((soldier, index) => {
                    const total = calcTotal(soldier);
                    return (
                      <tr
                        key={soldier.id}
                        className={`soldiersStatsTableRow ${
                          index % 2 ? "even" : "odd"
                        }`}
                      >
                        <td className="soldiersStatsTableCell name">
                          {soldier.name}
                        </td>
                        {/* Professional booklets status per soldier */}
                        <td className="soldiersStatsTableCell">
                          {episodesProfessional.length === 0 && (
                            <div className="soldiersStatsBookletError">
                              לא הוגדרו חוברות מקצועיות
                            </div>
                          )}
                          {episodesProfessional.map((ep) => {
                            const booklet = soldier.booklets.find(
                              (bookletItem) =>
                                String(bookletItem.id) === String(ep.id)
                            );
                            return (
                              <div
                                key={ep.id}
                                className="soldiersStatsBookletStatus"
                              >
                                <div className="soldiersStatsBookletTitle">
                                  {ep.title || ep.name}
                                </div>
                                <div>
                                  קרא:{" "}
                                  {booklet?.watched ? "✔️" : "❌"}
                                </div>
                                <div>
                                  שאלון:{" "}
                                  {booklet?.quizAnswered ? "✔️" : "❌"}
                                </div>
                              </div>
                            );
                          })}
                        </td>
                        {/* Mikrahot booklets status per soldier */}
                        <td className="soldiersStatsTableCell">
                          {episodesMikrahot.map((ep) => {
                            const booklet = soldier.mikraotBooklets.find(
                              (bookletItem) =>
                                String(bookletItem.id) === String(ep.id)
                            );
                            return (
                              <div
                                key={ep.id}
                                className="soldiersStatsBookletStatus"
                              >
                                <div className="soldiersStatsBookletTitle">
                                  {ep.name}
                                </div>
                                <div>
                                  צפייה:{" "}
                                  {booklet?.watched ? "✔️" : "❌"}
                                </div>
                                <div>
                                  שאלון:{" "}
                                  {booklet?.quizAnswered ? "✔️" : "❌"}
                                </div>
                              </div>
                            );
                          })}
                        </td>
                        {/* Sports tests summary (pass/fail) */}
                        <td
                          className={`soldiersStatsTableCell ${
                            soldier.sportsScores.length
                              ? Math.max(...soldier.sportsScores) >= PASS_GRADE
                                ? "soldiersStatsSportPassed"
                                : "soldiersStatsSportFailed"
                              : ""
                          }`}
                        >
                          {soldier.sportsScores.length ? (
                            Math.max(...soldier.sportsScores) >= PASS_GRADE ? (
                              <span>עבר</span>
                            ) : (
                              <span>לא עבר</span>
                            )
                          ) : (
                            "-"
                          )}
                        </td>
                        {/* Mikrahot test statistics per soldier */}
                        <td className="soldiersStatsTableCell">
                          הציון הכי טוב:{" "}
                          {soldier.mikraotScores.length
                            ? Math.max(...soldier.mikraotScores)
                            : "-"}
                          <br />
                          ממוצע כולל:{" "}
                          {soldier.mikraotScores.length
                            ? avg(soldier.mikraotScores).toFixed(1)
                            : "-"}
                          <br />
                          מספר מבחנים:{" "}
                          {soldier.mikraotScores.length}
                          <br />
                          {soldier.mikraotTests &&
                          soldier.mikraotTests.length ? (
                            <>
                              תאריך אחרון:{" "}
                              {new Date(
                                Math.max(
                                  ...soldier.mikraotTests.map(
                                    (testItem: any) =>
                                      new Date(
                                        testItem.createdAt ||
                                          testItem.date
                                      ).getTime()
                                  )
                                )
                              ).toLocaleDateString("he-IL")}
                            </>
                          ) : null}
                        </td>
                        {/* Professional test statistics per soldier */}
                        <td className="soldiersStatsTableCell">
                          הציון הכי טוב:{" "}
                          {soldier.professionalScores.length
                            ? Math.max(...soldier.professionalScores)
                            : "-"}
                          <br />
                          ממוצע כולל:{" "}
                          {soldier.professionalScores.length
                            ? avg(
                                soldier.professionalScores
                              ).toFixed(1)
                            : "-"}
                          <br />
                          מספר מבחנים:{" "}
                          {soldier.professionalScores.length}
                          <br />
                          {soldier.professionalTests &&
                          soldier.professionalTests.length ? (
                            <>
                              תאריך אחרון:{" "}
                              {new Date(
                                Math.max(
                                  ...soldier.professionalTests.map(
                                    (testItem: any) =>
                                      new Date(
                                        testItem.createdAt ||
                                          testItem.date
                                      ).getTime()
                                  )
                                )
                              ).toLocaleDateString("he-IL")}
                            </>
                          ) : null}
                        </td>
                        {/* Overall total score cell */}
                        <td className="soldiersStatsTableCell soldiersStatsTotalCell">
                          {total ? total.toFixed(1) : "-"}
                        </td>
                        {/* Overall threshold status (total + sports) */}
                        <td
                          className={`soldiersStatsTableCell ${
                            total >= PASS_GRADE &&
                            soldier.sportsScores.length &&
                            Math.max(
                              ...soldier.sportsScores
                            ) >= PASS_GRADE
                              ? "soldiersStatsTotalPassed"
                              : "soldiersStatsTotalFailed"
                          }`}
                        >
                          {total >= PASS_GRADE &&
                          soldier.sportsScores.length &&
                          Math.max(
                            ...soldier.sportsScores
                          ) >= PASS_GRADE
                            ? "עבר"
                            : "לא עבר"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default StatisticsofSoldiers;