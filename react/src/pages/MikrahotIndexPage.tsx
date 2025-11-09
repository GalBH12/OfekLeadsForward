import { useState } from "react";
import MikrahotGuidePage from "./MikrahotGuidePage";
import MikrahotQuizPage from "./MikrahotQuizPage";
import MikrahotTestsResultsPage from "./MikrahotTestsResultsPage";

export default function MikrahotIndexPage(props?: { onClose?: () => void }) {
  const [started, setStarted] = useState(false);
  const [showResults, setShowResults] = useState(false);

  return (
    <div style={{ direction: "rtl", padding: 12 }}>
      {!started ? (
        <MikrahotGuidePage
          onStart={() => setStarted(true)}
          onClose={() => props?.onClose?.()}
          onOpenResults={() => setShowResults(true)}
        />
      ) : (
        <div>
          <div style={{ maxWidth: 1200, margin: "12px auto 18px", display: "flex", justifyContent: "flex-end", gap: 8 }}>
            <button className="btn" onClick={() => setShowResults(true)}>תוצאות</button>
            <button className="btn" onClick={() => setStarted(false)}>חזור למדריך</button>
          </div>

          <MikrahotQuizPage
            onOpenResults={() => setShowResults(true)}
            onClose={() => {
              // close the quiz and exit the entire mikrahot flow (parent overlay)
              setStarted(false);
              props?.onClose?.();
            }}
          />
        </div>
      )}

      {showResults && (
        <div style={{
          position: "fixed", inset: 0, background: "rgba(0,0,0,0.35)", display: "flex",
          alignItems: "center", justifyContent: "center", zIndex: 9999
        }}>
          <div style={{ width: 920, maxWidth: "94vw", maxHeight: "92vh", overflow: "auto", background: "#f6f8fb", padding: 12, borderRadius: 12 }}>
            <MikrahotTestsResultsPage
              showOnlyMine={true}
              onClose={() => setShowResults(false)}
            />
          </div>
        </div>
      )}
    </div>
  );
}