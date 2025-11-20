import React, { useState, useEffect } from "react";
import PdfViewer from "../components/PdfViewer";
import QuestionsModal from "../components/QuestionModal";
import { shuffleArray } from "../utils/shuffle";
import { episodesMikrahot } from "../data/mikrahotEpisodes";

const BookPage: React.FC = () => {
  const [openEpisode, setOpenEpisode] = useState<number | null>(null);
  const [openQuestions, setOpenQuestions] = useState<number | null>(null);
  const [shuffledQuestions, setShuffledQuestions] = useState<any[] | null>(null);
  const [readEpisodes, setReadEpisodes] = useState<Set<number>>(new Set());

  const currentFile = openEpisode !== null
    ? episodesMikrahot.find(ep => ep.id === openEpisode)?.file
    : null;

  const isPdf = currentFile && currentFile.toLowerCase().endsWith(".pdf");
  const isImage = currentFile && (currentFile.toLowerCase().endsWith(".png") || currentFile.toLowerCase().endsWith(".jpg") || currentFile.toLowerCase().endsWith(".jpeg"));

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

  useEffect(() => {
    const token = localStorage.getItem("token");
    const fromLocal = localStorage.getItem("readEpisodes_mikrahot");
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
        const mik = data?.mikrahot || {};
        const readIds = Object.entries(mik)
          .filter(([, v]: any) => v && v.watched)
          .map(([k]) => Number(k));
        if (readIds.length) {
          setReadEpisodes(new Set(readIds));
          localStorage.setItem("readEpisodes_mikrahot", JSON.stringify(readIds));
        }
      } catch {}
    })();
  }, []);

  const persistLocal = (setObj: Set<number>) => {
    localStorage.setItem("readEpisodes_mikrahot", JSON.stringify(Array.from(setObj)));
  };

  const handleOpenQuestions = (epId: number) => {
    const questions = episodesMikrahot.find(ep => ep.id === epId)?.questions || [];
    setShuffledQuestions(shuffleQuestionOptions(questions));
    setOpenQuestions(epId);
  };

  const markEpisodeRead = (epId: number) => {
    setReadEpisodes(prev => {
      const next = new Set(prev);
      next.add(epId);
      persistLocal(next);
      return next;
    });

    try {
      const token = localStorage.getItem("token");
      if (token) {
        const ep = episodesMikrahot.find(e => e.id === epId);
        if (ep) {
          fetch("/api/booklet-progress", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`
            },
            body: JSON.stringify({
              category: "mikrahot",
              episodeId: ep.id,
              name: ep.title || `פרק ${epId}`,
              watched: true
            })
          }).catch(() => {});
        }
      }
    } catch {}
  };

  return (
    <div style={{ padding: "80px 16px 80px 16px", textAlign: "center" }}>
      <h2>ספר המקראות</h2>
      <div style={{ display: "flex", flexDirection: "column", gap: 16, alignItems: "center" }}>
        {episodesMikrahot.map(ep => (
          <div key={ep.id} style={{ display: "flex", gap: 8, alignItems: "center", width: "100%", maxWidth: 350 }}>
            <button
              style={{
                flex: 1,
                padding: "16px 24px",
                fontSize: "1.2em",
                borderRadius: 8,
                border: "1px solid #8e44ad",
                background: "#f8f8ff",
                color: "#8e44ad",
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
                      border: "1px solid #2980b9",
                      background: "#f8f8ff",
                      color: "#2980b9",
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

      {/* Questions modal */}
      {openQuestions !== null && shuffledQuestions && (
        <QuestionsModal
          questions={shuffledQuestions!}
          episodeId={openQuestions}
          category="mikrahot"
          onClose={() => {
            setOpenQuestions(null);
            setShuffledQuestions(null);
          }}
        />
      )}

      {/* PDF/Image modal */}
      {openEpisode !== null && isPdf && (
        <PdfViewer
          url={currentFile!}
          onClose={() => setOpenEpisode(null)}
        />
      )}

      {openEpisode !== null && isImage && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: "rgba(0,0,0,0.9)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 9999,
            padding: 16
          }}
          onClick={() => setOpenEpisode(null)}
        >
          <img
            src={currentFile!}
            alt="Episode"
            style={{
              maxWidth: "100%",
              maxHeight: "100%",
              objectFit: "contain"
            }}
          />
        </div>
      )}

    {/*  <button
        style={{
          marginTop: 24,
          padding: "12px 24px",
          borderRadius: 8,
          border: "1px solid #c00",
          background: "#fff0f0",
          color: "#c00",
          fontWeight: 600,
          cursor: "pointer"
        }}
        onClick={() => {
          localStorage.removeItem("readEpisodes_mikrahot");
          setReadEpisodes(new Set());
        }}
      >
        אפס קראתי
      </button> */}
    </div>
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