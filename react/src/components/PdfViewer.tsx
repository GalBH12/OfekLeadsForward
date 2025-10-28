import { useEffect, useRef, useState } from "react";

export default function PdfViewer({
  url,
  onClose,
  autoFullscreen = false,
  containerRefProp
}: {
  url: string;
  onClose: () => void;
  autoFullscreen?: boolean;
  containerRefProp?: React.RefObject<HTMLDivElement>;
}) {
  const [src, setSrc] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const internalRef = useRef<HTMLDivElement | null>(null);
  const containerRef = containerRefProp ?? internalRef;
  const [, setFilename] = useState<string | null>(null);

  const appendTokenToUrl = (u: string) => {
    try {
      const token = localStorage.getItem("token");
      if (!token) return u + (u.includes("?") ? "&" : "?") + "t=" + Date.now();
      const sep = u.includes("?") ? "&" : "?";
      return `${u}${sep}token=${encodeURIComponent(token)}&t=${Date.now()}`;
    } catch {
      return u;
    }
  };

  useEffect(() => {
    let cancelled = false;
    let objectUrl: string | null = null;
    setLoading(true);
    setError(null);
    setSrc(null);
    setFilename(null);

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    (async () => {
      try {
        const token = localStorage.getItem("token") ?? "";
        const tryAuthRequest = async (requestUrl: string) =>
          fetch(requestUrl, { headers: { Accept: "application/pdf", ...(token ? { Authorization: `Bearer ${token}` } : {}) } });
        const tryQueryRequest = async (requestUrl: string) => {
          const qUrl = appendTokenToUrl(requestUrl);
          return fetch(qUrl, { headers: { Accept: "application/pdf" } });
        };

        let res = await tryAuthRequest(url);

        if (!res.ok) {
          const ct = (res.headers.get("content-type") || "").toLowerCase();
          let bodyText = "";
          try {
            bodyText = ct.includes("application/json") ? JSON.stringify(await res.json()) : await res.text();
          } catch (e) {
            bodyText = String(e);
          }

          if (token && !/(\?|&)token=/.test(url)) res = await tryQueryRequest(url);
          else throw new Error(bodyText || `Server returned ${res.status}`);
        }

        if (!res.ok) throw new Error(`Server returned ${res.status}`);

        const contentType = (res.headers.get("content-type") || "").toLowerCase();
        if (!contentType.includes("pdf")) {
          const text = await res.text();
          throw new Error("Response is not a PDF: " + (text?.slice ? text.slice(0, 400) : text));
        }

        const cdHeader = res.headers.get("content-disposition") || "";
        const fnameMatch = cdHeader.match(/filename\*?=(?:UTF-8'')?["']?([^;"']+)["']?/i);
        const guessedName = fnameMatch ? decodeURIComponent(fnameMatch[1]) : (url.split("/").pop() || "document.pdf");
        setFilename(guessedName);

        const blob = await res.blob();
        objectUrl = URL.createObjectURL(blob);
        if (!cancelled) setSrc(objectUrl);

        // keep autoFullscreen behavior optional but it may be blocked by browser if not in user gesture
        if (autoFullscreen && !cancelled) {
          setTimeout(() => {
            if (containerRef.current && !document.fullscreenElement) {
              try { (containerRef.current as any).requestFullscreen?.(); } catch { /* ignore */ }
            }
          }, 250);
        }
      } catch (err: any) {
        if (!cancelled) {
          setError(err?.message || "Failed to load document");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      document.body.style.overflow = prevOverflow;
    };
  }, [url, autoFullscreen, containerRef]);

  const downloadUrl = () => appendTokenToUrl(url);

  return (
    <div
      ref={containerRef}
      style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.92)", zIndex: 9999, display: "flex", flexDirection: "column" }}
      onClick={onClose}
    >
      {/* floating close button (no toolbar) */}
      <button
        onClick={(e) => { e.stopPropagation(); onClose(); }}
        aria-label="Close"
        style={{
          position: "absolute",
          top: 10,
          right: 10,
          zIndex: 10001,
          background: "transparent",
          color: "#fff",
          border: "none",
          padding: "8px 10px",
          borderRadius: 6,
          cursor: "pointer",
          boxShadow: "0 2px 6px rgba(0,0,0,0.4)"
        }}
      >
        ✖
      </button>

      <div onClick={(e) => e.stopPropagation()} style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", background: "#000" }}>
        {loading ? (
          <div style={{ color: "#fff", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 12 }}>
            <div style={{ width: 48, height: 48, borderRadius: 24, border: "4px solid rgba(255,255,255,0.12)", borderTopColor: "#fff", animation: "spin 1s linear infinite" }} />
            <div>טוען מסמך...</div>
            <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
          </div>
        ) : error ? (
          <div style={{ color: "#fff", padding: 24, maxWidth: 780, textAlign: "center", margin: "auto" }}>
            <div style={{ fontSize: 20, fontWeight: 700, marginBottom: 8 }}>לא ניתן להציג את הקובץ</div>
            <div style={{ color: "#ddd", marginBottom: 16, whiteSpace: "pre-wrap" }}>{String(error)}</div>
            <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
              <a href={downloadUrl()} target="_blank" rel="noopener noreferrer" download style={{ padding: "12px 18px", background: "#2563EB", color: "#fff", borderRadius: 8, textDecoration: "none" }}>הורד את הקובץ</a>
            </div>
            <div style={{ marginTop: 12, color: "#bbb", fontSize: 13 }}>אם ההורדה לא מתחילה — נסה לפתוח את הקישור בכרטיסיה חדשה.</div>
          </div>
        ) : (
          <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <object
              data={src ?? appendTokenToUrl(url)}
              type="application/pdf"
              aria-label="PDF Viewer"
              style={{ width: "100%", height: "100%", border: "none", background: "#000" }}
            >
              <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <div style={{ color: "#fff", padding: 24, textAlign: "center", maxWidth: 820 }}>
                  <div style={{ fontSize: 20, fontWeight: 700, marginBottom: 10 }}>הצגת ה-PDF אינה נתמכת בדפדפן זה</div>
                  <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
                    <a href={downloadUrl()} target="_blank" rel="noopener noreferrer" download style={{ padding: "12px 18px", background: "#2563EB", color: "#fff", borderRadius: 8, textDecoration: "none" }}>הורד את הקובץ</a>
                  </div>
                </div>
              </div>
            </object>
          </div>
        )}
      </div>
    </div>
  );
}