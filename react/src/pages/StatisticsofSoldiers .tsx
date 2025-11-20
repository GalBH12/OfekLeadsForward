import React, { useEffect, useState, } from "react";
import {
  PieChart, Pie, Cell, 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend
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
  booklets: Booklet[];            // חוברות מקצועית
  mikraotBooklets: Booklet[];     // חוברות מקראות ישראל (חדשות)
  sportsScores: number[];
  mikraotScores: number[];
  professionalScores: number[];
  mikraotTests?: { date?: string; createdAt?: string }[];
  professionalTests?: { date?: string; createdAt?: string }[];
}

interface Episode {
  [x: string]: string;
  id: string;
  name: string;
}
interface StatisticsofSoldiersProps {
  soldiers: any[];
  currentUser: { isAdmin: boolean; unit: string };
  episodesProfessional: Episode[];
  episodesMikrahot: Episode[];
}

const PASS_GRADE = 75;

const avg = (arr: number[]) =>
  arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0;

const calcTotal = (soldier: SoldierStats) => {
  // חישוב ממוצע רק של מקראות ומקצועיים
  const allScores = [
    ...soldier.mikraotScores,
    ...soldier.professionalScores,
  ];
  return avg(allScores);
};

const StatisticsofSoldiers: React.FC<StatisticsofSoldiersProps> = ({
  soldiers,
  currentUser,
  episodesProfessional,
  episodesMikrahot
}) => {
  const [stats, setStats] = useState<SoldierStats[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState(""); // New state for search term

  useEffect(() => {
    // שלוף מבחנים לכל חייל
    const fetchAllStats = async () => {
      setLoading(true);
      const token = localStorage.getItem("token");
      const headers: HeadersInit = token ? { Authorization: `Bearer ${token}` } : {};
      const results: SoldierStats[] = [];

      for (const s of soldiers) {
        // סינון אדמינים ומפקדים
        if (s.role === "admin" || s.role === "commander") continue;
        try {
          // שליפת מבחני ספורט
          const sportRes = await fetch(`/api/sport-tests/user/${s._id}`, { headers });
          const sportTests = sportRes.ok ? await sportRes.json() : [];
          const sportsScores = sportTests.map((t: any) => t.percent || t.score || 0);

          // שליפת מבחני מקראות
          const mikraRes = await fetch(`/api/mikrahot-tests?userId=${s._id}`, { headers });
          const mikraTests = mikraRes.ok ? await mikraRes.json() : [];
          const mikraotScores = mikraTests.map((t: any) => t.percent || t.score || 0);

          // שליפת מבחנים מקצועיים
          const profRes = await fetch(`/api/professional-tests?userId=${s._id}`, { headers });
          const profTests = profRes.ok ? await profRes.json() : [];
          const professionalScores = profTests.map((t: any) => t.percent || t.score || 0);

          // Load booklet progress
          let booklets: Booklet[] = [];
          let mikraotBooklets: Booklet[] = [];
          try {
            const progRes = await fetch(`/api/booklet-progress?userId=${s._id}`, { headers });
            if (progRes.ok) {
              const prog = await progRes.json();
              const professional = typeof prog?.professional === "object" && prog.professional !== null ? prog.professional : {};
              const mikrahot = typeof prog?.mikrahot === "object" && prog.mikrahot !== null ? prog.mikrahot : {};
              booklets = Object.entries(professional).map(([id, b]) => {
                const booklet = b as { name?: string; watched?: boolean; quizAnswered?: boolean };
                return {
                  id: Number(id),
                  name: booklet.name || "",
                  watched: !!booklet.watched,
                  quizAnswered: !!booklet.quizAnswered
                };
              });
              mikraotBooklets = Object.entries(mikrahot).map(([id, b]: [string, any]) => {
                const booklet = b as { name?: string; watched?: boolean; quizAnswered?: boolean };
                return {
                  id: Number(id),
                  name: booklet.name || "",
                  watched: !!booklet.watched,
                  quizAnswered: !!booklet.quizAnswered
                };
              });
            }
          } catch { /* ignore */ }

          results.push({
            id: s._id,
            name: s.displayName,
            unit: s.unitId,
            booklets,
            mikraotBooklets,
            sportsScores,
            mikraotScores,
            professionalScores,
            professionalTests: profTests,
            mikraotTests: mikraTests,
          });
        } catch (err) {
          // אפשר להוסיף טיפול בשגיאות
        }
      }
      setStats(results);
      setLoading(false);
    };

    if (soldiers && soldiers.length > 0) fetchAllStats();
    else setLoading(false);
  }, [soldiers]);

  // סינון לפי הרשאות
  const visibleSoldiers = currentUser.isAdmin
    ? stats
    : stats.filter((s) => s.unit === currentUser.unit);

  const filteredSoldiers = visibleSoldiers.filter(s =>
    s.name.toLowerCase().includes(search.toLowerCase()) ||
    s.unit.toLowerCase().includes(search.toLowerCase())
  );

  const grouped = filteredSoldiers.reduce<Record<string, SoldierStats[]>>((acc, s) => {
    if (!acc[s.unit]) acc[s.unit] = [];
    acc[s.unit].push(s);
    return acc;
  }, {});

  // סדר מסגרות אלפביתי
  const sortedUnits = Object.keys(grouped).sort();

  // Pie: מבחני ספורט - עבר/לא עבר
  const sportPassed = stats.filter(s => s.sportsScores.length && Math.max(...s.sportsScores) >= PASS_GRADE).length;
  const sportFailed = stats.length - sportPassed;
  const sportPieData = [
    { name: "עברו ספורט", value: sportPassed },
    { name: "לא עברו ספורט", value: sportFailed }
  ];

  // Pie: עבר רף כולל
  const totalPassed = stats.filter(s =>
    calcTotal(s) >= PASS_GRADE &&
    s.sportsScores.length &&
    Math.max(...s.sportsScores) >= PASS_GRADE
  ).length;
  const totalFailed = stats.length - totalPassed;
  const passPieData = [
    { name: "עברו רף", value: totalPassed },
    { name: "לא עברו רף", value: totalFailed }
  ];

  // Bar: ממוצע מקראות ומקצועיים לכל חייל
  const barData = stats.map(s => ({
    name: s.name,
    מקראות: Number(avg(s.mikraotScores).toFixed(1)),
    מקצועיים: Number(avg(s.professionalScores).toFixed(1)),
    "ציון כולל": Number(calcTotal(s).toFixed(1))
  }));

  // גרף עמודות: כמה קראו/לא קראו כל חוברת מקצועית
  const bookletReadBarData = episodesProfessional.map((ep, idx) => {
    const read = stats.filter(s =>
      s.booklets.some(b => String(b.id) === String(ep.id) && b.watched)
    ).length;
    const unread = stats.length - read;
    return {
      name: `פרק ${idx + 1}`,
      קראו: read,
      "לא קראו": unread
    };
  });

  // גרף עמודות: כמה צפו/לא צפו בכל חוברת מקראות ישראל
  const mikrahotReadBarData = episodesMikrahot.map((ep, idx) => {
    const read = stats.filter(s =>
      s.mikraotBooklets.some(b => String(b.id) === String(ep.id) && b.watched)
    ).length;
    const unread = stats.length - read;
    return {
      name: `פרק ${idx + 1}`,
      צפו: read,
      "לא צפו": unread
    };
  });

  if (loading) return <div>טוען נתונים...</div>;

  return (
    <div>
      {/* חיפוש חיילים - הכי למעלה */}
      <div style={{ textAlign: "center", margin: "16px 0" }}>
        <input
          type="text"
          placeholder="חפש לפי שם או מסגרת"
          value={search}
          onChange={e => setSearch(e.target.value)}
          style={{
            padding: "8px 12px",
            borderRadius: 6,
            border: "1px solid #ccc",
            width: 220
          }}
        />
      </div>

      {/* סקירה גרפית - אחריו */}
      {!search && (
        <div style={{ marginTop: 0, marginBottom: 48 }}>
          <h2 style={{ textAlign: "center", marginBottom: 24 }}>סקירה גרפית</h2>

          {/* 1. חוברות מקצועית */}
          <div style={{ margin: "0 auto", maxWidth: 1200, overflowX: "auto" }}>
            <h4 style={{ textAlign: "center" }}>סטטוס קריאה לפי חוברת מקצועית</h4>
            <div style={{ minWidth: Math.max(episodesProfessional.length * 80, 600) }}>
              <ResponsiveContainer width="100%" height={320}>
                <BarChart
                  data={bookletReadBarData}
                  margin={{ top: 20, right: -40, left: 10, bottom: 40 }}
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
                  <YAxis yAxisId="left" orientation="left" allowDecimals={false} />
                  <YAxis yAxisId="right" orientation="right" allowDecimals={false} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="קראו" fill="#27ae60" yAxisId="left" />
                  <Bar dataKey="לא קראו" fill="#e74c3c" yAxisId="right" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* 2. חוברות מקראות ישראל */}
          <div style={{ margin: "0 auto", maxWidth: 1200, overflowX: "auto" }}>
            <h4 style={{ textAlign: "center" }}>סטטוס צפייה לפי חוברת מקראות ישראל</h4>
            <div style={{ minWidth: Math.max(episodesMikrahot.length * 80, 600) }}>
              <ResponsiveContainer width="100%" height={320}>
                <BarChart
                  data={mikrahotReadBarData}
                  margin={{ top: 20, right: -40, left: 10, bottom: 40 }}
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
                  <YAxis yAxisId="left" orientation="left" allowDecimals={false} />
                  <YAxis yAxisId="right" orientation="right" allowDecimals={false} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="צפו" fill="#2980b9" yAxisId="left" />
                  <Bar dataKey="לא צפו" fill="#f39c12" yAxisId="right" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* 3. פאי ספורט */}
          <div style={{ display: "flex", justifyContent: "center", gap: 32, flexWrap: "wrap", margin: "32px 0 0" }}>
            <div>
              <h4 style={{ textAlign: "center" }}>מעבר מבחני ספורט</h4>
              <ResponsiveContainer width={220} height={220}>
                <PieChart>
                  <Pie data={sportPieData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={70} label>
                    <Cell fill="#2980b9" />
                    <Cell fill="#f39c12" />
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>

            {/* 4. פאי רף */}
            <div>
              <h4 style={{ textAlign: "center" }}>מעבר רף כולל</h4>
              <ResponsiveContainer width={220} height={220}>
                <PieChart>
                  <Pie data={passPieData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={70} label>
                    <Cell fill="#8e44ad" />
                    <Cell fill="#c0392b" />
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* 5. ממוצע ציונים */}
          <div style={{ margin: "0 auto", maxWidth: 900, marginTop: 40 }}>
            <h4 style={{ textAlign: "center" }}>ממוצע מקראות, מקצועיים וציון כולל</h4>
            <ResponsiveContainer width="100%" height={320}>
              <BarChart data={barData} margin={{ top: 20, right: -40, left: 10, bottom: 40 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis yAxisId="left" orientation="left" />
                <YAxis yAxisId="right" orientation="right" />
                <Tooltip />
                <Legend />
                <Bar dataKey="מקראות" fill="#2980b9" yAxisId="left" />
                <Bar dataKey="מקצועיים" fill="#8e44ad" yAxisId="right" />
                <Bar dataKey="ציון כולל" fill="#27ae60" yAxisId="left" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      <h2 style={{ textAlign: "center", marginBottom: 24 }}>נתוני החיילים</h2>
      {sortedUnits.map((unit) => (
        <div key={unit} style={{ marginBottom: 32 }}>
          <h3 style={{ textAlign: "right", margin: "0 0 12px" }}>{unit}</h3>
          <div style={{ overflowX: "auto", border: "1px solid #ddd", borderRadius: 8 }}>
            <table
              style={{
                width: "100%",
                direction: "rtl",
                borderCollapse: "collapse",
                fontSize: 14,
                minWidth: 780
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
                  "עבר רף?"
                ].map(h => (
                  <th
                    key={h}
                    style={{
                      border: "1px solid #d0d7de",
                      padding: h === "שם" ? "12px 20px" : "8px 12px",
                      textAlign: "center",
                      fontWeight: 600,
                      whiteSpace: "nowrap",
                      letterSpacing: h === "שם" ? "0.8px" : undefined,
                      minWidth: h === "שם" ? 140 : undefined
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
                        background: idx % 2 ? "#fcfcfc" : "#ffffff",
                        transition: "background .15s"
                      }}
                      onMouseEnter={e => (e.currentTarget.style.background = "#fffce8")}
                      onMouseLeave={e =>
                        (e.currentTarget.style.background = idx % 2 ? "#fcfcfc" : "#ffffff")
                      }
                    >
                      <td
                        style={{
                          border: "1px solid #e2e6ea",
                          padding: "12px 0px",          // יותר מרווח
                          fontWeight: 600,
                          letterSpacing: "0.8px",
                          minWidth: 140
                        }}
                      >
                        {s.name}
                      </td>
                      {/* חוברות מקצועית */}
                      <td style={{ border: "1px solid #e2e6ea", padding: "6px 10px" }}>
                        {episodesProfessional.length === 0 && (
                          <div style={{ color: "red" }}>לא הוגדרו חוברות מקצועיות</div>
                        )}
                        {episodesProfessional.map((ep) => {
                          const booklet = s.booklets.find((b) => String(b.id) === String(ep.id));
                          return (
                            <div key={ep.id} style={{ marginBottom: 4 }}>
                              <div style={{ fontWeight: 600 }}>{ep.title || ep.name}</div>
                              <div>קרא: {booklet?.watched ? "✔️" : "❌"}</div>
                              <div>שאלון: {booklet?.quizAnswered ? "✔️" : "❌"}</div>
                            </div>
                          );
                        })}
                      </td>
                      {/* חוברות מקראות ישראל */}
                      <td style={{ border: "1px solid #e2e6ea", padding: "6px 10px" }}>
                        {episodesMikrahot.map((ep) => {
                          const booklet = s.mikraotBooklets.find((b) => String(b.id) === String(ep.id));
                          return (
                            <div key={ep.id} style={{ marginBottom: 4 }}>
                              <div style={{ fontWeight: 600 }}>{ep.name}</div>
                              <div>צפייה: {booklet?.watched ? "✔️" : "❌"}</div>
                              <div>שאלון: {booklet?.quizAnswered ? "✔️" : "❌"}</div>
                            </div>
                          );
                        })}
                      </td>
                      <td style={{ border: "1px solid #e2e6ea", padding: "6px 10px", whiteSpace: "nowrap", fontWeight: 600 }}>
                        {s.sportsScores.length
                          ? (Math.max(...s.sportsScores) >= PASS_GRADE
                              ? <span style={{ color: "#1b7e3c" }}>עבר</span>
                              : <span style={{ color: "#b20909" }}>לא עבר</span>)
                          : "-"}
                      </td>
                      <td style={{ border: "1px solid #e2e6ea", padding: "6px 10px", whiteSpace: "nowrap" }}>
                        הציון הכי טוב: {s.mikraotScores.length ? Math.max(...s.mikraotScores) : "-"}<br />
                        ממוצע כולל: {s.mikraotScores.length ? avg(s.mikraotScores).toFixed(1) : "-"}
                        <br />
                        {/* חדש: מספר מבחנים */}
                        מספר מבחנים: {s.mikraotScores.length}<br />
                        {/* חדש: תאריך מבחן אחרון */}
                        {s.mikraotTests && s.mikraotTests.length
                          ? <>תאריך אחרון: {new Date(Math.max(...s.mikraotTests.map((t: any) => new Date(t.createdAt || t.date).getTime()))).toLocaleDateString("he-IL")}</>
                          : null}
                      </td>
                      <td style={{ border: "1px solid #e2e6ea", padding: "6px 10px", whiteSpace: "nowrap" }}>
                        הציון הכי טוב: {s.professionalScores.length ? Math.max(...s.professionalScores) : "-"}<br />
                        ממוצע כולל: {s.professionalScores.length ? avg(s.professionalScores).toFixed(1) : "-"}<br />
                        מספר מבחנים: {s.professionalScores.length}<br />
                        {s.professionalTests && s.professionalTests.length
                          ? <>תאריך אחרון: {new Date(Math.max(...s.professionalTests.map((t: any) => new Date(t.createdAt || t.date).getTime()))).toLocaleDateString("he-IL")}</>
                          : null}
                      </td>
                      <td style={{ border: "1px solid #e2e6ea", padding: "6px 10px", fontWeight: 600 }}>
                        {total ? total.toFixed(1) : "-"}
                      </td>
                      <td
                        style={{
                          border: "1px solid #e2e6ea",
                          padding: "6px 10px",
                          fontWeight: 600,
                          color:
                            total >= PASS_GRADE && s.sportsScores.length && Math.max(...s.sportsScores) >= PASS_GRADE
                              ? "#1b7e3c"
                              : "#b20909"
                        }}
                      >
                        {(total >= PASS_GRADE && s.sportsScores.length && Math.max(...s.sportsScores) >= PASS_GRADE)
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