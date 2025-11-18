import React, { useState } from "react";
import PdfViewer from "../components/PdfViewer";

const episodes = [
  {
    id: 1,
    title: "פרק 1: ישראל תעודת זהות",
    file: "/פרק מספר 1  - ישראל תעודת זהות.pdf"
  }
  // Add more episodes here as needed
];

const BookPage: React.FC = () => {
  const [openEpisode, setOpenEpisode] = useState<number | null>(null);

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
        ))}
      </div>
      {openEpisode !== null && (
        <PdfViewer
          url={episodes.find(ep => ep.id === openEpisode)!.file}
          onClose={() => setOpenEpisode(null)}
          autoFullscreen={true}
        />
      )}
    </div>
  );
};

export default BookPage;