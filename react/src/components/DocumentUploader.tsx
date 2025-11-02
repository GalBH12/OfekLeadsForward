import { useEffect, useRef, useState } from "react";
import useDocumentUpload from "../hooks/useDocumentUpload";
import { openDocument } from "../utils/openDocument";
import addTokenToUrl from "../utils/addTokenToUrl";
import type { DocumentUploaderProps } from "../types";


export default function DocumentUploader({ soldierId, docs = {}, onUploaded, openViewer }: DocumentUploaderProps) {
  const { upload, uploading } = useDocumentUpload();
  const hodRef = useRef<HTMLInputElement | null>(null);
  const interviewRef = useRef<HTMLInputElement | null>(null);

  // editable names (prefill from docs metadata when present)
  const [names, setNames] = useState<{ hod?: string; interview?: string }>({
    hod: docs.hod?.filename,
    interview: docs.interview?.filename
  });

  // show the name-edit UI only after an upload triggers it (do not auto-open on mount)
  const [showNameEditor, setShowNameEditor] = useState<{ hod?: boolean; interview?: boolean }>({
    hod: false,
    interview: false
  });

  const [savingName, setSavingName] = useState<{ hod?: boolean; interview?: boolean }>({});

  useEffect(() => {
    // keep input names in sync with docs metadata; DO NOT toggle editor visibility here
    setNames({ hod: docs.hod?.filename, interview: docs.interview?.filename });
  }, [docs.hod?.filename, docs.interview?.filename]);

  const handleFile = async (type: "hod" | "interview", file?: File) => {
    if (!file) return;
    try {
      const res = await upload(soldierId, file, type, file.name);
      const urlWithTs = res.url + (res.url.includes("?") ? "&" : "?") + "t=" + Date.now();
      // notify parent
      onUploaded?.(type, { filename: res.filename, url: urlWithTs });

      // open name editor and prefill name so user can immediately change it
      setNames(prev => ({ ...prev, [type]: res.filename }));
      setShowNameEditor(prev => ({ ...prev, [type]: true }));
    } catch (e) {
      console.error("[uploader] upload error", e);
    }
  };

  const saveName = async (type: "hod" | "interview") => {
    const newName = (names as any)[type];
    if (!newName) return;
    setSavingName(prev => ({ ...prev, [type]: true }));
    try {
      const token = localStorage.getItem("token");
      const res = await fetch(`/api/soldier/${soldierId}/documents/${type}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ filename: newName })
      });
      if (!res.ok) {
        const txt = await res.text().catch(() => "");
        throw new Error(`save failed: ${res.status} ${txt}`);
      }
      const data = await res.json(); // expect { filename, url? }
      // update parent with saved metadata (add cache-buster)
      const returnedUrl = data?.url ?? docs[type]?.url ?? `/api/soldier/${soldierId}/documents/${type}`;
      const urlWithTs2 = returnedUrl + (returnedUrl.includes("?") ? "&" : "?") + "t=" + Date.now();
      onUploaded?.(type, { filename: data?.filename ?? newName, url: urlWithTs2 });
      // optionally close editor after save:
      setShowNameEditor(prev => ({ ...prev, [type]: false }));
    } catch (err: any) {
      alert("שגיאה בשמירת השם: " + (err?.message ?? "שגיאה"));
    } finally {
      setSavingName(prev => ({ ...prev, [type]: false }));
    }
  };

  // determine current signed-in user's role (try localStorage user, then token payload)
  const getCurrentUserRole = (): string | undefined => {
    try {
      const raw = localStorage.getItem("user");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.role) return parsed.role;
      }
    } catch {}
    const token = localStorage.getItem("token");
    if (!token) return undefined;
    try {
      const payload = token.split(".")[1];
      const json = decodeURIComponent(
        atob(payload.replace(/-/g, "+").replace(/_/g, "/"))
          .split("")
          .map(c => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
          .join("")
      );
      const obj = JSON.parse(json);
      if (typeof obj.role === "string") return obj.role;
      if (Array.isArray(obj.roles) && obj.roles.length > 0) return obj.roles[0];
      return undefined;
    } catch {
      return undefined;
    }
  };

  const viewerRole = getCurrentUserRole();

  return (
    <div
      style={{
        display: "grid",
        gap: 12,
        marginTop: 12,
        textAlign: "right",
        width: "100%",           // use full available width
        maxWidth: 900,          // constrain so it doesn't become too wide on very large screens
        marginLeft: "auto",
        marginRight: "auto"
      }}
    >
      {/* HOD */}
      <div style={{ border: "1px solid #eee", padding: 10, borderRadius: 8, width: "93%" }}>
        <div style={{ fontWeight: "bold", marginBottom: 6 }}>חו"ד</div>

        {/* upload control / permission line */}
        {viewerRole === "commander" && (
          <div style={{ marginBottom: 6 }}>
            <button onClick={() => hodRef.current?.click()} disabled={uploading.hod}>
              בחר קובץ
            </button>
          </div>
        )}

        {/* filename / editor appears on its own separate line */}
        {showNameEditor.hod ? (
          <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 8 }}>
            <input
              type="text"
              placeholder="שם הקובץ שיופיע בקישור"
              value={names.hod ?? ""}
              onChange={e => setNames(prev => ({ ...prev, hod: e.target.value }))}
              style={{ flex: 1, padding: "6px 8px", borderRadius: 6, border: "1px solid #ccc" }}
            />
            <button
              onClick={() => {
                // close editor immediately when user confirms, then persist in background
                setShowNameEditor(prev => ({ ...prev, hod: false }));
                void saveName("hod");
              }}
              disabled={savingName.hod}
            >
              שמור
            </button>
          </div>
        ) : (
          <div style={{ marginTop: 6, marginBottom: 8 }}>
            {docs.hod?.filename ? (
              viewerRole === "admin" || viewerRole === "commander" ? (
                <a
                  href={docs.hod.url}
                  onClick={(e) => {
                    e.preventDefault();
                    const baseWithToken = addTokenToUrl(docs.hod!.url!);
                    const sep = baseWithToken.includes("?") ? "&" : "?";
                    const url = `${baseWithToken}${sep}t=${Date.now()}`;
                    if (openViewer) {
                      openViewer(url);
                    } else {
                      void openDocument(url, localStorage.getItem("token") || "");
                    }
                  }}
                  style={{ display: "block", color: "#1a73e8" }}
                >
                  {docs.hod.filename}
                </a>
              ) : (
                <div style={{ color: "#444", fontSize: 13 }}>{docs.hod.filename} <span style={{ color: "#999", marginLeft: 8 }}>(זמין למנהלים)</span></div>
              )
            ) : (
              <div style={{ color: "#666" }}>לא הועלה קובץ</div>
            )}
          </div>
        )}

        <input
          ref={hodRef}
          type="file"
          accept="application/pdf"
          style={{ display: "none" }}
          onChange={e => handleFile("hod", e.target.files?.[0] ?? undefined)}
        />
      </div>

      {/* Interview */}
      <div style={{ border: "1px solid #eee", padding: 10, borderRadius: 8, width: "93%" }}>
        <div style={{ fontWeight: "bold", marginBottom: 6 }}>ראיון</div>

        {/* upload control / permission line */}
        {viewerRole === "commander" && (
          <div style={{ marginBottom: 6 }}>
            <button onClick={() => interviewRef.current?.click()} disabled={uploading.interview}>
              בחר קובץ
            </button>
          </div>
        )}

        {/* filename / editor on its own line */}
        {showNameEditor.interview ? (
          <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 8 }}>
            <input
              type="text"
              placeholder="שם הקובץ שיופיע בקישור"
              value={names.interview ?? ""}
              onChange={e => setNames(prev => ({ ...prev, interview: e.target.value }))}
              style={{ flex: 1, padding: "6px 8px", borderRadius: 6, border: "1px solid #ccc" }}
            />
            <button
              onClick={() => {
                // close editor immediately when user confirms, then persist in background
                setShowNameEditor(prev => ({ ...prev, interview: false }));
                void saveName("interview");
              }}
              disabled={savingName.interview}
            >
              שמור
            </button>
            <button onClick={() => { setShowNameEditor(prev => ({ ...prev, interview: false })); setNames(prev => ({ ...prev, interview: docs.interview?.filename })); }}>
              ביטול
            </button>
          </div>
        ) : (
          <div style={{ marginTop: 6, marginBottom: 8 }}>
            {docs.interview?.filename ? (
              viewerRole === "admin" || viewerRole === "commander" ? (
                <a
                  href={docs.interview.url}
                  onClick={(e) => {
                    e.preventDefault();
                    const baseWithToken = addTokenToUrl(docs.interview!.url!);
                    const sep = baseWithToken.includes("?") ? "&" : "?";
                    const url = `${baseWithToken}${sep}t=${Date.now()}`;
                    if (openViewer) {
                      openViewer(url);
                    } else {
                      void openDocument(url, localStorage.getItem("token") || "");
                    }
                  }}
                  style={{ display: "block", color: "#1a73e8" }}
                >
                  {docs.interview.filename}
                </a>
              ) : (
                <div style={{ color: "#444", fontSize: 13 }}>{docs.interview.filename} <span style={{ color: "#999", marginLeft: 8 }}>(זמין למנהלים)</span></div>
              )
            ) : (
              <div style={{ color: "#666" }}>לא הועלה קובץ</div>
            )}
          </div>
        )}

        <input
          ref={interviewRef}
          type="file"
          accept="application/pdf"
          style={{ display: "none" }}
          onChange={e => handleFile("interview", e.target.files?.[0] ?? undefined)}
        />
      </div>
    </div>
  );
}