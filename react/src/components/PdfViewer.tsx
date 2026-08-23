/**
 * PdfViewer Component
 * -----------------------------------------------------
 * Displays a PDF document in a modal overlay.
 * Handles secure fetching of PDF files with authentication tokens.
 * Supports loading state, error handling, and fallback download links.
 * Optionally supports auto fullscreen and external container refs.
 */

import { useEffect, useRef, useState } from "react";
import { openDocument } from "../utils/openDocument";
import "../styles/PdfViewer.css";

/**
 * Props for PdfViewer:
 * - url: The URL of the PDF document to display.
 * - onClose: Callback to close the viewer.
 * - autoFullscreen: Optional flag to request fullscreen mode.
 * - containerRefProp: Optional external ref for the container div.
 */
interface PdfViewerProps {
  url: string;
  onClose: () => void;
  autoFullscreen?: boolean;
  containerRefProp?: React.RefObject<HTMLDivElement>;
}

/**
 * Main PdfViewer component.
 * Handles loading, error, and display states for the PDF document.
 * Fetches the PDF securely, manages object URLs, and cleans up resources.
 */
export default function PdfViewer({
  url,
  onClose,
  autoFullscreen = false,
  containerRefProp,
}: PdfViewerProps) {
  const [src, setSrc] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const internalRef = useRef<HTMLDivElement | null>(null);
  const containerRef = containerRefProp ?? internalRef;
  const [, setFilename] = useState<string | null>(null);

  /**
   * Effect to fetch the PDF document when the URL changes.
   * Handles authentication, error states, and resource cleanup.
   * Locks body scroll while the viewer is open.
   */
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
          fetch(requestUrl, {
            headers: {
              Accept: "application/pdf",
              ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
          });

        const res = await tryAuthRequest(url);

        if (!res.ok) {
          const ct = (res.headers.get("content-type") || "").toLowerCase();
          let bodyText = "";
          try {
            bodyText = ct.includes("application/json")
              ? JSON.stringify(await res.json())
              : await res.text();
          } catch (e) {
            bodyText = String(e);
          }

          throw new Error(bodyText || `Server returned ${res.status}`);
        }

        if (!res.ok) throw new Error(`Server returned ${res.status}`);

        const contentType = (res.headers.get("content-type") || "").toLowerCase();
        if (!contentType.includes("pdf")) {
          const text = await res.text();
          throw new Error(
            "Response is not a PDF: " +
              (text?.slice ? text.slice(0, 400) : text),
          );
        }

        const cdHeader = res.headers.get("content-disposition") || "";
        const fnameMatch = cdHeader.match(
          /filename\*?=(?:UTF-8'')?["']?([^;"']+)["']?/i,
        );
        const guessedName = fnameMatch
          ? decodeURIComponent(fnameMatch[1])
          : url.split("/").pop() || "document.pdf";
        setFilename(guessedName);

        const blob = await res.blob();
        objectUrl = URL.createObjectURL(blob);
        if (!cancelled) setSrc(objectUrl);

        // autoFullscreen is optional; some browsers require user gesture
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

  const downloadSecurely = () => void openDocument(url, localStorage.getItem("token") || "");

  /**
   * Renders the PDF viewer UI, including loading spinner, error message,
   * fallback download link, and embedded PDF object.
   */
  return (
    <div ref={containerRef} className="pdfOverlay" onClick={onClose}>
      {/* Floating close button */}
      <button
        onClick={(e) => {
          e.stopPropagation();
          onClose();
        }}
        aria-label="Close"
        className="pdfClose"
      >
        ✖
      </button>

      <div onClick={(e) => e.stopPropagation()} className="pdfInner">
        {loading ? (
          <div className="pdfLoader">
            <div className="pdfSpinner" />
            <div>טוען מסמך...</div>
          </div>
        ) : error ? (
          <div className="pdfError">
            <div className="pdfErrorTitle">לא ניתן להציג את הקובץ</div>
            <div className="pdfErrorText">{String(error)}</div>
            <div className="pdfErrorActions">
              <button
                type="button"
                onClick={downloadSecurely}
                className="pdfDownloadBtn"
              >
                הורד את הקובץ
              </button>
            </div>
            <div className="pdfNote">
              אם ההורדה לא מתחילה - נסה לפתוח את הקישור בכרטיסיה חדשה
            </div>
          </div>
        ) : (
          <div className="pdfObjectWrap">
            <object
              data={src ?? undefined}
              type="application/pdf"
              aria-label="PDF Viewer"
              className="pdfObject"
            >
              <div className="pdfFallback">
                <div className="pdfFallbackInner">
                  <div className="pdfFallbackTitle">
                    הצגת PDF לא נתמחת בדפדפן הזה
                  </div>
                  <div className="pdfFallbackActions">
                    <button
                      type="button"
                      onClick={downloadSecurely}
                      className="pdfDownloadBtn"
                    >
                      הורד את הקובץ
                    </button>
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
