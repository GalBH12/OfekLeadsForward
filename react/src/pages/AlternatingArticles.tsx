import { useState, useEffect } from "react";
import "../styles/AlternatingArticles.css";

interface ArticleData {
  _id?: string;
  title: string;
  text: string;
  image: string;
  link: string;
}

const defaultArticles: ArticleData[] = [
  {
    title: "לאור ההתפתחויות - הרמטכל כינס הערכת מצב מיוחדת.",
    text: "",
    image: "https://i.imgur.com/2xZ6s5X.png",
    link: "https://www.idf.il/אתרי-יחידות/יומן-המלחמה/יומן-המלחמה-כל-העדכונים-והתיעודים/"
  },
  {
    title: "אותר תוואי תתק ובתוכו מחרטה לייצור אמלח. תיעוד מבפנים",
    text: "",
    image: "https://i.imgur.com/qAkIi4r.png",
    link: "https://www.idf.il/אתרי-יחידות/יומן-המלחמה/כל-הכתבות/הפצות/אותר-תוואי-תת-ק-ובתוכו-מחרטה-לייצור-אמל-ח-בעיר-עזה/"
  },
  {
    title: "3 מבצעים חטיבתיים, כ-35 אמצעי לחימה מוחרמים ו-60 עצורים",
    text: "",
    image: "https://i.imgur.com/NWxHz9O.png",
    link: "https://www.idf.il/אתרי-יחידות/פיקוד-המרכז/כל-הכתבות/2025/סיכום-פעילות-כוחות-צה-ל-במהלך-השבוע-בפיקוד-המרכז/"
  }
];

export default function AlternatingArticles({ isAdmin = false }: { isAdmin?: boolean }) {
  const [articles, setArticles] = useState<ArticleData[]>(defaultArticles);
  const [current, setCurrent] = useState(0);
  const [newArticle, setNewArticle] = useState<ArticleData>({
    title: "",
    text: "",
    image: "",
    link: ""
  });
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editIdx, setEditIdx] = useState<number | null>(null);
  const [editArticle, setEditArticle] = useState<ArticleData | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  // Fetch articles from backend, fallback to default if none
  useEffect(() => {
    fetch("/api/articles")
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data) && data.length > 0) {
          setArticles(data);
        }
      })
      .catch(() => {
        // If fetch fails, keep defaultArticles
      });
  }, []);

  // Carousel timer
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrent(c => (c + 1) % articles.length);
    }, 4000);
    return () => clearInterval(timer);
  }, [articles.length]);

  // Upload new article
  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    setUploading(true);
    setError(null);
    try {
      const token = localStorage.getItem("token");
      const res = await fetch("/api/articles", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify(newArticle)
      });
      if (res.ok) {
        setNewArticle({ title: "", text: "", image: "", link: "" });
        // Refresh articles from backend after upload
        const updated = await fetch("/api/articles").then(r => r.json());
        setArticles(Array.isArray(updated) && updated.length > 0 ? updated : defaultArticles);
        alert("המאמר נוסף בהצלחה!");
      } else {
        setError("העלאת המאמר נכשלה.");
      }
    } catch {
      setError("שגיאה בהעלאת המאמר.");
    }
    setUploading(false);
  };

  // Edit article
  const handleEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editArticle || editIdx === null || !articles[editIdx]._id) return;
    setSavingEdit(true);
    const token = localStorage.getItem("token");
    const res = await fetch(`/api/articles/${articles[editIdx]._id}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      },
      body: JSON.stringify(editArticle)
    });
    if (res.ok) {
      // Refresh articles from backend after edit
      const updated = await fetch("/api/articles").then(r => r.json());
      setArticles(Array.isArray(updated) && updated.length > 0 ? updated : defaultArticles);
      setEditIdx(null);
      setEditArticle(null);
    }
    setSavingEdit(false);
  };

  return (
    <div className="card">
      <div className={`article-row ${current % 2 === 0 ? "normal" : "reverse"}`}>
        <a
          href={articles[current].link}
          target="_blank"
          rel="noopener noreferrer"
          className="article-link"
        >
          <img src={articles[current].image} alt={articles[current].title} className="article-img" />
          <div className="article-content">
            <h3>{articles[current].title}</h3>
            <p>{articles[current].text}</p>
          </div>
        </a>
        {isAdmin && (
          <button
            style={{ margin: "8px 0" }}
            onClick={() => {
              setEditIdx(current);
              setEditArticle(articles[current]);
            }}
          >
            ערוך
          </button>
        )}
      </div>
      <div className="article-dots">
        {articles.map((_, idx) => (
          <span
            key={idx}
            onClick={() => setCurrent(idx)}
            className={`article-dot${idx === current ? " active" : ""}`}
          />
        ))}
      </div>
      {isAdmin && (
        <form onSubmit={handleUpload} className="article-upload-form" style={{ marginBottom: 16 }}>
          <h4>העלאת מאמר חדש</h4>
          <input
            type="text"
            placeholder="כותרת"
            value={newArticle.title}
            onChange={e => setNewArticle(a => ({ ...a, title: e.target.value }))}
            required
            style={{ marginBottom: 8, width: "100%" }}
          />
          <textarea
            placeholder="טקסט"
            value={newArticle.text}
            onChange={e => setNewArticle(a => ({ ...a, text: e.target.value }))}
            style={{ marginBottom: 8, width: "100%" }}
          />
          <input
            type="text"
            placeholder="קישור לתמונה"
            value={newArticle.image}
            onChange={e => setNewArticle(a => ({ ...a, image: e.target.value }))}
            required
            style={{ marginBottom: 8, width: "100%" }}
          />
          <input
            type="text"
            placeholder="קישור לכתבה"
            value={newArticle.link}
            onChange={e => setNewArticle(a => ({ ...a, link: e.target.value }))}
            required
            style={{ marginBottom: 8, width: "100%" }}
          />
          <button type="submit" disabled={uploading} style={{ padding: "8px 16px" }}>
            {uploading ? "מעלה..." : "העלה מאמר"}
          </button>
          {error && <div style={{ color: "red", marginTop: 8 }}>{error}</div>}
        </form>
      )}
      {isAdmin && editArticle && (
        <form
          onSubmit={handleEdit}
          style={{ margin: "16px 0", background: "#f8f8ff", padding: 12, borderRadius: 8 }}
        >
          <h4>עריכת מאמר</h4>
          <input
            type="text"
            placeholder="כותרת"
            value={editArticle.title}
            onChange={e => setEditArticle(a => a ? { ...a, title: e.target.value } : { title: e.target.value, text: "", image: "", link: "" })}
            required
            style={{ marginBottom: 8, width: "100%" }}
          />
          <textarea
            placeholder="טקסט"
            value={editArticle.text}
            onChange={e => setEditArticle(a => a ? { ...a, text: e.target.value } : { title: "", text: e.target.value, image: "", link: "" })}
            style={{ marginBottom: 8, width: "100%" }}
          />
          <input
            type="text"
            placeholder="קישור לתמונה"
            value={editArticle.image}
            onChange={e => setEditArticle(a => a ? { ...a, image: e.target.value } : { title: "", text: "", image: e.target.value, link: "" })}
            required
            style={{ marginBottom: 8, width: "100%" }}
          />
          <input
            type="text"
            placeholder="קישור לכתבה"
            value={editArticle.link}
            onChange={e => setEditArticle(a => a ? { ...a, link: e.target.value } : { title: "", text: "", image: "", link: e.target.value })}
            required
            style={{ marginBottom: 8, width: "100%" }}
          />
          <button type="submit" disabled={savingEdit} style={{ padding: "8px 16px" }}>
            {savingEdit ? "שומר..." : "שמור"}
          </button>
          <button type="button" onClick={() => { setEditIdx(null); setEditArticle(null); }} style={{ marginLeft: 8 }}>
            ביטול
          </button>
        </form>
      )}
    </div>
  );
}