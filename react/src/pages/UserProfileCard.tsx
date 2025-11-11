import React, { useState } from "react";
import ProfileAvatar from "../components/ProfileAvatar";
import type { DocEntry } from "../types";
import addTokenToUrl from "../utils/addTokenToUrl";

// User profile interface
interface UserProfile {
  _id: string;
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
  documents?: { hod?: DocEntry; interview?: DocEntry }; // <-- added
}

// Props for the UserProfileCard component
interface UserProfileCardProps {
  profile: UserProfile;
  onClose?: () => void;   // Optional close handler
  onLogout?: () => void;  // Optional logout handler
}

// UserProfileCard component displays user profile info
const UserProfileCard: React.FC<UserProfileCardProps> = ({ profile, onLogout }) => {
  // State for avatar image URL
  const [avatarUrl, setAvatarUrl] = useState(
    profile.avatar && profile.avatar.data
      ? `/api/profile/avatar/${profile._id}`
      : undefined
  );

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
      // common fields: role (string) or roles (array)
      if (typeof obj.role === "string") return obj.role;
      if (Array.isArray(obj.roles) && obj.roles.length > 0) return obj.roles[0];
      return undefined;
    } catch {
      return undefined;
    }
  };

  const currentUserId = getCurrentUserId();
  const viewerRole = getCurrentUserRole();
  const isOwner = !!currentUserId && currentUserId === profile._id;
  const isViewerSoldier = viewerRole === "soldier";
  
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
    if (!isOwner || !isViewerSoldier) return;
    let mounted = true;
    const token = localStorage.getItem("token");
    setLoadingDocs(true);
    fetch(`/api/soldier/${profile._id}/documents`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {}
    })
      .then(res => {
        if (!res.ok) throw new Error("no-docs");
        return res.json();
      })
      .then(data => {
        if (mounted && data && Object.keys(data).length) setDocs(data);
      })
      .catch(() => {
        // ignore - no docs or not allowed
      })
      .finally(() => { if (mounted) setLoadingDocs(false); });
    return () => { mounted = false; };
  }, [profile._id, isOwner, isViewerSoldier]);
 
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
        // Update avatarUrl to force re-render after upload
        setAvatarUrl(`/api/profile/avatar/${profile._id}?${Date.now()}`);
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
      <ProfileAvatar avatarUrl={avatarUrl} onUpload={handleAvatarUpload} />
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
      <div>קב"א: {profile.kaba || ""}</div>

      {/* Documents: show just titles and links to their PDF (only to the owner with role "soldier") */}
      {isOwner && isViewerSoldier && (
        <div style={{ textAlign: "right", marginTop: 12 }}>
          <div style={{ fontWeight: "bold", marginBottom: 6 }}>קישורי מסמכים</div>
          <div style={{ display: "grid", gap: 6 }}>
            <div>
              <strong>חו"ד:</strong>{" "}
              {docs?.hod?.filename && docs?.hod?.url ? (
                <a
                  href={makeDocUrl(docs.hod.url)}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {docs.hod.filename}
                </a>
              ) : (
                <span style={{ color: "#666" }}>לא הועלה</span>
              )}
            </div>
            <div>
              <strong>ראיון:</strong>{" "}
              {docs?.interview?.filename && docs?.interview?.url ? (
                <a
                  href={makeDocUrl(docs.interview.url)}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {docs.interview.filename}
                </a>
              ) : (
                <span style={{ color: "#666" }}>לא הועלה</span>
              )}
            </div>
          </div>

          {/* show commander notes (שימור / שיפור) to the owner */}
          {(docs.interview as any)?.note && (
            <div style={{ marginTop: 10, background: "#fafafa", padding: 10, borderRadius: 8, textAlign: "right" }}>
              <div style={{ fontWeight: "bold", marginBottom: 6 }}>הערות מפקד</div>
              {(docs.interview as any).note.shimur ? (
                <div style={{ marginBottom: 8 }}>
                  <div style={{ fontWeight: "600" }}>שימור</div>
                  <div style={{ whiteSpace: "pre-wrap" }}>{(docs.interview as any).note.shimur}</div>
                </div>
              ) : null}
              {(docs.interview as any).note.shipur ? (
                <div>
                  <div style={{ fontWeight: "600" }}>שיפור</div>
                  <div style={{ whiteSpace: "pre-wrap" }}>{(docs.interview as any).note.shipur}</div>
                </div>
              ) : null}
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
            if (onLogout) onLogout();
            window.location.reload();
          }}
        >
          התנתקות
        </button>
      )}
    </div>
  );
};

export default UserProfileCard;