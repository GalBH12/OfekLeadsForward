import React, { useEffect, useState, useMemo } from "react";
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
  booklets: Booklet[];             // חוברות מקצועית
  mikraotBooklets: Booklet[];      // חוברות מקראות ישראל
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
  soldiers?: any[]; // נשאר בשביל תאימות, לא בשימוש בפועל
  currentUser: { isAdmin: boolean; unit: string };
  episodesProfessional: Episode[];
  episodesMikrahot: Episode[];
}

const PASS_GRADE = 75;

const PIE_COLORS = ["#1b7e3c", "#b20909", "#f7b32b", "#2b7af7", "#a32bf7", "#f72b7a"];
const BAR_COLORS_PROF = ["#1b7e3c", "#b20909"];
const BAR_COLORS_MIKRAHOT = ["#2b7af7", "#f7b32b"];
const BAR_COLORS_AVG = ["#1b7e3c", "#2b7af7", "#f7b32b"];

// const COLORS = ["#1b7e3c", "#b20909"]; // ירוק, אדום

const avg = (arr: number[]) =>
  arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0;

const calcTotal = (soldier: SoldierStats) => {
  const allScores = [...soldier.mikraotScores, ...soldier.professionalScores];
  return avg(allScores);
};

const StatisticsofSoldiers: React.FC<StatisticsofSoldiersProps> = ({
  currentUser,
  episodesProfessional,
  episodesMikrahot,
}) => {
  const [stats, setStats] = useState<SoldierStats[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  useEffect(() => {
    let mounted = true;
    setLoading(true);

    // 1. טעינה מה-localStorage לפי יחידה
    const cacheKey = `soldierStats_${currentUser.unit}`;
    const cached = localStorage.getItem(cacheKey);
    if (cached) {
      try { setStats(JSON.parse(cached)); } catch {}
    }

    // 2. טעינה מהשרת ועדכון ברקע
    (async () => {
      try {
        const token = localStorage.getItem("token");
        const res = await fetch("/api/stats/soldiers", {
          headers: token ? { Authorization: `Bearer ${token}` } : {}
        });
        if (!res.ok) return;
        const data = await res.json();
        if (!mounted) return;
        setStats(data);
        try { localStorage.setItem(cacheKey, JSON.stringify(data)); } catch {}
      } catch (err) {
        // אפשר להציג הודעת שגיאה אם צריך
      } finally {
        if (mounted) setLoading(false);
      }
    })();

    return () => { mounted = false; };
  }, [currentUser.unit]);

  // מי רואה איזה חיילים – אדמין / מפקד
  const visibleSoldiers = useMemo(
    () =>
      currentUser.isAdmin
        ? stats
        : stats.filter((s) => s.unit === currentUser.unit),
    [stats, currentUser]
  );

  // חיפוש לפי שם / מסגרת
  const filteredSoldiers = useMemo(
    () =>
      visibleSoldiers.filter(
        (s) =>
          s.name.toLowerCase().includes(search.toLowerCase()) ||
          s.unit.toLowerCase().includes(search.toLowerCase())
      ),
    [visibleSoldiers, search]
  );

  // קיבוץ לפי מסגרת
  const grouped = useMemo(
    () =>
      filteredSoldiers.reduce<Record<string, SoldierStats[]>>((acc, s) => {
        if (!acc[s.unit]) acc[s.unit] = [];
        acc[s.unit].push(s);
        return acc;
      }, {}),
    [filteredSoldiers]
  );

  // סדר מסגרות
  const sortedUnits = useMemo(() => Object.keys(grouped).sort(), [grouped]);

  // Pie: ספורט
  const sportPassed = stats.filter(
    (s) => s.sportsScores.length && Math.max(...s.sportsScores) >= PASS_GRADE
  ).length;
  const sportFailed = stats.length - sportPassed;
  const sportPieData = [
    { name: "עברו ספורט", value: sportPassed },
    { name: "לא עברו ספורט", value: sportFailed },
  ];

  // Pie: רף כולל
  const totalPassed = stats.filter(
    (s) =>
      calcTotal(s) >= PASS_GRADE &&
      s.sportsScores.length &&
      Math.max(...s.sportsScores) >= PASS_GRADE
  ).length;
  const totalFailed = stats.length - totalPassed;
  const passPieData = [
    { name: "עברו רף", value: totalPassed },
    { name: "לא עברו רף", value: totalFailed },
  ];

  // Bar: ממוצעים
  const barData = stats.map((s) => ({
    name: s.name,
    מקראות: Number(avg(s.mikraotScores).toFixed(1)),
    מקצועיים: Number(avg(s.professionalScores).toFixed(1)),
    "ציון כולל": Number(calcTotal(s).toFixed(1)),
  }));

  // בר מקצועית
  const bookletReadBarData = episodesProfessional.map((ep, idx) => {
    const read = stats.filter((s) =>
      s.booklets.some(
        (b) => String(b.id) === String(ep.id) && b.watched
      )
    ).length;
    const unread = stats.length - read;
    return {
      name: `פרק ${idx + 1}`,
      קראו: read,
      "לא קראו": unread,
    };
  });

  // בר מקראות ישראל
  const mikrahotReadBarData = episodesMikrahot.map((ep, idx) => {
    const read = stats.filter((s) =>
      s.mikraotBooklets.some(
        (b) => String(b.id) === String(ep.id) && b.watched
      )
    ).length;
    const unread = stats.length - read;
    return {
      name: `פרק ${idx + 1}`,
      צפו: read,
      "לא צפו": unread,
    };
  });

  if (loading) return (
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
        <div style={{
          width: 48,
          height: 48,
          borderRadius: 24,
          border: "4px solid #eee",
          borderTopColor: "#3498db",
          animation: "spin 1s linear infinite",
          margin: "0 auto"
        }} />
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    </div>
  );

  return (
    <div>
      {/* חיפוש חיילים */}
      <div style={{ textAlign: "center", margin: "16px 0" }}>
        <input
          type="text"
          placeholder="חפש לפי שם או מסגרת"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{
            padding: "8px 12px",
            borderRadius: 6,
            border: "1px solid #ccc",
            width: 220,
          }}
        />
      </div>

      {/* סקירה גרפית */}
      {!search && (
        <div style={{ marginTop: 0, marginBottom: 48 }}>
          <h2 style={{ textAlign: "center", marginBottom: 24 }}>
            סקירה גרפית
          </h2>

          {/* 1. חוברות מקצועית */}
          <div
            style={{
              margin: "0 auto",
              maxWidth: 1200,
              overflowX: "auto",
            }}
          >
            <h4 style={{ textAlign: "center" }}>
              סטטוס קריאה לפי חוברת מקצועית
            </h4>
            <div
              style={{
                minWidth: Math.max(
                  episodesProfessional.length * 80,
                  600
                ),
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
                  {/* מקצועית */}
                  <Bar dataKey="קראו" yAxisId="left" fill={BAR_COLORS_PROF[0]} />
                  <Bar dataKey="לא קראו" yAxisId="right" fill={BAR_COLORS_PROF[1]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* 2. חוברות מקראות ישראל */}
          <div
            style={{
              margin: "0 auto",
              maxWidth: 1200,
              overflowX: "auto",
            }}
          >
            <h4 style={{ textAlign: "center" }}>
              סטטוס צפייה לפי חוברת מקראות ישראל
            </h4>
            <div
              style={{
                minWidth: Math.max(
                  episodesMikrahot.length * 80,
                  600
                ),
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
                  {/* מקראות ישראל */}
                  <Bar dataKey="צפו" yAxisId="left" fill={BAR_COLORS_MIKRAHOT[0]} />
                  <Bar dataKey="לא צפו" yAxisId="right" fill={BAR_COLORS_MIKRAHOT[1]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* 3. פאי ספורט + רף */}
          <div
            style={{
              display: "flex",
              justifyContent: "center",
              gap: 32,
              flexWrap: "wrap",
              margin: "32px 0 0",
            }}
          >
            <div>
              <h4 style={{ textAlign: "center" }}>מעבר מבחני ספורט</h4>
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
                      <Cell key={`cell-${idx}`} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div>
              <h4 style={{ textAlign: "center" }}>מעבר רף כולל</h4>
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
                      <Cell key={`cell-pass-${idx}`} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* 5. ממוצע ציונים */}
          <div
            style={{
              margin: "0 auto",
              maxWidth: 900,
              marginTop: 40,
            }}
          >
            <h4 style={{ textAlign: "center" }}>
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
                {/* ממוצע ציונים */}
                <Bar dataKey="מקראות" yAxisId="left" fill={BAR_COLORS_AVG[0]} />
                <Bar dataKey="מקצועיים" yAxisId="right" fill={BAR_COLORS_AVG[1]} />
                <Bar dataKey="ציון כולל" yAxisId="left" fill={BAR_COLORS_AVG[2]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* טבלת נתוני החיילים */}
      <h2 style={{ textAlign: "center", marginBottom: 24 }}>
        נתוני החיילים
      </h2>
      {sortedUnits.map((unit) => (
        <div key={unit} style={{ marginBottom: 32 }}>
          <h3 style={{ textAlign: "right", margin: "0 0 12px" }}>
            {unit}
          </h3>
          <div
            style={{
              overflowX: "auto",
              border: "1px solid #ddd",
              borderRadius: 8,
            }}
          >
            <table
              style={{
                width: "100%",
                direction: "rtl",
                borderCollapse: "collapse",
                fontSize: 14,
                minWidth: 780,
              }}
            >
              <thead>
                <tr style={{ background: "#f0f3f7" }}>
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
                      style={{
                        border: "1px solid #d0d7de",
                        padding:
                          h === "שם" ? "12px 20px" : "8px 12px",
                        textAlign: "center",
                        fontWeight: 600,
                        whiteSpace: "nowrap",
                        letterSpacing:
                          h === "שם" ? "0.8px" : undefined,
                        minWidth: h === "שם" ? 140 : undefined,
                      }}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {grouped[unit].map((s, idx) => {
                  const total = calcTotal(s);
                  return (
                    <tr
                      key={s.id}
                      style={{
                        background:
                          idx % 2 ? "#fcfcfc" : "#ffffff",
                        transition: "background .15s",
                      }}
                      onMouseEnter={(e) =>
                        (e.currentTarget.style.background =
                          "#fffce8")
                      }
                      onMouseLeave={(e) =>
                        (e.currentTarget.style.background =
                          idx % 2 ? "#fcfcfc" : "#ffffff")
                      }
                    >
                      <td
                        style={{
                          border: "1px solid #e2e6ea",
                          padding: "12px 0px",
                          fontWeight: 600,
                          letterSpacing: "0.8px",
                          minWidth: 140,
                        }}
                      >
                        {s.name}
                      </td>
                      {/* חוברות מקצועית */}
                      <td
                        style={{
                          border: "1px solid #e2e6ea",
                          padding: "6px 10px",
                        }}
                      >
                        {episodesProfessional.length === 0 && (
                          <div style={{ color: "red" }}>
                            לא הוגדרו חוברות מקצועיות
                          </div>
                        )}
                        {episodesProfessional.map((ep) => {
                          const booklet = s.booklets.find(
                            (b) =>
                              String(b.id) === String(ep.id)
                          );
                          return (
                            <div
                              key={ep.id}
                              style={{ marginBottom: 4 }}
                            >
                              <div
                                style={{ fontWeight: 600 }}
                              >
                                {ep.title || ep.name}
                              </div>
                              <div>
                                קרא:{" "}
                                {booklet?.watched
                                  ? "✔️"
                                  : "❌"}
                              </div>
                              <div>
                                שאלון:{" "}
                                {booklet?.quizAnswered
                                  ? "✔️"
                                  : "❌"}
                              </div>
                            </div>
                          );
                        })}
                      </td>
                      {/* חוברות מקראות ישראל */}
                      <td
                        style={{
                          border: "1px solid #e2e6ea",
                          padding: "6px 10px",
                        }}
                      >
                        {episodesMikrahot.map((ep) => {
                          const booklet =
                            s.mikraotBooklets.find(
                              (b) =>
                                String(b.id) === String(ep.id)
                            );
                          return (
                            <div
                              key={ep.id}
                              style={{ marginBottom: 4 }}
                            >
                              <div
                                style={{ fontWeight: 600 }}
                              >
                                {ep.name}
                              </div>
                              <div>
                                צפייה:{" "}
                                {booklet?.watched
                                  ? "✔️"
                                  : "❌"}
                              </div>
                              <div>
                                שאלון:{" "}
                                {booklet?.quizAnswered
                                  ? "✔️"
                                  : "❌"}
                              </div>
                            </div>
                          );
                        })}
                      </td>
                      {/* ספורט */}
                      <td
                        style={{
                          border: "1px solid #e2e6ea",
                          padding: "6px 10px",
                          whiteSpace: "nowrap",
                          fontWeight: 600,
                        }}
                      >
                        {s.sportsScores.length ? (
                          Math.max(...s.sportsScores) >=
                          PASS_GRADE ? (
                            <span style={{ color: "#1b7e3c" }}>
                              עבר
                            </span>
                          ) : (
                            <span style={{ color: "#b20909" }}>
                              לא עבר
                            </span>
                          )
                        ) : (
                          "-"
                        )}
                      </td>
                      {/* מקראות */}
                      <td
                        style={{
                          border: "1px solid #e2e6ea",
                          padding: "6px 10px",
                          whiteSpace: "nowrap",
                        }}
                      >
                        הציון הכי טוב:{" "}
                        {s.mikraotScores.length
                          ? Math.max(...s.mikraotScores)
                          : "-"}
                        <br />
                        ממוצע כולל:{" "}
                        {s.mikraotScores.length
                          ? avg(
                              s.mikraotScores
                            ).toFixed(1)
                          : "-"}
                        <br />
                        מספר מבחנים:{" "}
                        {s.mikraotScores.length}
                        <br />
                        {s.mikraotTests &&
                        s.mikraotTests.length ? (
                          <>
                            תאריך אחרון:{" "}
                            {new Date(
                              Math.max(
                                ...s.mikraotTests.map(
                                  (t: any) =>
                                    new Date(
                                      t.createdAt ||
                                        t.date
                                    ).getTime()
                                )
                              )
                            ).toLocaleDateString(
                              "he-IL"
                            )}
                          </>
                        ) : null}
                      </td>
                      {/* מקצועיים */}
                      <td
                        style={{
                          border: "1px solid #e2e6ea",
                          padding: "6px 10px",
                          whiteSpace: "nowrap",
                        }}
                      >
                        הציון הכי טוב:{" "}
                        {s.professionalScores.length
                          ? Math.max(
                              ...s.professionalScores
                            )
                          : "-"}
                        <br />
                        ממוצע כולל:{" "}
                        {s.professionalScores.length
                          ? avg(
                              s.professionalScores
                            ).toFixed(1)
                          : "-"}
                        <br />
                        מספר מבחנים:{" "}
                        {s.professionalScores.length}
                        <br />
                        {s.professionalTests &&
                        s.professionalTests.length ? (
                          <>
                            תאריך אחרון:{" "}
                            {new Date(
                              Math.max(
                                ...s.professionalTests.map(
                                  (t: any) =>
                                    new Date(
                                      t.createdAt ||
                                        t.date
                                    ).getTime()
                                )
                              )
                            ).toLocaleDateString(
                              "he-IL"
                            )}
                          </>
                        ) : null}
                      </td>
                      {/* ציון כולל + רף */}
                      <td
                        style={{
                          border: "1px solid #e2e6ea",
                          padding: "6px 10px",
                          fontWeight: 600,
                        }}
                      >
                        {total ? total.toFixed(1) : "-"}
                      </td>
                      <td
                        style={{
                          border: "1px solid #e2e6ea",
                          padding: "6px 10px",
                          fontWeight: 600,
                          color:
                            total >= PASS_GRADE &&
                            s.sportsScores.length &&
                            Math.max(
                              ...s.sportsScores
                            ) >= PASS_GRADE
                              ? "#1b7e3c"
                              : "#b20909",
                        }}
                      >
                        {total >= PASS_GRADE &&
                        s.sportsScores.length &&
                        Math.max(
                          ...s.sportsScores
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
  );
};

export default StatisticsofSoldiers;