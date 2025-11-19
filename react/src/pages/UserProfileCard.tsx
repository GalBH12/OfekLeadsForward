import React, { useEffect, useState } from "react";
import ProfileAvatar from "../components/ProfileAvatar";
import PdfViewer from "../components/PdfViewer";
import type { DocEntry } from "../types";
import addTokenToUrl from "../utils/addTokenToUrl";

// User profile interface
interface UserProfile {
  _id?: string;      // 👈 עשה אופציונלי
  userId?: string;   // 👈 הוסף userId
  displayName: string;
  email: string;
  avatar?: {
    data?: any;
    contentType?: string;
  };
  unitId?: string;
  rank?: string;
  serviceYears?: number;
  kaba?: number;
  gender?: string;
  stats?: any;
  documents?: { hod?: DocEntry; interview?: DocEntry };
}

// Props for the UserProfileCard component
interface UserProfileCardProps {
  profile: UserProfile;
  onClose?: () => void;   // Optional close handler
  onLogout?: () => void;  // Optional logout handler
}

// UserProfileCard component displays user profile info
const UserProfileCard: React.FC<UserProfileCardProps> = ({ profile, onLogout }) => {
  const profileId = profile._id || profile.userId;
  const publicUrl = profileId ? `/api/profile/avatar/${profileId}` : undefined;
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [, setHasError] = useState(false);
  const [refreshAvatar, setRefreshAvatar] = useState(0);

  // Fetch avatar with token if available
  useEffect(() => {
    let obj: string | null = null;
    let cancelled = false;
    setBlobUrl(null);
    setHasError(false);

    if (!profileId) return;

    const token = localStorage.getItem("token");
    if (token) {
      (async () => {
        try {
          const res = await fetch(`/api/profile/avatar/${profileId}`, {
            headers: { Authorization: `Bearer ${token}` }
          });
          if (!res.ok) {
            setHasError(true);
            return;
          }
          const contentType = (res.headers.get("content-type") || "").toLowerCase();
          if (!contentType.startsWith("image/")) {
            setHasError(true);
            return;
          }
          const blob = await res.blob();
          obj = URL.createObjectURL(blob);
          if (!cancelled) setBlobUrl(obj);
        } catch (e) {
          setHasError(true);
        }
      })();
    }
    return () => {
      cancelled = true;
      if (obj) URL.revokeObjectURL(obj);
    };
  }, [profileId, refreshAvatar]);

  const src = blobUrl ?? publicUrl;

  const [pdfUrl, setPdfUrl] = useState<string | null>(null);

  // determine current signed-in user's id (try localStorage user, then token payload)
  const getCurrentUserId = (): string | undefined => {
    try {
      const raw = localStorage.getItem("user");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && (parsed._id || parsed.id)) return parsed._id ?? parsed.id;
      }
    } catch {}
    const token = localStorage.getItem("token");
    if (!token) return undefined;
    try {
      const payload = token.split(".")[1];
      const json = decodeURIComponent(
        atob(payload.replace(/-/g, "+").replace(/_/g, "/"))
          .split("")
          .map(char => "%" + ("00" + char.charCodeAt(0).toString(16)).slice(-2))
          .join("")
      );
      const obj = JSON.parse(json);
      return obj._id ?? obj.sub ?? obj.id ?? obj.userId;
    } catch {
      return undefined;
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
          .map(char => "%" + ("00" + char.charCodeAt(0).toString(16)).slice(-2))
          .join("")
      );
      const obj = JSON.parse(json);
      return obj.role;
    } catch {
      return undefined;
    }
  };

  const currentUserId = getCurrentUserId();
  const currentUserRole = getCurrentUserRole();
  const isOwner = !!currentUserId && currentUserId === profileId;
  
  // 👇 Check if user is admin or commander
  const isAdminOrCommander = currentUserRole === "admin" || currentUserRole === "commander";

  const makeDocUrl = (url?: string) => {
    if (!url) return undefined;
    const withToken = addTokenToUrl(url);
    const sep = withToken.includes("?") ? "&" : "?";
    return `${withToken}${sep}t=${Date.now()}`;
  };

  // local docs state — start from profile.documents if present, otherwise empty
  const [docs, setDocs] = useState<{ hod?: DocEntry; interview?: DocEntry }>(profile.documents || {});
  const [loadingDocs, setLoadingDocs] = useState(false);

  // Fetch documents metadata for owner (soldier) when viewing their own profile
  React.useEffect(() => {
    // 👇 Don't fetch documents if user is admin or commander
    if (!isOwner || isAdminOrCommander) {
      return;
    }
    
    if (!profileId) {
      return;
    }
    
    setLoadingDocs(true);
    const token = localStorage.getItem("token");
    
    fetch(`/api/soldier/${profileId}/documents`, {
      headers: {
        Authorization: `Bearer ${token}`,
        "ngrok-skip-browser-warning": "true"
      }
    })
      .then((res) => {
        if (!res.ok) {
          return res.text().then(text => {
            console.error("❌ Error response:", text);
            return null;
          });
        }
        return res.json();
      })
      .then((data) => {
        if (data) {
          setDocs(data);
        }
      })
      .catch((err) => console.error("❌ Fetch error:", err))
      .finally(() => {
        setLoadingDocs(false);
      });
  }, [profileId, isOwner, isAdminOrCommander]);

  // Handles avatar image upload
  const handleAvatarUpload = (file: File) => {
    const formData = new FormData();
    formData.append("avatar", file);

    fetch("/api/profile/avatar", {
      method: "POST",
      body: formData,
      headers: {
        Authorization: `Bearer ${localStorage.getItem("token")}`
      }
    })
      .then(res => res.json())
      .then(() => {
        setRefreshAvatar(x => x + 1); // 👈 trigger re-fetch
      });
  };

  // Safely access testTaken with default value
  const testCount = profile.stats?.testTaken || 0;

  return (
    <div
      style={{
        maxWidth: 500,
        margin: "40px auto",
        background: "#fff",
        color: "#222",
        borderRadius: 16,
        boxShadow: "0 2px 16px #0002",
        padding: 32,
        textAlign: "center",
        position: "relative",
        minHeight: "70vh"
      }}
    >

      {loadingDocs && (
        <div style={{
          position: "fixed",
          inset: 0,
          background: "rgba(255,255,255,0.9)",
          zIndex: 9999,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          direction: "rtl"
        }}>
          <div style={{ textAlign: "center" }}>
            <div style={{ fontSize: 20, marginBottom: 12 }}>טוען מסמכים...</div>
            <div style={{ width: 48, height: 48, borderRadius: 24, border: "4px solid #eee", borderTopColor: "#3498db", animation: "spin 1s linear infinite", margin: "0 auto" }} />
            <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
          </div>
        </div>
      )}
      {/* User display name */}
      <h2 style={{ marginBottom: 8 }}>{profile.displayName}</h2>
      {/* Avatar component */}
      <ProfileAvatar avatarUrl={src} onUpload={handleAvatarUpload} />
      {/* User email */}
      <div>{profile.email}</div>
      {/* Unit ID */}
      <div>מסגרת: {profile.unitId}</div>
      {/* Gender */}
      <div>מגדר: {profile.gender}</div>
      {/* Number of tests taken */}
      <div>כמות מבחנים: {testCount}</div>
      {/* Rank */}
      <div>דרגה: {profile.rank || ""}</div>
      {/* Service years */}
      <div>שנות שירות: {profile.serviceYears || ""}</div>
      {/* Kaba score */}
      <div>מדד תכנוני: {profile.kaba || ""}</div>

      {/* Documents section - show only to soldiers (not admin/commander) */}
      {isOwner && !isAdminOrCommander && (
        <div style={{ 
          marginTop: 20, 
          textAlign: "right",
          borderTop: "1px solid #eee",
          paddingTop: 16
        }}>
          <div style={{ fontWeight: "bold", marginBottom: 12, fontSize: 16 }}>📄 מסמכים</div>
          
          {/* HOD - array */}
          <div style={{ marginBottom: 16 }}>
            <strong style={{ display: "block", marginBottom: 8 }}>חו"ד:</strong>
            {Array.isArray(docs?.hod) && docs.hod.length > 0 ? (
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                {docs.hod.map((doc: any, idx: number) => (
                  <div key={idx} style={{ 
                    display: "flex", 
                    alignItems: "center", 
                    gap: 8,
                    padding: 8,
                    background: "#f9f9f9",
                    borderRadius: 6,
                    border: "1px solid #e0e0e0"
                  }}>
                    <span style={{ fontSize: 18 }}>📄</span>
                    <button
                      type="button"
                      onClick={() => setPdfUrl(makeDocUrl(doc.url) ?? null)}
                      style={{
                        color: "#1976d2",
                        textDecoration: "underline",
                        background: "none",
                        border: "none",
                        cursor: "pointer",
                        flex: 1,
                        textAlign: "right",
                        font: "inherit",
                        padding: 0
                      }}
                    >
                      {doc.filename}
                    </button>
                    {doc.uploadedAt && (
                      <span style={{ fontSize: 12, color: "#666" }}>
                        {new Date(doc.uploadedAt).toLocaleDateString("he-IL")}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ color: "#999", fontSize: 14 }}>לא הועלו קבצים</div>
            )}
          </div>
          
          {/* Interview - array */}
          <div style={{ marginBottom: 16 }}>
            <strong style={{ display: "block", marginBottom: 8 }}>ראיון שימור:</strong>
            {Array.isArray(docs?.interview) && docs.interview.length > 0 ? (
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                {docs.interview.map((doc: any, idx: number) => (
                  <div key={idx} style={{ 
                    display: "flex", 
                    alignItems: "center", 
                    gap: 8,
                    padding: 8,
                    background: "#f9f9f9",
                    borderRadius: 6,
                    border: "1px solid #e0e0e0"
                  }}>
                    <span style={{ fontSize: 18 }}>📄</span>
                    <button
                      type="button"
                      onClick={() => setPdfUrl(makeDocUrl(doc.url) ?? null)}
                      style={{
                        color: "#1976d2",
                        textDecoration: "underline",
                        background: "none",
                        border: "none",
                        cursor: "pointer",
                        flex: 1,
                        textAlign: "right",
                        font: "inherit",
                        padding: 0
                      }}
                    >
                      {doc.filename}
                    </button>
                    {doc.uploadedAt && (
                      <span style={{ fontSize: 12, color: "#666" }}>
                        {new Date(doc.uploadedAt).toLocaleDateString("he-IL")}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ color: "#999", fontSize: 14 }}>לא הועלו קבצים</div>
            )}
          </div>

          {/* Commander notes (shimur/shipur) */}
          {Array.isArray(docs?.interview) && docs.interview.some((d: any) => d.note?.shimur || d.note?.shipur) && (
            <div style={{ 
              marginTop: 16, 
              background: "#f0f8ff", 
              padding: 12, 
              borderRadius: 8,
              border: "1px solid #cce7ff"
            }}>
              <div style={{ fontWeight: "bold", marginBottom: 10, fontSize: 15 }}>💬 הערות מפקד</div>
              
              {(docs.interview || []).map((doc: any, idx: number, arr: any[]) => (
                doc.note && (doc.note.shimur || doc.note.shipur) && (
                  <div key={idx} style={{ marginBottom: 12, paddingBottom: 12, borderBottom: idx < arr.length - 1 ? "1px dashed #ddd" : "none" }}>
                    <div style={{ fontSize: 13, color: "#666", marginBottom: 8 }}>
                      מסמך: {doc.filename}
                    </div>
                    
                    {doc.note.shimur && (
                      <div style={{ marginBottom: 8 }}>
                        <strong style={{ color: "#28a745", display: "block", marginBottom: 4 }}>✅ שימור:</strong>
                        <div style={{ 
                          whiteSpace: "pre-wrap",
                          fontSize: 14,
                          lineHeight: 1.5,
                          background: "white",
                          padding: 8,
                          borderRadius: 4,
                          border: "1px solid #d4edda"
                        }}>
                          {doc.note.shimur}
                        </div>
                      </div>
                    )}
                    
                    {doc.note.shipur && (
                      <div>
                        <strong style={{ color: "#dc3545", display: "block", marginBottom: 4 }}>🔧 שיפור:</strong>
                        <div style={{ 
                          whiteSpace: "pre-wrap",
                          fontSize: 14,
                          lineHeight: 1.5,
                          background: "white",
                          padding: 8,
                          borderRadius: 4,
                          border: "1px solid #f8d7da"
                        }}>
                          {doc.note.shipur}
                        </div>
                      </div>
                    )}
                  </div>
                )
              ))}
            </div>
          )}
        </div>
      )}

      {/* Logout button */}
      {onLogout && (
        <button
          style={{
            marginTop: 32,
            background: "#e53e3e",
            color: "#fff",
            border: "none",
            borderRadius: 6,
            padding: "10px 24px",
            cursor: "pointer"
          }}
          onClick={() => {
            localStorage.removeItem("token");
            localStorage.removeItem("user"); // הוסף שורה זו!
            if (onLogout) onLogout();
            window.location.reload();
          }}
        >
          התנתקות
        </button>
      )}

      {pdfUrl && (
        <PdfViewer
          url={pdfUrl}
          onClose={() => setPdfUrl(null)}
        />
      )}
    </div>
  );
};

export default UserProfileCard;