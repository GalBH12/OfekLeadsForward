/**
 * MikrahotIndexPage Component
 * -----------------------------------------------------
 * Main entry page for the Mikrahot quiz flow.
 * Displays the guide and instructions before starting the quiz.
 * Handles quiz start, results viewing, and returning to the guide.
 * Manages local state for quiz progress and results modal visibility.
 * Integrates MikrahotGuidePage, MikrahotQuizPage, and MikrahotTestsResultsPage components.
 */

import { useCallback, useState } from "react";
import MikrahotGuidePage from "./MikrahotGuidePage";
import MikrahotQuizPage from "./MikrahotQuizPage";
import MikrahotTestsResultsPage from "./MikrahotTestsResultsPage";
import styles from "../styles/ProfessionalQuiz.module.css";

export default function MikrahotIndexPage(props: { onClose?: () => void }) {
  const [showGuide, setShowGuide] = useState(true);
  const [showResults, setShowResults] = useState(false);

  const handleStart = useCallback(() => setShowGuide(false), []);
  const handleCancel = useCallback(() => props.onClose?.(), [props]);
  const handleOpenResults = useCallback(() => setShowResults(true), []);
  const handleCloseResults = useCallback(() => setShowResults(false), []);

  /**
   * Renders the Mikrahot quiz flow UI, including guide, quiz, and results modal.
   * Handles navigation between guide, quiz, and results.
   */
  return (
    <div className={styles.overlay}>
      {showGuide ? (
        <MikrahotGuidePage
          onStart={handleStart}
          onClose={handleCancel}
          onOpenResults={handleOpenResults}
        />
      ) : (
        <MikrahotQuizPage onOpenResults={handleOpenResults} onClose={props.onClose} />
      )}

      {showResults && (
        <div style={{
          position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", display: "flex",
          alignItems: "center", justifyContent: "center", zIndex: 300000, padding: 20
        }}>
          <div style={{ width: "min(1100px,96%)", maxHeight: "90vh", overflow: "auto", background: "#fff", borderRadius: 10 }}>
            <MikrahotTestsResultsPage
              showOnlyMine={true}
              onClose={handleCloseResults}
            />
          </div>
        </div>
      )}
    </div>
  );
}
