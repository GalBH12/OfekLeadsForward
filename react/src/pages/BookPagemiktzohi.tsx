import React, { useState } from "react";
import PdfViewer from "../components/PdfViewer";
import SilentMapGame from "../components/SilentMapGame"; // Import the SilentMapGame component

const episodes = [
  {
    id: 1,
    title: "פרק 1: תחקיר",
    file: "/miktzohi_book/פרק 1 - תחקיר.pdf"
  },
  {
    id: 2,
    title: "פרק 2: עזרה ראשונה",
    file: "/miktzohi_book/פרק 2 - עזרה ראשונה.pdf"
  },
  {
    id: 3,
    title: "פרק 3: טופוגרפיה",
    file: "/miktzohi_book/פרק 3 - טופוגרפיה.pdf"
  },
  {
    id: 4,
    title: "פרק 4: קשר",
    file: "/miktzohi_book/פרק 4 - קשר.pdf"
  },
  {
    id: 5,
    title: "פרק 5: נשק",
    file: "/miktzohi_book/פרק 5 - נשק.pdf"
  },
  {
    id: 6,
    title: "פרק 6: מצפן",
    file: "/miktzohi_book/פרק 6 - מצפן.pdf"
  },
  {
    id: 7,
    title: "מפת ארץ ישראל",
    file: "/miktzohi_book/מפת ארץ ישראל.png"
  },
];

const BookPage: React.FC = () => {
  const [openEpisode, setOpenEpisode] = useState<number | null>(null);
  const [showMapGame, setShowMapGame] = useState(false);

  const currentFile = openEpisode !== null
    ? episodes.find(ep => ep.id === openEpisode)?.file
    : null;

  const isPdf = currentFile && currentFile.toLowerCase().endsWith(".pdf");
  const isImage = currentFile && (currentFile.toLowerCase().endsWith(".png") || currentFile.toLowerCase().endsWith(".jpg") || currentFile.toLowerCase().endsWith(".jpeg"));

  return (
    <div style={{ padding: "80px 16px 80px 16px", textAlign: "center" }}>
      <h2>ספר המקראות</h2>
      <div style={{ display: "flex", flexDirection: "column", gap: 16, alignItems: "center" }}>
        {episodes.map(ep => (
          <button
            key={ep.id}
            style={{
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
        ))}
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
            maxWidth: 350
          }}
          onClick={() => setShowMapGame(true)}
        >
          משחק מפה אילמת
        </button>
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
            background: "rgba(0,0,0,0.95)",
            zIndex: 9999,
            display: "flex",
            alignItems: "center",
            justifyContent: "center"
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
          <button
            style={{
              position: "fixed",
              top: 24,
              left: 24,
              background: "#2980b9",
              color: "#fff",
              border: "none",
              borderRadius: 4,
              padding: "8px 16px",
              fontSize: "1.1em",
              cursor: "pointer",
              zIndex: 10000
            }}
            onClick={() => setOpenEpisode(null)}
          >
            סגור
          </button>
        </div>
      )}
      {/* Map game modal */}
      {showMapGame && (
        <SilentMapGame onClose={() => setShowMapGame(false)} />
      )}
    </div>
  );
  
};

export default BookPage;