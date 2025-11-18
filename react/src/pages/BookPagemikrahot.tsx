import React, { useState } from "react";
import PdfViewer from "../components/PdfViewer"; // הוסף את הייבוא

const episodes = [
  {
    id: 1,
    title: "פרק 1: ישראל תעודת זהות",
    file: "/mikrahot_book/פרק מספר 1  - ישראל תעודת זהות.pdf"
  },
  {
    id: 2,
    title: "פרק 2 - הפסיפס הישראלי",
    file: "/mikrahot_book/פרק מספר 2 - הפסיפס הישראלי.pdf"
  },
  {
    id: 3,
    title: "פרק 3 - תולדות עם ישראל",
    file: "/mikrahot_book/פרק מספר 3 - תולדות עם ישראל.pdf"
  },
  {
    id: 4,
    title: "פרק 4 - ימי השואה",
    file: "/mikrahot_book/פרק מספר 4 - ימי השואה.pdf"
  },
  {
    id: 5,
    title: "פרק 5 - בדרך לעצמאות",
    file: "/mikrahot_book/פרק מספר 5 - בדרך לעצמאות.pdf"
  },
  {
    id: 6,
    title: "פרק 6 - סיפורה של מולדת",
    file: "/mikrahot_book/פרק מספר 6 - סיפורה של מולדת.pdf"
  },
  {
    id: 7,
    title: "פרק 7 - ביטחון ישראל",
    file: "/mikrahot_book/פרק מספר 7 - ביטחון ישראל.pdf"
  },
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
        />
      )}
    </div>
  );
};

export default BookPage;