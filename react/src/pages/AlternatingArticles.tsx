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

  // Load slot-specific articles; no client-side defaults
  useEffect(() => {
    let mounted = true;
    fetch(`/api/articles?slot=${slot}`)
      .then(response => response.json())
      .then((fetchedData: ArticleData[]) => {
        if (!mounted) return;
        setArticles(Array.isArray(fetchedData) ? fetchedData : []);
      })
      .catch(() => {
        if (!mounted) return;
        setArticles([]);
      });
    return () => { mounted = false; };
  }, [slot]);

  // Carousel auto-advance
  useEffect(() => {
    if (!articles.length) return;
    const timer = setInterval(() => setCurrent(previousCurrentIndex => (previousCurrentIndex + 1) % articles.length), 4000);
    return () => clearInterval(timer);
  }, [articles.length]);

  const handleUpload = async (event: React.FormEvent) => {
    event.preventDefault();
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
        const updated = await fetch(`/api/articles?slot=${slot}`).then(response => response.json());
        setArticles(Array.isArray(updated) && updated.length ? updated : []);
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

  const handleEdit = async (event: React.FormEvent) => {
    event.preventDefault();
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
        const updated = await fetch(`/api/articles?slot=${slot}`).then(response => response.json());
        setArticles(Array.isArray(updated) && updated.length ? updated : []);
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
              <button onClick={() => setShowUpload(previousShow => !previousShow)} style={{ padding: "6px 12px" }}>
                {showUpload ? "סגור העלאה" : "העלאת מאמר חדש"}
              </button>
            </div>
          )}
        </div>
      ) : (
        <div style={{ padding: 20, textAlign: "center" }}>אין כותרות להצגה.</div>
      )}

      <div className="article-dots">
        {articles.map((_articleItem, index) => (
          <span
            key={index}
            onClick={() => setCurrent(index)}
            className={`article-dot${index === current ? " active" : ""}`}
          />
        ))}
      </div>

      {isAdmin && showUpload && (
        <form onSubmit={handleUpload} style={{ marginTop: 12 }}>
          <input required placeholder="כותרת" value={newArticle.title} onChange={event => setNewArticle(previousArticle => ({ ...previousArticle, title: event.target.value }))} />
          <input placeholder="טקסט" value={newArticle.text} onChange={event => setNewArticle(previousArticle => ({ ...previousArticle, text: event.target.value }))} />
          <input required placeholder="קישור לתמונה" value={newArticle.image} onChange={event => setNewArticle(previousArticle => ({ ...previousArticle, image: event.target.value }))} />
          <input required placeholder="קישור לכתבה" value={newArticle.link} onChange={event => setNewArticle(previousArticle => ({ ...previousArticle, link: event.target.value }))} />
          <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
            <button type="submit" disabled={uploading}>{uploading ? "מעלה..." : "העלה מאמר"}</button>
            <button type="button" onClick={() => setShowUpload(false)}>ביטול</button>
          </div>
          {error && <div style={{ color: "red" }}>{error}</div>}
        </form>
      )}

      {isAdmin && editArticle && (
        <form onSubmit={handleEdit} style={{ marginTop: 12 }}>
          <input required value={editArticle.title} onChange={event => setEditArticle(previousEdit => previousEdit ? { ...previousEdit, title: event.target.value } : null)} />
          <input value={editArticle.text || ""} onChange={event => setEditArticle(previousEdit => previousEdit ? { ...previousEdit, text: event.target.value } : null)} />
          <input required value={editArticle.image} onChange={event => setEditArticle(previousEdit => previousEdit ? { ...previousEdit, image: event.target.value } : null)} />
          <input required value={editArticle.link} onChange={event => setEditArticle(previousEdit => previousEdit ? { ...previousEdit, link: event.target.value } : null)} />
          <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
            <button type="submit" disabled={savingEdit}>{savingEdit ? "שומר..." : "שמור"}</button>
            <button type="button" onClick={() => { setEditIdx(null); setEditArticle(null); }}>ביטול</button>
          </div>
        </form>
      )}
    </div>
  );
}