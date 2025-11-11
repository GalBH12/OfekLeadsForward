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

  // Load slot-specific articles; no client-side defaults
  useEffect(() => {
    fetch(`/api/articles?slot=${slot}`, {
      headers: { "ngrok-skip-browser-warning": "true" }  // 👈 הוסף את זה!
    })
      .then((response) => response.json())
      .then((data) => {
        setArticles(Array.isArray(data) && data.length ? data : []);
      })
      .catch((err) => {
        console.error("Error loading articles:", err);
        setArticles([]);
      });
    return () => { };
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
        // ⭐ המפתח: רענן את הכתבות אחרי עריכה מוצלחת
        // הוסף קצת דיליי כדי לתת לשרת לסיים לעדכן את כל היחידות
        await new Promise(resolve => setTimeout(resolve, 500));
        
        const updated = await fetch(`/api/articles?slot=${slot}&_t=${Date.now()}`).then(response => response.json());
        setArticles(Array.isArray(updated) && updated.length ? updated : []);
        setEditIdx(null);
        setEditArticle(null);
        setError(null);
      } else {
        const errorData = res ? await res.json() : { error: "Unknown error" };
        console.error("Save failed:", res?.status, errorData);
        setError(errorData.error || "שמירת המאמר נכשלה");
      }
    } catch (err) {
      console.error("handleEdit error:", err);
      setError("שגיאה בשמירת המאמר");
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDelete = async () => {
    if (!editArticle || editIdx === null) return;
    
    if (!window.confirm("האם אתה בטוח שברצונך למחוק את המאמר?")) {
      return;
    }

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
        // רענן את הכתבות
        const updated = await fetch(`/api/articles?slot=${slot}&_t=${Date.now()}`, {
          headers: { "ngrok-skip-browser-warning": "true" }
        }).then(response => response.json());
        setArticles(Array.isArray(updated) && updated.length ? updated : []);
        setEditIdx(null);
        setEditArticle(null);
        setError(null);
      } else {
        const errorData = await res.json();
        console.error("Delete failed:", res.status, errorData);
        setError(errorData.error || "מחיקת המאמר נכשלה");
      }
    } catch (err) {
      console.error("handleDelete error:", err);
      setError("שגיאה במחיקת המאמר");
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

          {canEdit && (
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

      {canEdit && showUpload && (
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

      {editIdx !== null && editArticle && (
        <div className="modal-overlay" onClick={() => { setEditIdx(null); setEditArticle(null); setError(null); }}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h2 style={{ marginBottom: 20, textAlign: 'center' }}>ערוך מאמר</h2>
            {error && <div style={{ color: 'red', marginBottom: 15, padding: 10, backgroundColor: '#fee', borderRadius: 4 }}>{error}</div>}
            <form onSubmit={handleEdit} className="edit-form">
              <div style={{ marginBottom: 15 }}>
                <label style={{ display: 'block', marginBottom: 5, fontWeight: 'bold' }}>
                  כותרת:
                </label>
                <input
                  type="text"
                  value={editArticle.title}
                  onChange={(e) => setEditArticle({ ...editArticle, title: e.target.value })}
                  required
                  style={{
                    width: '100%',
                    padding: '10px',
                    fontSize: '14px',
                    border: '1px solid #ccc',
                    borderRadius: '4px',
                    boxSizing: 'border-box'
                  }}
                />
              </div>

              <div style={{ marginBottom: 15 }}>
                <label style={{ display: 'block', marginBottom: 5, fontWeight: 'bold' }}>
                  תיאור (אופציונלי):
                </label>
                <textarea
                  value={editArticle.text}
                  onChange={(e) => setEditArticle({ ...editArticle, text: e.target.value })}
                  style={{
                    width: '100%',
                    padding: '10px',
                    fontSize: '14px',
                    border: '1px solid #ccc',
                    borderRadius: '4px',
                    minHeight: '80px',
                    boxSizing: 'border-box',
                    resize: 'vertical'
                  }}
                />
              </div>

              <div style={{ marginBottom: 15 }}>
                <label style={{ display: 'block', marginBottom: 5, fontWeight: 'bold' }}>
                  תמונה (URL):
                </label>
                <input
                  type="url"
                  value={editArticle.image}
                  onChange={(e) => setEditArticle({ ...editArticle, image: e.target.value })}
                  required
                  style={{
                    width: '100%',
                    padding: '10px',
                    fontSize: '14px',
                    border: '1px solid #ccc',
                    borderRadius: '4px',
                    boxSizing: 'border-box',
                    direction: 'ltr',
                    textAlign: 'left'
                  }}
                  placeholder="https://example.com/image.jpg"
                />
              </div>

              <div style={{ marginBottom: 20 }}>
                <label style={{ display: 'block', marginBottom: 5, fontWeight: 'bold' }}>
                  קישור (URL):
                </label>
                <input
                  type="url"
                  value={editArticle.link}
                  onChange={(e) => setEditArticle({ ...editArticle, link: e.target.value })}
                  required
                  style={{
                    width: '100%',
                    padding: '10px',
                    fontSize: '14px',
                    border: '1px solid #ccc',
                    borderRadius: '4px',
                    boxSizing: 'border-box',
                    direction: 'ltr',
                    textAlign: 'left'
                  }}
                  placeholder="https://www.idf.il/..."
                />
              </div>

              <div style={{ display: 'flex', gap: 10, justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ display: 'flex', gap: 10 }}>
                  <button 
                    type="submit" 
                    disabled={savingEdit}
                    style={{
                      backgroundColor: '#28a745',
                      color: 'white',
                      border: 'none',
                      padding: '10px 24px',
                      borderRadius: '4px',
                      cursor: savingEdit ? 'not-allowed' : 'pointer',
                      fontSize: '14px',
                      fontWeight: 'bold',
                      opacity: savingEdit ? 0.6 : 1
                    }}
                  >
                    {savingEdit ? "שומר..." : "💾 שמור"}
                  </button>
                  <button 
                    type="button" 
                    onClick={() => { setEditIdx(null); setEditArticle(null); setError(null); }}
                    style={{
                      backgroundColor: '#6c757d',
                      color: 'white',
                      border: 'none',
                      padding: '10px 24px',
                      borderRadius: '4px',
                      cursor: 'pointer',
                      fontSize: '14px',
                      fontWeight: 'bold'
                    }}
                  >
                    ❌ ביטול
                  </button>
                </div>
                <button 
                  type="button" 
                  onClick={handleDelete}
                  style={{
                    backgroundColor: '#dc3545',
                    color: 'white',
                    border: 'none',
                    padding: '10px 24px',
                    borderRadius: '4px',
                    cursor: 'pointer',
                    fontSize: '14px',
                    fontWeight: 'bold'
                  }}
                >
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