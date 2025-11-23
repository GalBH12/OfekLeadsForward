import { useCallback, useState } from "react";
import ProfessionalGuidePage from "./ProfessionalGuidePage";
import ProfessionalQuizImpl from "./ProfessionalQuizPage";
import ProfessionalTestsResultsPage from "./ProfessionalTestsResultsPage";
import styles from "../styles/ProfessionalQuiz.module.css";

export default function ProfessionalIndexPage(props: { onClose?: () => void }) {
  const [showGuide, setShowGuide] = useState(true);
  const [showResults, setShowResults] = useState(false);

  const handleStart = useCallback(() => {
    try { localStorage.setItem("professional_quiz_open", "1"); } catch {}
    setShowGuide(false);
  }, []);

  const handleCancel = useCallback(() => {
    try { localStorage.removeItem("professional_quiz_open"); } catch {}
    props.onClose?.();
  }, [props]);

  const handleOpenResults = useCallback(() => setShowResults(true), []);
  const handleCloseResults = useCallback(() => setShowResults(false), []);

  return (
    <div className={styles.overlay}>
      {showGuide ? (
        <ProfessionalGuidePage
          onStart={handleStart}
          onClose={handleCancel}
          onOpenResults={handleOpenResults}
        />
      ) : (
        <ProfessionalQuizImpl onClose={props.onClose} />
      )}
      {showResults && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 300000,
            background: "rgba(0,0,0,0.6)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 20,
          }}
        >
          <div style={{ width: "min(1100px,96%)", maxHeight: "90vh", overflow: "auto", background: "#fff", borderRadius: 10 }}>
            <ProfessionalTestsResultsPage showOnlyMine={true} onClose={handleCloseResults} />
          </div>
        </div>
      )}
    </div>
  );
}