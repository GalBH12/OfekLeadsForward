/**
 * MikrahotTestsResultsPage Component
 * -----------------------------------------------------
 * Displays a list of Mikrahot quiz test results for the current user or a specific user.
 * Fetches test results from the API and manages loading and error states.
 * Allows viewing details for each test, including which questions were answered incorrectly.
 * Supports closing the results modal and toggling details for each test.
 * Sorts test results by date (most recent first).
 */

import { useCallback, useEffect, useState } from "react";
import "../styles/MikrahotTestsResultsPage.css";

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
  const { showOnlyMine, userId, displayName, onClose } = props;
  const [testList, setTestList] = useState<MikrahotTest[] | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [openedDetailTestId, setOpenedDetailTestId] = useState<string | null>(null);

  // Fetches the list of Mikrahot test results from the API
  const fetchTestList = useCallback(async () => {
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
      const response = await fetch(`/api/mikrahot-tests${queryString}`, {
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
      });
      if (response.status === 401 || response.status === 403)
        throw new Error("אין לך הרשאה לצפות בתוצאות אלו");
      if (!response.ok) throw new Error(`שגיאה בשרת: ${response.status}`);
      const data = (await response.json()) as MikrahotTest[];
      data.sort((testA, testB) => {
        const timeA = testA.createdAt ? new Date(testA.createdAt).getTime() : 0;
        const timeB = testB.createdAt ? new Date(testB.createdAt).getTime() : 0;
        return timeB - timeA;
      });
      setTestList(data);
    } catch (err: any) {
      setErrorMessage(err?.message ?? "שגיאה בטעינת תוצאות");
      setTestList(null);
    } finally {
      setIsLoading(false);
    }
  }, [showOnlyMine, userId]);

  // Loads test results on initial mount and when dependencies change
  useEffect(() => {
    fetchTestList();
  }, [fetchTestList]);

  /**
   * Renders the details for questions answered incorrectly in a test.
   * Shows the question prompt, user's answer, and correct answers.
   */
  function renderWrongDetails(test: MikrahotTest) {
    let detailsArray: any[] = Array.isArray(test.details) ? test.details : [];
    if (!detailsArray.length && test.details && typeof test.details === "object") {
      const detailsObj = test.details as any;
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
      return <div className="mikrahotResultsAllCorrect">כל התשובות נכונות</div>;

    return (
      <div className="mikrahotResultsArticleDetails">
        {wrongDetails.map((detail: any, detailIdx: number) => (
          <div key={detail.questionId ?? detailIdx} className="mikrahotResultsDetailsItem">
            <div className="mikrahotResultsDetailsPrompt">
              {detail.prompt ?? `שאלה: ${detail.questionId ?? detailIdx}`}
            </div>
            <div className="mikrahotResultsDetailsGiven">
              <strong>התשובה שלך:</strong>{" "}
              {Array.isArray(detail.givenTexts) && detail.givenTexts.length
                ? detail.givenTexts.join(" • ")
                : Array.isArray(detail.givenIds) && detail.givenIds.length
                ? detail.givenIds.join(" • ")
                : <em style={{ color: "#999" }}>לא נענתה</em>}
            </div>
            <div className="mikrahotResultsDetailsCorrect">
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
   * Renders the Mikrahot test results UI, including test list,
   * details for each test, and error/loading states.
   */
  return (
    <div className="mikrahotResultsPage">
      <div className="mikrahotResultsHeader">
        <div className="mikrahotResultsHeaderText">
          <div className="mikrahotResultsHeaderDisplayName">
            {displayName ? `${displayName} — ` : ""}
          </div>
          <div className="mikrahotResultsHeaderTitle">תוצאות מבחני מקראות</div>
        </div>
      </div>

      <div className="mikrahotResultsList">
        {isLoading ? (
          <div>טוען...</div>
        ) : errorMessage ? (
          <div className="mikrahotResultsError">{errorMessage}</div>
        ) : !testList || testList.length === 0 ? (
          <div className="mikrahotResultsEmpty">
            <div className="mikrahotResultsEmptyText">לא נמצאו תוצאות.</div>
            {onClose && (
              <button
                className="mikrahotResultsArticleBtn close"
                onClick={onClose}
              >
                סגור
              </button>
            )}
          </div>
        ) : (
          <div className="mikrahotResultsArticleList">
            {testList.map(testItem => (
              <article key={testItem._id} className="mikrahotResultsArticle">
                <div className="mikrahotResultsArticleHeader">
                  <div className="mikrahotResultsArticleDate">
                    {testItem.createdAt ? new Date(testItem.createdAt).toLocaleString("he-IL") : "תאריך לא ידוע"}
                  </div>
                  <div className="mikrahotResultsArticleDisplayName">
                    {testItem.displayName ?? ""}
                  </div>
                </div>
                <div className="mikrahotResultsArticleContent">
                  <div className="mikrahotResultsArticleScore">
                    תוצאת המבחן {testItem.percent} נקודות
                  </div>
                  <div className="mikrahotResultsArticleStats">
                    נקודות: {testItem.score ?? "-"} • תשובות נכונות: {testItem.correctCount ?? "-"} / {testItem.total ?? "-"}
                  </div>
                  <div className="mikrahotResultsArticleActions">
                    <button
                      className="mikrahotResultsArticleBtn"
                      onClick={() => setOpenedDetailTestId(openedDetailTestId === testItem._id ? null : (testItem._id ?? null))}
                      aria-expanded={openedDetailTestId === testItem._id}
                    >
                      <span>פרטים</span>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" style={{ transform: openedDetailTestId === testItem._id ? "rotate(180deg)" : "rotate(0deg)", transition: "transform 180ms ease" }} aria-hidden="true">
                        <path d="M6 9l6 6 6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </button>
                    {onClose && (
                      <button
                        className="mikrahotResultsArticleBtn close"
                        onClick={onClose}
                      >
                        סגור
                      </button>
                    )}
                  </div>
                  {openedDetailTestId === testItem._id && renderWrongDetails(testItem)}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}