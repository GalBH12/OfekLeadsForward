import { useEffect, useRef, useState } from "react";
import useDocumentUpload from "../hooks/useDocumentUpload";
import { openDocument } from "../utils/openDocument";
import addTokenToUrl from "../utils/addTokenToUrl";
import type { DocumentUploaderProps, DocEntry } from "../types";
import "../styles/DocumentUploader.css";

export default function DocumentUploader({ soldierId, docs = {}, onUploaded, openViewer }: DocumentUploaderProps) {
  const { upload, uploading } = useDocumentUpload();
  const hodRef = useRef<HTMLInputElement | null>(null);
  const interviewRef = useRef<HTMLInputElement | null>(null);

  const [hodDocs, setHodDocs] = useState<DocEntry[]>([]);
  const [interviewDocs, setInterviewDocs] = useState<DocEntry[]>([]);
  const [editingIndex, setEditingIndex] = useState<{ type: "hod" | "interview"; index: number } | null>(null);
  const [editingName, setEditingName] = useState("");
  const [savingName, setSavingName] = useState(false);

  // Interview notes for commander
  const [interviewShimurInput, setInterviewShimurInput] = useState<string>("");
  const [interviewShipurInput, setInterviewShipurInput] = useState<string>("");
  const [savingInterviewNote, setSavingInterviewNote] = useState(false);
  const [editingNoteIndex, setEditingNoteIndex] = useState<number | null>(null);

  useEffect(() => {
    // Safely extract arrays from docs prop
    const hodArray = Array.isArray(docs?.hod) ? docs.hod : [];
    const interviewArray = Array.isArray(docs?.interview) ? docs.interview : [];
    
    setHodDocs(hodArray);
    setInterviewDocs(interviewArray);
  }, [docs]);

  const getCurrentUserRole = (): string | undefined => {
    try {
      const raw = localStorage.getItem("user");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.role) return parsed.role.toLowerCase();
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
      if (typeof obj.role === "string") return obj.role.toLowerCase();
      if (Array.isArray(obj.roles) && obj.roles.length > 0) return String(obj.roles[0]).toLowerCase();
      return undefined;
    } catch {
      return undefined;
    }
  };

  const viewerRole = getCurrentUserRole();
  const canUpload = viewerRole === "admin" || viewerRole === "commander";

  const handleFile = async (type: "hod" | "interview", file?: File) => {
    if (!file) return;
    try {
      await upload(soldierId, file, type, file.name);
      
      // Refresh documents from server immediately after upload
      await refreshDocuments();
      
      // Clear the file input so the same file can be uploaded again if needed
      if (type === "hod" && hodRef.current) {
        hodRef.current.value = "";
      }
      if (type === "interview" && interviewRef.current) {
        interviewRef.current.value = "";
      }
    } catch (e) {
      console.error("[uploader] upload error", e);
      alert("שגיאה בהעלאת הקובץ");
    }
  };

  const refreshDocuments = async () => {
    try {
      const token = localStorage.getItem("token");
      const res = await fetch(`/api/soldier/${soldierId}/documents`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      if (res.ok) {
        const data = await res.json();
        const hodArray = Array.isArray(data?.hod) ? data.hod : [];
        const interviewArray = Array.isArray(data?.interview) ? data.interview : [];
        
        setHodDocs(hodArray);
        setInterviewDocs(interviewArray);
        
        if (onUploaded) {
          onUploaded("hod", hodArray);
          onUploaded("interview", interviewArray);
        }
      }
    } catch (err) {
      console.error("Failed to refresh documents:", err);
    }
  };

  const deleteDocument = async (type: "hod" | "interview", index: number) => {
    if (!confirm("האם אתה בטוח שברצונך למחוק קובץ זה?")) return;
    
    try {
      const token = localStorage.getItem("token");
      const res = await fetch(`/api/soldier/${soldierId}/documents/${type}/${index}`, {
        method: "DELETE",
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      
      if (!res.ok) throw new Error("Failed to delete");
      
      await refreshDocuments();
    } catch (err) {
      alert("שגיאה במחיקת הקובץ");
    }
  };

  const startEditingName = (type: "hod" | "interview", index: number, currentName: string) => {
    setEditingIndex({ type, index });
    setEditingName(currentName);
  };

  const saveName = async () => {
    if (!editingIndex) return;
    
    setSavingName(true);
    try {
      const token = localStorage.getItem("token");
      const res = await fetch(`/api/soldier/${soldierId}/documents/${editingIndex.type}/${editingIndex.index}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ filename: editingName })
      });
      
      if (!res.ok) throw new Error("Failed to save");
      
      await refreshDocuments();
      setEditingIndex(null);
    } catch (err) {
      alert("שגיאה בשמירת השם");
    } finally {
      setSavingName(false);
    }
  };

  const saveInterviewNote = async (index: number) => {
    if (viewerRole !== "commander" && viewerRole !== "admin") return;
    
    setSavingInterviewNote(true);
    try {
      const token = localStorage.getItem("token");
      const res = await fetch(`/api/soldier/${soldierId}/interview-note/${index}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          shimur: interviewShimurInput,
          shipur: interviewShipurInput
        })
      });
      
      if (!res.ok) throw new Error("Failed to save note");
      
      alert("הערות נשמרו בהצלחה");
      await refreshDocuments();
      setEditingNoteIndex(null);
      setInterviewShimurInput("");
      setInterviewShipurInput("");
    } catch (err) {
      alert("שגיאה בשמירת ההערה");
    } finally {
      setSavingInterviewNote(false);
    }
  };

  const renderDocumentList = (type: "hod" | "interview", docList: DocEntry[]) => {
    // Ensure docList is always an array
    const safeDocList = Array.isArray(docList) ? docList : [];
    
    return (
      <div className="docList">
        {safeDocList.length === 0 ? (
          <div className="noFile">לא הועלו קבצים</div>
        ) : (
          safeDocList.map((doc, index) => (
            <div key={index} className="docItem">
              {editingIndex?.type === type && editingIndex.index === index ? (
                <div className="nameEditorRow">
                  <input
                    type="text"
                    value={editingName}
                    onChange={e => setEditingName(e.target.value)}
                    className="textInput"
                  />
                  <button onClick={saveName} disabled={savingName} className="saveButton">
                    שמור
                  </button>
                  <button onClick={() => setEditingIndex(null)} className="cancelButton">
                    ביטול
                  </button>
                </div>
              ) : (
                <>
                  <div className="docInfo">
                    {viewerRole === "admin" || viewerRole === "commander" ? (
                      <a
                        href={doc.url}
                        onClick={(e) => {
                          e.preventDefault();
                          const baseWithToken = addTokenToUrl(doc.url!);
                          const sep = baseWithToken.includes("?") ? "&" : "?";
                          const url = `${baseWithToken}${sep}t=${Date.now()}`;
                          if (openViewer) {
                            openViewer(url);
                          } else {
                            void openDocument(url, localStorage.getItem("token") || "");
                          }
                        }}
                        className="filenameLink"
                      >
                        {doc.filename}
                      </a>
                    ) : (
                      <div className="filenamePrivate">
                        {doc.filename} <span className="privateTag">(זמין למנהלים)</span>
                      </div>
                    )}
                    <div className="docMeta">
                      {doc.uploadedAt && (
                        <span>הועלה: {new Date(doc.uploadedAt).toLocaleDateString("he-IL")}</span>
                      )}
                    </div>
                  </div>
                  
                  {canUpload && (
                    <div className="docActions">
                      <button
                        onClick={() => startEditingName(type, index, doc.filename || "")}
                        className="editButton"
                        title="ערוך שם"
                      >
                        ✏️
                      </button>
                      <button
                        onClick={() => deleteDocument(type, index)}
                        className="deleteButton"
                        title="מחק"
                      >
                        🗑️
                      </button>
                    </div>
                  )}

                  {/* Interview notes */}
                  {type === "interview" && doc.note && (doc.note.shimur || doc.note.shipur) && (
                    <div className="noteBlock">
                      <div className="noteTitle">הערות מפקד</div>
                      {doc.note.shimur && (
                        <div className="noteSection">
                          <div className="noteHeading">שימור</div>
                          <div className="noteText">{doc.note.shimur}</div>
                        </div>
                      )}
                      {doc.note.shipur && (
                        <div className="noteSection">
                          <div className="noteHeading">שיפור</div>
                          <div className="noteText">{doc.note.shipur}</div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Interview note editor for commander */}
                  {type === "interview" && (viewerRole === "commander" || viewerRole === "admin") && (
                    <>
                      {editingNoteIndex === index ? (
                        <div className="commanderNotes">
                          <div className="notesHeading">ערוך הערות</div>
                          <div className="notesGrid">
                            <div>
                              <div className="fieldHeading">שימור</div>
                              <textarea
                                value={interviewShimurInput}
                                onChange={e => setInterviewShimurInput(e.target.value)}
                                rows={2}
                                className="textarea"
                              />
                            </div>
                            <div>
                              <div className="fieldHeading">שיפור</div>
                              <textarea
                                value={interviewShipurInput}
                                onChange={e => setInterviewShipurInput(e.target.value)}
                                rows={2}
                                className="textarea"
                              />
                            </div>
                            <div className="saveNotesRow">
                              <button onClick={() => saveInterviewNote(index)} disabled={savingInterviewNote}>
                                שמור הערות
                              </button>
                              <button onClick={() => setEditingNoteIndex(null)} className="cancelButton">
                                ביטול
                              </button>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <button
                          onClick={() => {
                            setEditingNoteIndex(index);
                            setInterviewShimurInput(doc.note?.shimur || "");
                            setInterviewShipurInput(doc.note?.shipur || "");
                          }}
                          className="addNoteButton"
                        >
                          {doc.note ? "ערוך הערות" : "הוסף הערות"}
                        </button>
                      )}
                    </>
                  )}
                </>
              )}
            </div>
          ))
        )}
      </div>
    );
  };

  return (
    <div className="uploaderContainer">
      {/* HOD Section */}
      <div className="docSection">
        <div className="docTitle">חו"ד</div>
        
        {canUpload && (
          <div className="uploadButtonContainer">
            <button onClick={() => hodRef.current?.click()} disabled={uploading.hod}>
              {uploading.hod ? "מעלה..." : "הוסף קובץ"}
            </button>
          </div>
        )}

        {renderDocumentList("hod", hodDocs)}

        <input
          ref={hodRef}
          type="file"
          accept="application/pdf"
          className="hiddenFileInput"
          onChange={e => handleFile("hod", e.target.files?.[0])}
        />
      </div>

      {/* Interview Section */}
      <div className="docSection">
        <div className="docTitle">ראיון</div>
        
        {canUpload && (
          <div className="uploadButtonContainer">
            <button onClick={() => interviewRef.current?.click()} disabled={uploading.interview}>
              {uploading.interview ? "מעלה..." : "הוסף קובץ"}
            </button>
          </div>
        )}

        {renderDocumentList("interview", interviewDocs)}

        <input
          ref={interviewRef}
          type="file"
          accept="application/pdf"
          className="hiddenFileInput"
          onChange={e => handleFile("interview", e.target.files?.[0])}
        />
      </div>
    </div>
  );
}