/**
 * BookPage Component
 * -----------------------------------------------------
 * Displays the professional booklet page, allowing users to select episodes and view their content.
 * Supports viewing episodes as PDF or image, marking episodes as read, and answering questions.
 * Integrates onboarding tour for first-time users and exposes a global function to start the tour.
 * Includes a silent map game for interactive learning.
 * Manages local and server state for read episodes and question progress.
 */

import React, { useState, useEffect } from "react";
import PdfViewer from "../components/PdfViewer";
import SilentMapGame from "../components/SilentMapGame";
import QuestionsModal from "../components/QuestionModal";
import { shuffleArray } from "../utils/shuffle";
import { episodesProfessional } from "../data/miktzohiEpisodes";
import OnboardingTour from "../lib/OnboardingTour";

// Extends window for global onboarding function
declare global {
  interface Window {
    onStartTourProfessional?: () => void;
  }
}

type PlacementType = "auto" | "center" | "top" | "bottom" | "left" | "right";

// Steps for the onboarding tour
const steps = [
  {
    target: "h2",
    content: "זהו דף החוברת המקצועית. כאן תוכל לבחור פרק מקצועי.",
    placement: "bottom" as PlacementType
  },
  {
    target: "#episode-btn-1",
    content: "לחץ כאן כדי לצפות בפרק הראשון.",
    placement: "bottom" as PlacementType
  },
  {
    target: "#questions-btn-1",
    content: "לאחר קריאה, לחץ כאן כדי לענות על שאלות.",
    placement: "bottom" as PlacementType
  },
  {
    target: "#read-label-1",
    content: "סמן 'קראתי' כדי לפתוח את השאלות לפרק זה.",
    placement: "bottom" as PlacementType
  },
  {
    target: "#map-game-btn",
    content: "לחץ כאן כדי לשחק במשחק מפה אילמת.",
    placement: "top" as PlacementType
  }
];

const BookPage: React.FC = () => {
  // State for currently open episode (PDF/image modal)
  const [openEpisode, setOpenEpisode] = useState<number | null>(null);
  // State for showing the silent map game
  const [showMapGame, setShowMapGame] = useState(false);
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
    const seen = localStorage.getItem("onboarding_seen_professional");
    if (!seen) {
      setShowTour(true);
      localStorage.setItem("onboarding_seen_professional", "true");
    }
  }, []);

  // Registers global function for starting the onboarding tour (used by Sidebar)
  useEffect(() => {
    window.onStartTourProfessional = () => setShowTour(true);
    return () => {
      if (window.onStartTourProfessional) {
        window.onStartTourProfessional = undefined;
      }
    };
  }, []);

  const episodes = episodesProfessional;

  // Determines current episode file type (PDF or image)
  const currentFile = openEpisode !== null
    ? episodes.find(ep => ep.id === openEpisode)?.file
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

  // Opens questions modal for an episode, shuffling options
  const handleOpenQuestions = (epId: number) => {
    const questions = episodes.find(q => q.id === epId)?.questions || [];
    setShuffledQuestions(shuffleQuestionOptions(questions));
    setOpenQuestions(epId);
  };

  // Loads "read" episodes from server and localStorage
  useEffect(() => {
    const token = localStorage.getItem("token");
    const fromLocal = localStorage.getItem("readEpisodes_miktzohi");
    let localIds: number[] = [];
    if (fromLocal) {
      try {
        const arr = JSON.parse(fromLocal) as number[];
        if (Array.isArray(arr)) {
          localIds = arr.filter((id) => Number.isFinite(Number(id))).map(Number);
          setReadEpisodes(new Set(localIds));
        }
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
        const serverIds = new Set(readIds);
        const pendingIds = localIds.filter((id) => !serverIds.has(id));

        if (pendingIds.length) {
          const syncResults = await Promise.all(pendingIds.map(async (episodeId) => {
            const episode = episodes.find((item) => item.id === episodeId);
            if (!episode) return false;
            const syncResponse = await fetch("/api/booklet-progress", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`,
              },
              body: JSON.stringify({
                category: "professional",
                episodeId,
                title: episode.title || `פרק ${episodeId}`,
                watched: true,
              }),
            });
            return syncResponse.ok;
          }));
          pendingIds.forEach((id, index) => { if (syncResults[index]) serverIds.add(id); });
        }

        setReadEpisodes(new Set([...serverIds, ...localIds]));
        const stillPending = localIds.filter((id) => !serverIds.has(id));
        if (stillPending.length) localStorage.setItem("readEpisodes_miktzohi", JSON.stringify(stillPending));
        else localStorage.removeItem("readEpisodes_miktzohi");
      } catch (syncError) {
        console.error("Failed to synchronize professional booklet progress:", syncError);
      }
    })();
  }, []);

  // Persists read episodes to localStorage
  const persistLocal = (setObj: Set<number>) => {
    localStorage.setItem("readEpisodes_miktzohi", JSON.stringify(Array.from(setObj)));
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
          }).then((response) => {
            if (!response.ok) throw new Error(`Progress save failed: ${response.status}`);
            const pendingRaw = localStorage.getItem("readEpisodes_miktzohi");
            const pending = pendingRaw ? JSON.parse(pendingRaw) as number[] : [];
            const remaining = pending.filter((id) => Number(id) !== epId);
            if (remaining.length) localStorage.setItem("readEpisodes_miktzohi", JSON.stringify(remaining));
            else localStorage.removeItem("readEpisodes_miktzohi");
          }).catch((saveError) => {
            console.error("Failed to save professional booklet progress:", saveError);
          });
        }
      }
    } catch {}
  };

  /**
   * Renders the professional booklet page UI, including episode selection,
   * PDF/image viewer, silent map game, questions modal, and onboarding tour.
   */
  return (
    <>
      <OnboardingTour run={showTour} onFinish={() => setShowTour(false)} steps={steps} />

      <div style={{ padding: "80px 16px 80px 16px", textAlign: "center" }}>
        <h2>חוברת מקצועית</h2>
        <div style={{ display: "flex", flexDirection: "column", gap: 16, alignItems: "center" }}>
          {episodes.map(ep => (
            <div key={ep.id} style={{ display: "flex", gap: 8, alignItems: "center", width: "100%", maxWidth: 350 }}>
              <button
                id={`episode-btn-${ep.id}`}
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
          id="map-game-btn"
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
      </div>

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

      {showMapGame && (
        <SilentMapGame onClose={() => setShowMapGame(false)} />
      )}

      {openQuestions !== null && shuffledQuestions && (
        <QuestionsModal
          questions={shuffledQuestions!}
          episodeId={openQuestions}
          category={"professional"}
          onClose={() => {
            setOpenQuestions(null);
            setShuffledQuestions(null);
          }}
        />
      )}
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
