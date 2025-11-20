import React, { useState, useEffect } from "react";
import PdfViewer from "../components/PdfViewer";
import SilentMapGame from "../components/SilentMapGame";
import QuestionsModal from "../components/QuestionModal";
import { shuffleArray } from "../utils/shuffle";
import { episodesProfessional } from "../data/miktzohiEpisodes";

const BookPage: React.FC = () => {
  const [openEpisode, setOpenEpisode] = useState<number | null>(null);
  const [showMapGame, setShowMapGame] = useState(false);
  const [openQuestions, setOpenQuestions] = useState<number | null>(null);
  const [shuffledQuestions, setShuffledQuestions] = useState<any[] | null>(null);
  const [readEpisodes, setReadEpisodes] = useState<Set<number>>(new Set());

  const episodes = episodesProfessional;

  const currentFile = openEpisode !== null
    ? episodes.find(ep => ep.id === openEpisode)?.file
    : null;

  const isPdf = !!(currentFile && currentFile.toLowerCase().endsWith(".pdf"));
  const isImage = !!(currentFile && (currentFile.toLowerCase().endsWith(".png") || currentFile.toLowerCase().endsWith(".jpg") || currentFile.toLowerCase().endsWith(".jpeg")));

  // Prevent background scroll when image modal is open
  useEffect(() => {
    if (openEpisode !== null && isImage) {
      const origBody = document.body.style.overflow;
      const origHtml = document.documentElement.style.overflow;
      document.body.style.overflow = "hidden";
      document.documentElement.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = origBody;
        document.documentElement.style.overflow = origHtml;
      };
    }
  }, [openEpisode, isImage]);

  const handleOpenQuestions = (epId: number) => {
    const questions = episodes.find(q => q.id === epId)?.questions || [];
    setShuffledQuestions(shuffleQuestionOptions(questions));
    setOpenQuestions(epId);
  };

  // Load saved "read" from server/localStorage
  useEffect(() => {
    const token = localStorage.getItem("token");
    const fromLocal = localStorage.getItem("readEpisodes_miktzohi");
    if (fromLocal) {
      try {
        const arr = JSON.parse(fromLocal) as number[];
        if (Array.isArray(arr)) setReadEpisodes(new Set(arr));
      } catch {}
    }
    if (!token) return;

    (async () => {
      try {
        const res = await fetch("/api/booklet-progress?mine=1", {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (!res.ok) return;
        const data = await res.json();
        const prof = data?.professional || {};
        const readIds = Object.entries(prof)
          .filter(([, v]: any) => v && v.watched)
          .map(([k]) => Number(k));
        if (readIds.length) {
          setReadEpisodes(new Set(readIds));
          localStorage.setItem("readEpisodes_miktzohi", JSON.stringify(readIds));
        }
      } catch {}
    })();
  }, []);

  // persist helper
  const persistLocal = (setObj: Set<number>) => {
    localStorage.setItem("readEpisodes_miktzohi", JSON.stringify(Array.from(setObj)));
  };

  const markEpisodeRead = (epId: number) => {
    setReadEpisodes(prev => {
      const next = new Set(prev);
      next.add(epId);
      persistLocal(next);
      return next;
    });

    // שליחת בקשה לשרת
    try {
      const token = localStorage.getItem("token");
      if (token) {
        const ep = episodes.find(e => e.id === epId);
        if (ep) {
          fetch("/api/booklet-progress", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`
            },
            body: JSON.stringify({
              category: "professional",
              episodeId: ep.id,
              title: ep.title || `פרק ${epId}`,
              watched: true
            })
          }).catch(() => {});
        }
      }
    } catch {}
  };

  return (
    <>
      <div style={{ padding: "80px 16px 80px 16px", textAlign: "center" }}>
        <h2>חוברת מקצועית</h2>
        <div style={{ display: "flex", flexDirection: "column", gap: 16, alignItems: "center" }}>
          {episodes.map(ep => (
            <div key={ep.id} style={{ display: "flex", gap: 8, alignItems: "center", width: "100%", maxWidth: 350 }}>
              <button
                style={{
                  flex: 1,
                  padding: "16px 24px",
                  fontSize: "1.2em",
                  borderRadius: 8,
                  border: "1px solid #2980b9",
                  background: "#f8f8ff",
                  color: "#2980b9",
                  cursor: "pointer",
                  width: "100%",
                  maxWidth: 350
                }}
                onClick={() => setOpenEpisode(ep.id)}
              >
                {ep.title}
              </button>
              {ep.questions && (
                readEpisodes.has(ep.id) ? (
                  <button
                    style={{
                      flex: 1,
                      padding: "16px 0px",
                      fontSize: "1.2em",
                      borderRadius: 8,
                      border: "1px solid #27ae60",
                      background: "#eaffea",
                      color: "#27ae60",
                      cursor: "pointer",
                      width: "100%",
                      maxWidth: 350
                    }}
                    onClick={() => handleOpenQuestions(ep.id)}
                  >
                    שאלות
                  </button>
                ) : (
                  <label
                    style={{
                      flex: 1,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 8,
                      padding: "16px 0px",
                      fontSize: "1.2em",
                      borderRadius: 8,
                      border: "1px solid #8e44ad",
                      background: "#f7efff",
                      color: "#8e44ad",
                      cursor: "pointer",
                      width: "100%",
                      maxWidth: 350,
                      userSelect: "none"
                    }}
                    title="סמן כדי לפתוח את השאלות"
                  >
                    <input
                      type="checkbox"
                      onChange={e => {
                        if (e.target.checked) markEpisodeRead(ep.id);
                      }}
                      style={{ transform: "scale(1.2)" }}
                    />
                    <span>קראתי</span>
                  </label>
                )
              )}
            </div>
          ))}
        </div>

        <button
          style={{
            padding: "16px 24px",
            fontSize: "1.2em",
            borderRadius: 8,
            border: "1px solid #2980b9",
            background: "#f8f8ff",
            color: "#2980b9",
            cursor: "pointer",
            width: "100%",
            maxWidth: 350,
            marginTop: 16
          }}
          onClick={() => setShowMapGame(true)}
        >
          משחק מפה אילמת
        </button>
            {/*<button onClick={async () => {
                const token = localStorage.getItem("token");
                await fetch("/api/booklet-progress/reset", { method: "POST", headers: { Authorization: `Bearer ${token}` } });
                localStorage.removeItem("readEpisodes_miktzohi");
                setReadEpisodes(new Set());
              }}>
                אפס קראתי
              </button> */}
    </div>
      {/* PDF modal */}
      {openEpisode !== null && isPdf && (
        <PdfViewer
          url={currentFile!}
          onClose={() => setOpenEpisode(null)}
        />
      )}
      {/* Image modal */}
      {openEpisode !== null && isImage && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            width: "100vw",
            height: "100vh",
            background: "rgba(0, 0, 0, 1)",
            zIndex: 9999,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            overflow: "hidden"
          }}
          onClick={() => setOpenEpisode(null)}
        >
          <img
            src={currentFile!}
            alt="תמונה"
            style={{
              maxWidth: "90vw",
              maxHeight: "90vh",
              width: "auto",
              height: "auto",
              objectFit: "contain",
              borderRadius: 0,
              boxShadow: "0 0 24px #000"
            }}
            onClick={e => e.stopPropagation()}
          />
        </div>
      )}
      {/* Map game modal */}
      {showMapGame && (
        <SilentMapGame onClose={() => setShowMapGame(false)} />
      )}
      {/* Questions modal */}
      {openQuestions !== null && shuffledQuestions && (
        <QuestionsModal
          questions={shuffledQuestions!}
          episodeId={openQuestions}
          onClose={() => {
            setOpenQuestions(null);
            setShuffledQuestions(null);
          } } category={"professional"}        />
      )}
    </>
  );
};

export default BookPage;

function shuffleQuestionOptions(questions: any[]) {
  return questions.map(q => {
    // Pair each option with its original index
    const optionsWithIndex = q.options.map((opt: any, idx: any) => ({
      text: opt,
      originalIndex: idx
    }));
    // Shuffle the options
    const shuffled = shuffleArray(optionsWithIndex);
    // Find the new index of the correct answer
    const newAnswerIndex = shuffled.findIndex((opt: any) => opt.originalIndex === q.answer);
    return {
      ...q,
      options: shuffled.map((opt: any) => opt.text),
      answer: newAnswerIndex
    };
  });
}