import React, { useEffect, useState } from "react";
import ProfileAvatar from "../components/ProfileAvatar";
import PdfViewer from "../components/PdfViewer";
import type { DocEntry } from "../types";
import addTokenToUrl from "../utils/addTokenToUrl";
import "../styles/UserProfileCard.css";

// User profile interface
interface UserProfile {
  _id?: string;      // 👈 אופציונלי
  userId?: string;   // 👈 userId מהשרת / טוקן
  displayName: string;
  email: string;
  avatar?: {
    base64?: string;
    contentType?: string;
    dataUrl?: string; // 👈 מגיע מ-buildAvatarPayload בשרת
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

  // 👇 ניהול ה־URL של האווטאר לפי מה שהשרת מחזיר (dataUrl)
  const [avatarUrl, setAvatarUrl] = useState<string | undefined>(
    (profile as any).avatar?.dataUrl
  );

  useEffect(() => {
    // בכל פעם שה־profile משתנה (לדוגמה אחרי /api/me) נעדכן את האווטאר
    setAvatarUrl((profile as any).avatar?.dataUrl);
  }, [profile]);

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
          .map((char) => "%" + ("00" + char.charCodeAt(0).toString(16)).slice(-2))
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
          .map((char) => "%" + ("00" + char.charCodeAt(0).toString(16)).slice(-2))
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
  const isAdminOrCommander =
    currentUserRole === "admin" || currentUserRole === "commander";

  const makeDocUrl = (url?: string) => {
    if (!url) return undefined;
    const withToken = addTokenToUrl(url);
    const sep = withToken.includes("?") ? "&" : "?";
    return `${withToken}${sep}t=${Date.now()}`;
  };

  // local docs state — start from profile.documents if present, otherwise empty
  const [docs, setDocs] = useState<{ hod?: DocEntry; interview?: DocEntry }>(
    profile.documents || {}
  );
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
        "ngrok-skip-browser-warning": "true",
      },
    })
      .then((res) => {
        if (!res.ok) {
          return res.text().then((text) => {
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

  // ✅ Handles avatar image upload – בשיטה של base64 JSON, לא FormData
  const handleAvatarUpload = (file: File) => {
    const reader = new FileReader();

    reader.onloadend = async () => {
      try {
        const result = reader.result as string | null;
        if (!result) return;

        const token = localStorage.getItem("token");

        const res = await fetch("/api/profile/avatar", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({
            avatarBase64: result, // data:image/...;base64,XXXX
            avatarType: file.type, // image/jpeg, image/png...
          }),
        });

        if (!res.ok) {
          const text = await res.text();
          console.error("❌ Avatar upload failed:", res.status, text);
          return;
        }

        const data = await res.json();
        if (data?.avatar?.dataUrl) {
          setAvatarUrl(data.avatar.dataUrl); // 👈 מיד מראה את התמונה החדשה
        }
      } catch (err) {
        console.error("❌ Error in handleAvatarUpload:", err);
      }
    };

    reader.readAsDataURL(file);
  };

  // Safely access testTaken with default value
  const testCount = profile.stats?.testTaken || 0;

  return (
    <div className="userProfileCardContainer" id="user-profile-root">
      {loadingDocs && (
        <div className="userProfileCardLoadingOverlay">
          <div className="userProfileCardLoadingCenter">
            <div className="userProfileCardLoadingText">טוען מסמכים...</div>
            <div className="userProfileCardLoadingSpinner" />
          </div>
        </div>
      )}

      {/* User display name */}
      <h2 className="userProfileCardTitle" id="user-profile-name">
        {profile.displayName}
      </h2>

      {/* Avatar component */}
      <div id="user-profile-avatar">
        <ProfileAvatar avatarUrl={avatarUrl} onUpload={handleAvatarUpload} />
      </div>

      {/* Basic info */}
      <div id="user-profile-basic-info">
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
      </div>

      {/* Documents section - show only to soldiers (not admin/commander) */}
      {isOwner && !isAdminOrCommander && (
        <div
          className="userProfileCardDocsSection"
          id="user-profile-docs"
        >
          <div className="userProfileCardDocsHeader">📄 מסמכים</div>

          {/* HOD - array */}
          <div className="userProfileCardDocsBlock">
            <strong className="userProfileCardDocsBlockTitle">חו"דים:</strong>
            {Array.isArray(docs?.hod) && docs.hod.length > 0 ? (
              <div className="userProfileCardDocsList">
                {docs.hod.map((doc: any, idx: number) => (
                  <div key={idx} className="userProfileCardDocItem">
                    <span className="userProfileCardDocIcon">📄</span>
                    <button
                      type="button"
                      onClick={() =>
                        setPdfUrl(makeDocUrl(doc.url) ?? null)
                      }
                      className="userProfileCardDocButton"
                    >
                      {doc.filename}
                    </button>
                    {doc.uploadedAt && (
                      <span className="userProfileCardDocDate">
                        {new Date(doc.uploadedAt).toLocaleDateString(
                          "he-IL"
                        )}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="userProfileCardNoFiles">לא הועלו קבצים</div>
            )}
          </div>

          {/* Interview - array */}
          <div className="userProfileCardDocsBlock">
            <strong className="userProfileCardDocsBlockTitle">
              ראיונות:
            </strong>
            {Array.isArray(docs?.interview) &&
            docs.interview.length > 0 ? (
              <div className="userProfileCardDocsList">
                {docs.interview.map((doc: any, idx: number) => (
                  <div key={idx} className="userProfileCardDocItem">
                    <span className="userProfileCardDocIcon">📄</span>
                    <button
                      type="button"
                      onClick={() =>
                        setPdfUrl(makeDocUrl(doc.url) ?? null)
                      }
                      className="userProfileCardDocButton"
                    >
                      {doc.filename}
                    </button>
                    {doc.uploadedAt && (
                      <span className="userProfileCardDocDate">
                        {new Date(doc.uploadedAt).toLocaleDateString(
                          "he-IL"
                        )}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="userProfileCardNoFiles">לא הועלו קבצים</div>
            )}
          </div>

          {/* Commander notes (shimur/shipur) */}
          {Array.isArray(docs?.interview) &&
            docs.interview.some(
              (d: any) => d.note?.shimur || d.note?.shipur
            ) && (
              <div className="userProfileCardCommanderNotes">
                <div className="userProfileCardCommanderNotesHeader">
                  💬 הערות מפקד
                </div>
                {(docs.interview || []).map(
                  (doc: any, idx: number, _arr: any[]) =>
                    doc.note &&
                    (doc.note.shimur || doc.note.shipur) && (
                      <div
                        key={idx}
                        className="userProfileCardCommanderNoteItem"
                      >
                        <div className="userProfileCardCommanderNoteFile">
                          מסמך: {doc.filename}
                        </div>
                        {doc.note.shimur && (
                          <div>
                            <strong className="userProfileCardCommanderNoteShimur">
                              ✅ שימור:
                            </strong>
                            <div className="userProfileCardCommanderNoteShimurText">
                              {doc.note.shimur}
                            </div>
                          </div>
                        )}
                        {doc.note.shipur && (
                          <div>
                            <strong className="userProfileCardCommanderNoteShipur">
                              🔧 שיפור:
                            </strong>
                            <div className="userProfileCardCommanderNoteShipurText">
                              {doc.note.shipur}
                            </div>
                          </div>
                        )}
                      </div>
                    )
                )}
              </div>
            )}
        </div>
      )}

      {/* Logout button */}
      {onLogout && (
        <button
          className="userProfileCardLogoutButton"
          id="user-profile-logout"
          onClick={() => {
            localStorage.removeItem("token");
            localStorage.removeItem("user");
            if (onLogout) onLogout();
            window.location.reload();
          }}
        >
          התנתקות
        </button>
      )}

      {pdfUrl && (
        <PdfViewer url={pdfUrl} onClose={() => setPdfUrl(null)} />
      )}
    </div>
  );
};

export default UserProfileCard;