import { useCallback, useEffect, useState } from "react";

type MikrahotTest = {
  _id?: string;
  percent: number;
  score?: number;
  correctCount?: number;
  total?: number;
  details?: any;
  createdAt?: string;
  userId?: string;
  displayName?: string;
};

export default function MikrahotTestsResultsPage(props: { showOnlyMine?: boolean; userId?: string; displayName?: string; onClose?: () => void }) {
  const { showOnlyMine, userId, displayName } = props;
  const [tests, setTests] = useState<MikrahotTest[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [openDetailId, setOpenDetailId] = useState<string | null>(null);

  const fetchTests = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      // Try multiple token keys in order of preference
      const token = localStorage.getItem("token") || localStorage.getItem("authToken") || localStorage.getItem("jwt");
      
      if (!token) {
        throw new Error("אנא התחבר כדי לצפות בתוצאות");
      }
      
      let qs = "";
      if (userId) qs = `?userId=${encodeURIComponent(userId)}`;
      else if (showOnlyMine) qs = "?mine=1";
      
      const res = await fetch(`/api/mikrahot-tests${qs}`, {
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
      });
      
      if (res.status === 401 || res.status === 403) {
        throw new Error("אין לך הרשאה לצפות בתוצאות אלו");
      }
      
      if (!res.ok) throw new Error(`שגיאה בשרת: ${res.status}`);
      
      const data = (await res.json()) as MikrahotTest[];
      data.sort((a, b) => {
        const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return tb - ta;
      });
      setTests(data);
    } catch (e: any) {
      setError(e?.message ?? "שגיאה בטעינת תוצאות");
      setTests(null);
    } finally {
      setLoading(false);
    }
  }, [showOnlyMine, userId]);

  useEffect(() => {
    fetchTests();
  }, [fetchTests]);

  function renderDetailsOnlyWrongs(r: MikrahotTest) {
    // accept either new array shape or legacy object shape
    let arr: any[] = Array.isArray(r.details) ? r.details : [];

    // legacy shape: { answers: { qid: [ids] }, questionIds: [...], prompts?: {qid: prompt}, correctMap?: { qid: [ids] } }
    if (!arr.length && r.details && typeof r.details === "object") {
      const d = r.details as any;
      if (d.answers && typeof d.answers === "object") {
        arr = Object.keys(d.answers).map((qid) => {
          const givenIds = Array.isArray(d.answers[qid]) ? d.answers[qid].map(String) : [];
          const correctIds = Array.isArray(d.correctMap?.[qid]) ? d.correctMap[qid].map(String) : [];
          const prompt = d.prompts?.[qid] ?? d.promptMap?.[qid] ?? undefined;
          const givenTexts = Array.isArray(d.givenTexts?.[qid]) ? d.givenTexts[qid] : [];
          const correctTexts = Array.isArray(d.correctTexts?.[qid]) ? d.correctTexts[qid] : [];
          return { qid, prompt, givenIds, correctIds, givenTexts, correctTexts };
        });
      }
    }

    // consider item wrong if correctIds available and mismatch, or if correctIds missing (show to user)
    const wrong = arr.filter((d: any) => {
      const given = Array.isArray(d.givenIds) ? [...d.givenIds].sort().join("|") : "";
      const correct = Array.isArray(d.correctIds) ? [...d.correctIds].sort().join("|") : "";
      if (!correct) return true; // show when we don't know correct answers
      return given !== correct;
    });

    if (wrong.length === 0) return <div style={{ color: "#2b7a0b", marginTop: 8 }}>כל התשובות נכונות</div>;

    return (
      <div style={{ marginTop: 8 }}>
        {wrong.map((d: any, i: number) => (
          <div key={d.qid ?? i} style={{ marginBottom: 12, paddingBottom: 8, borderBottom: "1px dashed #eee", width: "100%" }}>
            <div style={{ fontWeight: 700, marginBottom: 6 }}>{d.prompt ?? `שאלה: ${d.qid ?? i}`}</div>
            <div style={{ color: "#c62828", marginBottom: 4 }}>
              <strong>התשובה שלך:</strong>{" "}
              {Array.isArray(d.givenTexts) && d.givenTexts.length ? d.givenTexts.join(" • ") : (Array.isArray(d.givenIds) && d.givenIds.length ? d.givenIds.join(" • ") : <em style={{ color: "#999" }}>לא נענתה</em>)}
            </div>
            <div style={{ color: "#2b7a0b" }}>
              <strong>תשובות נכונות:</strong>{" "}
              {Array.isArray(d.correctTexts) && d.correctTexts.length ? d.correctTexts.join(" • ") : (Array.isArray(d.correctIds) && d.correctIds.length ? d.correctIds.join(" • ") : "-")}
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div
      style={{
        direction: "rtl",
        padding: 5,
        width: "100%",
        display: "flex",
        flexDirection: "column",
        flex: "0 1 auto",
        boxSizing: "border-box",
        minHeight: 0,
        overflowX: "hidden",
      }}
    >
      <div style={{ display: "flex", gap: 12, alignItems: "center", justifyContent: "center", flex: "0 0 auto", width: "100%" }}>
        <div style={{ textAlign: "center" }}>
          <div style={{ fontWeight: 600 }}>{displayName ? `${displayName} — ` : ""}</div>
          <div style={{ fontSize: 18, fontWeight: 700 }}>תוצאות מבחני מקראות</div>
        </div>
      </div>

      <div
        style={{
          marginTop: 12,
          flex: "1 1 auto",
          // גלילה אנכית פנימית טובה בלי לגרום לגלילה אופקית
          overflowY: "auto",
          overflowX: "hidden",
          paddingRight: 8,
          minHeight: 0,
        }}
      >
        {loading ? (
          <div>טוען...</div>
        ) : error ? (
          <div style={{ color: "crimson" }}>{error}</div>
        ) : !tests || tests.length === 0 ? (
          <div style={{ textAlign: "center", marginTop: 24 }}>
            <div style={{ marginBottom: 12 }}>לא נמצאו תוצאות.</div>
            {props.onClose && (
              <button
                className="btn"
                onClick={props.onClose}
                style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
              >
                סגור
              </button>
            )}
          </div>
        ) : (
          <div
            style={{
              // עמודה יחידה — כל כרטיס ימלא את רוחב המכולה הפנימית
              display: "grid",
              gridTemplateColumns: "1fr",
              gap: 20,
              alignItems: "start",
              justifyContent: "center",
              width: "100%",
              boxSizing: "border-box",
            }}
          >
            {tests.map(r => (
              <article
                key={r._id}
                style={{
                  borderRadius: 8,
                  overflow: "hidden",
                  boxShadow: "0 6px 18px rgba(0,0,0,0.06)",
                  background: "#fff",
                  border: "1px solid #eee",
                  boxSizing: "border-box",
                  // כעת הכרטיס ימלא את רוחב המכולה בלי לגרום לגלילה אופקית
                  width: "100%",
                  maxWidth: "100%",
                  margin: "0 auto",
                  minWidth: 0,
                }}
              >
                <div style={{ padding: 12, background: "#fafafa", borderBottom: "1px solid #eee", display: "flex", justifyContent: "space-between", gap: 8 }}>
                  <div style={{ fontSize: 13, color: "#666", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                    {r.createdAt ? new Date(r.createdAt).toLocaleString("he-IL") : "תאריך לא ידוע"}
                  </div>
                  <div style={{ fontSize: 13, color: "#444", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{r.displayName ?? ""}</div>
                </div>

                <div style={{ padding: 12, display: "flex", flexDirection: "column", alignItems: "stretch", gap: 8 }}>
                  <div style={{ fontSize: 20, fontWeight: 700, textAlign: "center" }}>תוצאת המבחן {r.percent} נקודות</div>
                  <div style={{ fontSize: 13, color: "#444", marginTop: 8, textAlign: "center", wordBreak: "break-word", overflowWrap: "anywhere" }}>
                    נקודות: {r.score ?? "-"} • תשובות נכונות: {r.correctCount ?? "-"} / {r.total ?? "-"}
                  </div>

                  <div style={{ marginTop: 12, display: "flex", gap: 8, justifyContent: "center", alignItems: "center", flexWrap: "wrap" }}>
                    <button
                      className="btn"
                      onClick={() => setOpenDetailId(openDetailId === r._id ? null : (r._id ?? null))}
                      aria-expanded={openDetailId === r._id}
                      style={{ display: "inline-flex", alignItems: "center", gap: 8 }}
                    >
                      <span>פרטים</span>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" style={{ transform: openDetailId === r._id ? "rotate(180deg)" : "rotate(0deg)", transition: "transform 180ms ease" }} aria-hidden="true">
                        <path d="M6 9l6 6 6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </button>

                    {props.onClose ? (
                      <button
                        className="btn"
                        onClick={props.onClose}
                        style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
                      >
                        סגור
                      </button>
                    ) : null}
                  </div>

                  {openDetailId === r._id ? (
                    <div style={{ width: "100%" }}>
                      {renderDetailsOnlyWrongs(r)}
                    </div>
                  ) : null}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}