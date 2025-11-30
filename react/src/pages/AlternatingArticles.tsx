import { useState, useEffect } from "react";
import "../styles/AlternatingArticles.css";

interface ArticleData {
  _id?: string;
  slot?: number | string;
  title: string;
  text?: string;
  image?: string;
  link?: string;
}

export default function AlternatingArticles({
  isAdmin = false,
  isCommander = false,
  slot = 0
}: { isAdmin?: boolean; isCommander?: boolean; slot?: number | string }) {
  const [articles, setArticles] = useState<ArticleData[]>([]);
  const [current, setCurrent] = useState(0);
  const [newArticle, setNewArticle] = useState<ArticleData>({ title: "", text: "", image: "", link: "", slot });
  const [showUpload, setShowUpload] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editIdx, setEditIdx] = useState<number | null>(null);
  const [editArticle, setEditArticle] = useState<ArticleData | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  const canEdit = isAdmin || isCommander;

  useEffect(() => {
    fetch(`/api/articles?slot=${slot}`, {
      headers: { "ngrok-skip-browser-warning": "true" }
    })
      .then((response) => response.json())
      .then((data) => {
        setArticles(Array.isArray(data) && data.length ? data : []);
      })
      .catch(() => setArticles([]));
  }, [slot]);

  useEffect(() => {
    if (!articles.length) return;
    const timer = setInterval(() => setCurrent(prev => (prev + 1) % articles.length), 4000);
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
        res = await fetch(`/api/articles/${id}`, {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {})
          },
          body: JSON.stringify({ ...editArticle, slot })
        });
      } else {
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
        await new Promise(resolve => setTimeout(resolve, 500));
        const updated = await fetch(`/api/articles?slot=${slot}&_t=${Date.now()}`).then(response => response.json());
        setArticles(Array.isArray(updated) && updated.length ? updated : []);
        setEditIdx(null);
        setEditArticle(null);
        setError(null);
      } else {
        const errorData = res ? await res.json() : { error: "Unknown error" };
        setError(errorData.error || "שמירת המאמר נכשלה");
      }
    } catch {
      setError("שגיאה בשמירת המאמר");
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDelete = async () => {
    if (!editArticle || editIdx === null) return;
    if (!window.confirm("האם אתה בטוח שברצונך למחוק את המאמר?")) return;
    try {
      const token = localStorage.getItem("token");
      const id = articles[editIdx]?._id;
      if (!id) {
        setError("לא ניתן למחוק מאמר ללא ID");
        return;
      }
      const res = await fetch(`/api/articles/${id}`, {
        method: "DELETE",
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          "ngrok-skip-browser-warning": "true"
        }
      });
      if (res.ok) {
        const updated = await fetch(`/api/articles?slot=${slot}&_t=${Date.now()}`, {
          headers: { "ngrok-skip-browser-warning": "true" }
        }).then(response => response.json());
        setArticles(Array.isArray(updated) && updated.length ? updated : []);
        setEditIdx(null);
        setEditArticle(null);
        setError(null);
      } else {
        const errorData = await res.json();
        setError(errorData.error || "מחיקת המאמר נכשלה");
      }
    } catch {
      setError("שגיאה במחיקת המאמר");
    }
  };

  const article = articles[current] || null;

  return (
    <div className="card" data-slot={slot}>
      {article ? (
        <div className="article-row vertical">
          <a href={article.link || "#"} target="_blank" rel="noopener noreferrer" className="article-link-vertical">
            {article.image ? (
              <img src={article.image} alt={article.title} className="article-img-vertical" />
            ) : (
              <div className="article-img-vertical" />
            )}
            <div className="article-title-vertical">{article.title}</div>
          </a>
          {canEdit && (
            <div className="article-actions-vertical">
              <button onClick={() => { setEditIdx(current); setEditArticle(articles[current]); setShowUpload(false); }}>
                ערוך
              </button>
              <button onClick={() => setShowUpload(prev => !prev)}>
                {showUpload ? "סגור העלאה" : "העלאת מאמר חדש"}
              </button>
            </div>
          )}
          <div className="article-content-vertical">
            {article.text && <p>{article.text}</p>}
          </div>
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

      {canEdit && showUpload && (
        <form onSubmit={handleUpload} className="edit-form">
          <input required placeholder="כותרת" value={newArticle.title} onChange={event => setNewArticle(prev => ({ ...prev, title: event.target.value }))} />
          <input placeholder="טקסט" value={newArticle.text} onChange={event => setNewArticle(prev => ({ ...prev, text: event.target.value }))} />
          <input required placeholder="קישור לתמונה" value={newArticle.image} onChange={event => setNewArticle(prev => ({ ...prev, image: event.target.value }))} />
          <input required placeholder="קישור לכתבה" value={newArticle.link} onChange={event => setNewArticle(prev => ({ ...prev, link: event.target.value }))} />
          <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
            <button type="submit" disabled={uploading}>{uploading ? "מעלה..." : "העלה מאמר"}</button>
            <button type="button" onClick={() => setShowUpload(false)}>ביטול</button>
          </div>
          {error && <div style={{ color: "red" }}>{error}</div>}
        </form>
      )}

      {editIdx !== null && editArticle && (
        <div className="modal-overlay" onClick={() => { setEditIdx(null); setEditArticle(null); setError(null); }}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h2 style={{ marginBottom: 20, textAlign: 'center' }}>ערוך מאמר</h2>
            {error && <div style={{ color: 'red', marginBottom: 15, padding: 10, backgroundColor: '#fee', borderRadius: 4 }}>{error}</div>}
            <form onSubmit={handleEdit} className="edit-form">
              <label>כותרת:</label>
              <input type="text" value={editArticle.title} onChange={e => setEditArticle({ ...editArticle, title: e.target.value })} required />
              <label>תיאור (אופציונלי):</label>
              <textarea value={editArticle.text} onChange={e => setEditArticle({ ...editArticle, text: e.target.value })} />
              <label>תמונה (URL):</label>
              <input type="url" value={editArticle.image} onChange={e => setEditArticle({ ...editArticle, image: e.target.value })} required />
              <label>קישור (URL):</label>
              <input type="url" value={editArticle.link} onChange={e => setEditArticle({ ...editArticle, link: e.target.value })} required />
              <div style={{ display: 'flex', gap: 10, justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ display: 'flex', gap: 10 }}>
                  <button type="submit" disabled={savingEdit}>
                    {savingEdit ? "שומר..." : "💾 שמור"}
                  </button>
                  <button type="button" onClick={() => { setEditIdx(null); setEditArticle(null); setError(null); }}>
                    ❌ ביטול
                  </button>
                </div>
                <button type="button" className="delete" onClick={handleDelete}>
                  🗑️ מחק
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}