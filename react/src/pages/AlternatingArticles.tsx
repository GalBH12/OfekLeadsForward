import { useState, useEffect } from "react";
import "../styles/AlternatingArticles.css";

interface ArticleData {
  _id?: string;
  slot?: number;
  title: string;
  text?: string;
  image?: string;
  link?: string;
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

export default function AlternatingArticles({
  isAdmin = false,
  slot = 0
}: { isAdmin?: boolean; slot?: number }) {
  const [articles, setArticles] = useState<ArticleData[]>([]);
  const [current, setCurrent] = useState(0);
  const [newArticle, setNewArticle] = useState<ArticleData>({ title: "", text: "", image: "", link: "", slot });
  const [showUpload, setShowUpload] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editIdx, setEditIdx] = useState<number | null>(null);
  const [editArticle, setEditArticle] = useState<ArticleData | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  // Load slot-specific articles; if none returned, fall back to defaults
  useEffect(() => {
    let mounted = true;
    fetch(`/api/articles?slot=${slot}`)
      .then(r => r.json())
      .then((data: ArticleData[]) => {
        if (!mounted) return;
        if (Array.isArray(data) && data.length > 0) {
          setArticles(data);
        } else {
          // use defaults when backend has none for this slot
          setArticles(defaultArticles.map(a => ({ ...a, slot })));
        }
      })
      .catch(() => {
        if (!mounted) return;
        setArticles(defaultArticles.map(a => ({ ...a, slot })));
      });
    return () => { mounted = false; };
  }, [slot]);

  // Carousel auto-advance
  useEffect(() => {
    if (!articles.length) return;
    const t = setInterval(() => setCurrent(c => (c + 1) % articles.length), 4000);
    return () => clearInterval(t);
  }, [articles.length]);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    setUploading(true);
    setError(null);
    try {
      const token = localStorage.getItem("token");
      const payload = { ...newArticle, slot };
      const res = await fetch("/api/articles", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        // refresh this slot
        const updated = await fetch(`/api/articles?slot=${slot}`).then(r => r.json());
        setArticles(Array.isArray(updated) && updated.length ? updated : defaultArticles.map(a => ({ ...a, slot })));
        setNewArticle({ title: "", text: "", image: "", link: "", slot });
        setShowUpload(false);
      } else {
        setError("העלאת המאמר נכשלה.");
      }
    } catch {
      setError("שגיאה בהעלאת המאמר.");
    }
    setUploading(false);
  };

  const handleEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editArticle || editIdx === null) return;
    setSavingEdit(true);
    setError(null);
    try {
      const token = localStorage.getItem("token");
      const id = articles[editIdx]?._id;
      let res: Response | undefined;

      if (id) {
        // update existing article
        res = await fetch(`/api/articles/${id}`, {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {})
          },
          body: JSON.stringify({ ...editArticle, slot })
        });
      } else {
        // create new article for this slot
        res = await fetch("/api/articles", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {})
          },
          body: JSON.stringify({ ...editArticle, slot })
        });
      }

      if (res && res.ok) {
        const updated = await fetch(`/api/articles?slot=${slot}`).then(r => r.json());
        setArticles(Array.isArray(updated) && updated.length ? updated : defaultArticles.map(a => ({ ...a, slot })));
        setEditIdx(null);
        setEditArticle(null);
      } else {
        const text = res ? await res.text() : "no response";
        console.error("Save failed:", res?.status, text);
        setError("שמירת המאמר נכשלה");
      }
    } catch (err) {
      console.error("handleEdit error:", err);
      setError("שגיאה בשמירת המאמר");
    } finally {
      setSavingEdit(false);
    }
  };

  const article = articles[current] || null;

  return (
    <div className="card" data-slot={slot}>
      {article ? (
        <div className={`article-row ${current % 2 === 0 ? "normal" : "reverse"}`}>
          <a href={article.link || "#"} target="_blank" rel="noopener noreferrer" className="article-link">
            {article.image ? <img src={article.image} alt={article.title} className="article-img" /> : <div style={{height:160,background:"#eee"}}/>}
            <div className="article-content">
              <h3>{article.title}</h3>
              {article.text && <p>{article.text}</p>}
            </div>
          </a>

          {isAdmin && (
            <div style={{ display: "flex", gap: 8, alignItems: "center", marginLeft: 12 }}>
              <button onClick={() => { setEditIdx(current); setEditArticle(articles[current]); setShowUpload(false); }} style={{ padding: "6px 12px" }}>
                ערוך
              </button>
              <button onClick={() => setShowUpload(s => !s)} style={{ padding: "6px 12px" }}>
                {showUpload ? "סגור העלאה" : "העלאת מאמר חדש"}
              </button>
            </div>
          )}
        </div>
      ) : (
        <div style={{ padding: 20, textAlign: "center" }}>אין כותרות להצגה.</div>
      )}

      <div className="article-dots">
        {articles.map((_, idx) => <span key={idx} onClick={() => setCurrent(idx)} className={`article-dot${idx === current ? " active" : ""}`} />)}
      </div>

      {isAdmin && showUpload && (
        <form onSubmit={handleUpload} style={{ marginTop: 12 }}>
          <input required placeholder="כותרת" value={newArticle.title} onChange={e => setNewArticle(a => ({ ...a, title: e.target.value }))} />
          <input placeholder="טקסט" value={newArticle.text} onChange={e => setNewArticle(a => ({ ...a, text: e.target.value }))} />
          <input required placeholder="קישור לתמונה" value={newArticle.image} onChange={e => setNewArticle(a => ({ ...a, image: e.target.value }))} />
          <input required placeholder="קישור לכתבה" value={newArticle.link} onChange={e => setNewArticle(a => ({ ...a, link: e.target.value }))} />
          <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
            <button type="submit" disabled={uploading}>{uploading ? "מעלה..." : "העלה מאמר"}</button>
            <button type="button" onClick={() => setShowUpload(false)}>ביטול</button>
          </div>
          {error && <div style={{ color: "red" }}>{error}</div>}
        </form>
      )}

      {isAdmin && editArticle && (
        <form onSubmit={handleEdit} style={{ marginTop: 12 }}>
          <input required value={editArticle.title} onChange={e => setEditArticle(a => a ? { ...a, title: e.target.value } : null)} />
          <input value={editArticle.text || ""} onChange={e => setEditArticle(a => a ? { ...a, text: e.target.value } : null)} />
          <input required value={editArticle.image} onChange={e => setEditArticle(a => a ? { ...a, image: e.target.value } : null)} />
          <input required value={editArticle.link} onChange={e => setEditArticle(a => a ? { ...a, link: e.target.value } : null)} />
          <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
            <button type="submit" disabled={savingEdit}>{savingEdit ? "שומר..." : "שמור"}</button>
            <button type="button" onClick={() => { setEditIdx(null); setEditArticle(null); }}>ביטול</button>
          </div>
        </form>
      )}
    </div>
  );
}