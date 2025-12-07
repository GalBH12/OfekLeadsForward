/**
 * BookPage Component
 * -----------------------------------------------------
 * Displays the Mikrahot book page, allowing users to select episodes and view their content.
 * Supports viewing episodes as PDF or image, marking episodes as read, and answering questions.
 * Integrates onboarding tour for first-time users and exposes a global function to start the tour.
 * Manages local and server state for read episodes and question progress.
 */

import React, { useState, useEffect } from "react";
import PdfViewer from "../components/PdfViewer";
import QuestionsModal from "../components/QuestionModal";
import { shuffleArray } from "../utils/shuffle";
import { episodesMikrahot } from "../data/mikrahotEpisodes";
import OnboardingTour from "../lib/OnboardingTour";

// Steps for the onboarding tour
const steps = [
  {
    target: "h2",
    content: "זהו דף המקראות. כאן תוכל לבחור פרק ולצפות בו.",
    placement: "auto" as const
  },
  {
    target: "#episode-btn-1",
    content: "לחץ כאן כדי לצפות בפרק הראשון.",
    placement: "auto" as const
  },
  {
    target: "#questions-btn-1",
    content: "לאחר קריאה, לחץ כאן כדי לענות על שאלות.",
    placement: "auto" as const
  },
  {
    target: "#read-label-1",
    content: "סמן 'קראתי' כדי לפתוח את השאלות לפרק זה.",
    placement: "auto" as const
  }
];

// Extend window for global onboarding function (optional for TypeScript)
declare global {
  interface Window {
    onStartTourBook?: () => void;
  }
}

const BookPage: React.FC = () => {
  // State for currently open episode (PDF/image modal)
  const [openEpisode, setOpenEpisode] = useState<number | null>(null);
  // State for currently open questions modal
  const [openQuestions, setOpenQuestions] = useState<number | null>(null);
  // State for shuffled questions for the modal
  const [shuffledQuestions, setShuffledQuestions] = useState<any[] | null>(null);
  // State for episodes marked as read
  const [readEpisodes, setReadEpisodes] = useState<Set<number>>(new Set());
  // State for showing the onboarding tour
  const [showTour, setShowTour] = useState(false);

  // Runs onboarding tour automatically on first visit
  useEffect(() => {
    const seen = localStorage.getItem("onboarding_seen_book");
    if (!seen) {
      setShowTour(true);
      localStorage.setItem("onboarding_seen_book", "true");
    }
  }, []);

  // Registers global function for starting the onboarding tour (used by Sidebar)
  useEffect(() => {
    window.onStartTourBook = () => setShowTour(true);
    return () => {
      if (window.onStartTourBook) {
        window.onStartTourBook = undefined;
      }
    };
  }, []);

  // Determines current episode file type (PDF or image)
  const currentFile = openEpisode !== null
    ? episodesMikrahot.find(ep => ep.id === openEpisode)?.file
    : null;

  const isPdf = !!(currentFile && currentFile.toLowerCase().endsWith(".pdf"));
  const isImage = !!(currentFile && (
    currentFile.toLowerCase().endsWith(".png") ||
    currentFile.toLowerCase().endsWith(".jpg") ||
    currentFile.toLowerCase().endsWith(".jpeg")
  ));

  // Prevents background scroll when image modal is open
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

  // Loads "read" episodes from server and localStorage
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

  // Persists read episodes to localStorage
  const persistLocal = (setObj: Set<number>) => {
    localStorage.setItem("readEpisodes_mikrahot", JSON.stringify(Array.from(setObj)));
  };

  // Opens questions modal for an episode, shuffling options
  const handleOpenQuestions = (epId: number) => {
    const questions = episodesMikrahot.find(ep => ep.id === epId)?.questions || [];
    setShuffledQuestions(shuffleQuestionOptions(questions));
    setOpenQuestions(epId);
  };

  // Marks an episode as read, updates local and server state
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

  /**
   * Renders the Mikrahot book page UI, including episode selection,
   * PDF/image viewer, questions modal, and onboarding tour.
   */
  return (
    <>
      <OnboardingTour run={showTour} onFinish={() => setShowTour(false)} steps={steps} />

      <div style={{ padding: "80px 16px 80px 16px", textAlign: "center" }}>
        <h2>ספר המקראות</h2>
        <div style={{ display: "flex", flexDirection: "column", gap: 16, alignItems: "center" }}>
          {episodesMikrahot.map(ep => (
            <div key={ep.id} style={{ display: "flex", gap: 8, alignItems: "center", width: "100%", maxWidth: 350 }}>
              <button
                id={`episode-btn-${ep.id}`}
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
                    id={`questions-btn-${ep.id}`}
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
                    id={`read-label-${ep.id}`}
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
      </div>
    </>
  );
};

export default BookPage;

/**
 * shuffleQuestionOptions Utility Function
 * -----------------------------------------------------
 * Shuffles the options for each question and updates the answer index accordingly.
 * Used to randomize question options for the quiz modal.
 */
function shuffleQuestionOptions(questions: any[]) {
  return questions.map(q => {
    const optionsWithIndex = q.options.map((opt: any, idx: any) => ({
      text: opt,
      originalIndex: idx
    }));
    const shuffled = shuffleArray(optionsWithIndex);
    const newAnswerIndex = shuffled.findIndex((opt: any) => opt.originalIndex === q.answer);
    return {
      ...q,
      options: shuffled.map((opt: any) => opt.text),
      answer: newAnswerIndex
    };
  });
}