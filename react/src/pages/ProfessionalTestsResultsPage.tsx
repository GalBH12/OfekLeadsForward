/**
 * ProfessionalTestsResultsPage Component
 * -----------------------------------------------------
 * Displays a list of professional quiz test results for the current user or a specific user.
 * Fetches test results from the API and manages loading and error states.
 * Allows viewing details for each test, including which questions were answered incorrectly.
 * Supports closing the results modal and toggling details for each test.
 * Sorts test results by date (most recent first).
 */

import { useCallback, useEffect, useState } from "react";

type TestResult = {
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

export default function ProfessionalTestsResultsPage(props: { showOnlyMine?: boolean; userId?: string; displayName?: string; onClose?: () => void }) {
  const { showOnlyMine, userId, displayName, onClose } = props;
  const [testResults, setTestResults] = useState<TestResult[] | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [openedDetailId, setOpenedDetailId] = useState<string | null>(null);

  // Fetches the list of professional test results from the API
  const fetchTestResults = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const token =
        localStorage.getItem("token") ||
        localStorage.getItem("authToken") ||
        localStorage.getItem("jwt");
      if (!token) throw new Error("אנא התחבר כדי לצפות בתוצאות");
      let queryString = "";
      if (userId) queryString = `?userId=${encodeURIComponent(userId)}`;
      else if (showOnlyMine) queryString = "?mine=1";
      const response = await fetch(`/api/professional-tests${queryString}`, {
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
      });
      if (response.status === 401 || response.status === 403)
        throw new Error("אין לך הרשאה לצפות בתוצאות אלו");
      if (!response.ok) throw new Error(`שגיאה בשרת: ${response.status}`);
      const data = (await response.json()) as TestResult[];
      data.sort((a, b) => {
        const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return timeB - timeA;
      });
      setTestResults(data);
    } catch (err: any) {
      setErrorMessage(err?.message ?? "שגיאה בטעינת תוצאות");
      setTestResults(null);
    } finally {
      setIsLoading(false);
    }
  }, [showOnlyMine, userId]);

  // Loads test results on initial mount and when dependencies change
  useEffect(() => {
    fetchTestResults();
  }, [fetchTestResults]);

  /**
   * Renders the details for questions answered incorrectly in a test.
   * Shows the question prompt, user's answer, and correct answers.
   */
  function renderWrongDetails(result: TestResult) {
    let detailsArray: any[] = Array.isArray(result.details) ? result.details : [];
    if (!detailsArray.length && result.details && typeof result.details === "object") {
      const detailsObj = result.details as any;
      if (detailsObj.answers && typeof detailsObj.answers === "object") {
        detailsArray = Object.keys(detailsObj.answers).map((questionId) => {
          const givenIds = Array.isArray(detailsObj.answers[questionId]) ? detailsObj.answers[questionId].map(String) : [];
          const correctIds = Array.isArray(detailsObj.correctMap?.[questionId]) ? detailsObj.correctMap[questionId].map(String) : [];
          const prompt = detailsObj.prompts?.[questionId] ?? detailsObj.promptMap?.[questionId] ?? undefined;
          const givenTexts = Array.isArray(detailsObj.givenTexts?.[questionId]) ? detailsObj.givenTexts[questionId] : [];
          const correctTexts = Array.isArray(detailsObj.correctTexts?.[questionId]) ? detailsObj.correctTexts[questionId] : [];
          return { questionId, prompt, givenIds, correctIds, givenTexts, correctTexts };
        });
      }
    }
    const wrongDetails = detailsArray.filter((detail: any) => {
      const given = Array.isArray(detail.givenIds) ? [...detail.givenIds].sort().join("|") : "";
      const correct = Array.isArray(detail.correctIds) ? [...detail.correctIds].sort().join("|") : "";
      if (!correct) return true;
      return given !== correct;
    });

    if (wrongDetails.length === 0)
      return <div style={{ color: "#2b7a0b", marginTop: 8 }}>כל התשובות נכונות</div>;

    return (
      <div style={{ marginTop: 8 }}>
        {wrongDetails.map((detail: any, idx: number) => (
          <div key={detail.questionId ?? idx} style={{ marginBottom: 12, paddingBottom: 8, borderBottom: "1px dashed #eee", width: "100%" }}>
            <div style={{ fontWeight: 700, marginBottom: 6 }}>{detail.prompt ?? `שאלה: ${detail.questionId ?? idx}`}</div>
            <div style={{ color: "#c62828", marginBottom: 4 }}>
              <strong>התשובה שלך:</strong>{" "}
              {Array.isArray(detail.givenTexts) && detail.givenTexts.length
                ? detail.givenTexts.join(" • ")
                : Array.isArray(detail.givenIds) && detail.givenIds.length
                ? detail.givenIds.join(" • ")
                : <em style={{ color: "#999" }}>לא נענתה</em>}
            </div>
            <div style={{ color: "#2b7a0b" }}>
              <strong>תשובות נכונות:</strong>{" "}
              {Array.isArray(detail.correctTexts) && detail.correctTexts.length
                ? detail.correctTexts.join(" • ")
                : Array.isArray(detail.correctIds) && detail.correctIds.length
                ? detail.correctIds.join(" • ")
                : "-"}
            </div>
          </div>
        ))}
      </div>
    );
  }

  /**
   * Renders the professional test results UI, including test list,
   * details for each test, and error/loading states.
   */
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
          <div style={{ fontSize: 18, fontWeight: 700 }}>תוצאות מבחנים מקצועיים</div>
        </div>
      </div>
      <div
        style={{
          marginTop: 12,
          flex: "1 1 auto",
          overflowY: "auto",
          overflowX: "hidden",
          paddingRight: 8,
          minHeight: 0,
        }}
      >
        {isLoading ? (
          <div>טוען...</div>
        ) : errorMessage ? (
          <div style={{ color: "crimson" }}>{errorMessage}</div>
        ) : !testResults || testResults.length === 0 ? (
          <div style={{ textAlign: "center", marginTop: 24 }}>
            <div style={{ marginBottom: 12 }}>לא נמצאו תוצאות.</div>
            {onClose && (
              <button
                className="btn"
                onClick={onClose}
                style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
              >
                סגור
              </button>
            )}
          </div>
        ) : (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr",
              gap: 20,
              alignItems: "start",
              justifyContent: "center",
              width: "100%",
              boxSizing: "border-box",
            }}
          >
            {testResults.map(test => (
              <article
                key={test._id}
                style={{
                  borderRadius: 8,
                  overflow: "hidden",
                  boxShadow: "0 6px 18px rgba(0,0,0,0.06)",
                  background: "#fff",
                  border: "1px solid #eee",
                  boxSizing: "border-box",
                  width: "100%",
                  maxWidth: "100%",
                  margin: "0 auto",
                  minWidth: 0,
                }}
              >
                <div style={{ padding: 12, background: "#fafafa", borderBottom: "1px solid #eee", display: "flex", justifyContent: "space-between", gap: 8 }}>
                  <div style={{ fontSize: 13, color: "#666", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                    {test.createdAt ? new Date(test.createdAt).toLocaleString("he-IL") : "תאריך לא ידוע"}
                  </div>
                  <div style={{ fontSize: 13, color: "#444", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{test.displayName ?? ""}</div>
                </div>
                <div style={{ padding: 12, display: "flex", flexDirection: "column", alignItems: "stretch", gap: 8 }}>
                  <div style={{ fontSize: 20, fontWeight: 700, textAlign: "center" }}>תוצאת המבחן {test.percent} נקודות</div>
                  <div style={{ fontSize: 13, color: "#444", marginTop: 8, textAlign: "center", wordBreak: "break-word", overflowWrap: "anywhere" }}>
                    נקודות: {test.score ?? "-"} • תשובות נכונות: {test.correctCount ?? "-"} / {test.total ?? "-"}
                  </div>
                  <div style={{ marginTop: 12, display: "flex", gap: 8, justifyContent: "center", alignItems: "center", flexWrap: "wrap" }}>
                    <button
                      className="btn"
                      onClick={() => setOpenedDetailId(openedDetailId === test._id ? null : (test._id ?? null))}
                      aria-expanded={openedDetailId === test._id}
                      style={{ display: "inline-flex", alignItems: "center", gap: 8 }}
                    >
                      <span>פרטים</span>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" style={{ transform: openedDetailId === test._id ? "rotate(180deg)" : "rotate(0deg)", transition: "transform 180ms ease" }} aria-hidden="true">
                        <path d="M6 9l6 6 6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </button>
                    {onClose && (
                      <button
                        className="btn"
                        onClick={onClose}
                        style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
                      >
                        סגור
                      </button>
                    )}
                  </div>
                  {openedDetailId === test._id && (
                    <div style={{ width: "100%" }}>
                      {renderWrongDetails(test)}
                    </div>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}