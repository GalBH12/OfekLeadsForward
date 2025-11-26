import React, { useEffect, useState } from "react";
import "../styles/base.css";
import "../styles/StartPage.css";
import SportTest from "./SportTest";
import { FaRunning, FaBook, FaBroadcastTower } from "react-icons/fa";
import AlternatingArticles from "./AlternatingArticles";
import Sidebar from "./sidebar";
import ProfessionalIndexPage from "./ProfessionalIndexPage";
import MikrahotQuizPage from "./MikrahotQuizPage";
import MikrahotIndexPage from "./MikrahotIndexPage";

interface StartPageProps {
  displayName: string;
  onLogout: () => void;
  onShowProfile: () => void;
  gender: "זכר" | "נקבה";
  isAdmin?: boolean;
  isCommander?: boolean;
  onShowUnitProfiles?: () => void;
  onShowBookPage?: () => void;
  onShowNotifications?: () => void;
  notificationCount?: number;
  onShowProfessionalBookPage?: () => void;
  onShowChecklist: () => void;
}

export default function StartPage({
  displayName,
  onLogout,
  onShowProfile,
  gender,
  isAdmin = false,
  isCommander = false,
  onShowUnitProfiles,
  onShowBookPage,
  onShowNotifications,
  notificationCount = 0,
  onShowProfessionalBookPage,
  onShowChecklist,
}: StartPageProps) {
  const [userUnitId, setUserUnitId] = useState<string | number | null>(null);

  useEffect(() => {
    const token = localStorage.getItem("token");
    fetch("/api/me", {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => res.json())
      .then((data) => {
        setUserUnitId(data.unitId);
      })
      .catch((err) => {
        console.error("Failed to load /api/me in StartPage:", err);
      });
  }, []);

  const [showSportTest, setShowSportTest] = useState(false);
  const [showProfessionalTest, setShowProfessionalTest] = useState(false);
  const [showTheoryTest, setShowTheoryTest] = useState(false);

  // הודעה חשובה + תמונה
  const [importantMsg, setImportantMsg] = useState<string>("");
  const [importantMsgImage, setImportantMsgImage] = useState<string | null>(null);
  const [importantMsgImageButtonText, setImportantMsgImageButtonText] =
    useState<string>("צפה בתמונה");

  // מצבי עריכה לאדמין
  const [editMsg, setEditMsg] = useState<string>("");
  const [editMsgImageFile, setEditMsgImageFile] = useState<File | null>(null);
  const [editMsgImageBase64, setEditMsgImageBase64] = useState<string | null>(null);
  const [editMsgImageButtonText, setEditMsgImageButtonText] =
    useState<string>("צפה בתמונה");
  const [isEditingMsg, setIsEditingMsg] = useState(false);
  const [editMsgPinActive, setEditMsgPinActive] = useState(false);
  const [editMsgPinUntil, setEditMsgPinUntil] = useState<string>("");

  const [openMikrahot, setOpenMikrahot] = useState(false);
  const [fullScreenImage, setFullScreenImage] = useState<string | null>(null);

  // טוען את ההודעה החשובה (GET /api/important-message)
  useEffect(() => {
    async function fetchMessage() {
      try {
        const msgRes = await fetch("/api/important-message");
        const msgData = await msgRes.json();

        // אם יש הודעה נעוצה בתוקף – נציג אותה
        const now = Date.now();
        const pinUntilTime = msgData.pinUntil ? new Date(msgData.pinUntil).getTime() : 0;
        const isPinned = msgData.pinActive && pinUntilTime > now;

        setImportantMsg(msgData.message || "");
        setImportantMsgImage(msgData.image || null);
        setImportantMsgImageButtonText(msgData.imageButtonText || "צפה בתמונה");
        setEditMsg(msgData.message || "");
        setEditMsgImageButtonText(msgData.imageButtonText || "צפה בתמונה");
        setEditMsgPinActive(!!msgData.pinActive);
        setEditMsgPinUntil(
          pinUntilTime > 0
            ? new Date(pinUntilTime).toISOString().slice(0, 16)
            : ""
        );

        // אם אין נעיצה – נעלים את הטיימר
        if (!isPinned) {
          setEditMsgPinUntil("");
        }
      } catch (err) {
        console.error("Failed to fetch message:", err);
      }
    }
    fetchMessage();
  }, []);

  // 🔵 שליחת הודעה חשובה חדשה / מעודכנת (JSON בלבד, עם base64 אם יש תמונה)
  const handleUpdateMsg = async () => {
    if (!editMsg || !editMsg.trim()) {
      alert("אי אפשר לשמור הודעה ריקה");
      return;
    }

    try {
      const token = localStorage.getItem("token");
      if (!token) {
        alert("לא נמצא טוקן – יש להתחבר שוב");
        return;
      }

      const payload: any = {
        message: editMsg.trim(),
        imageButtonText: editMsgImageButtonText || "צפה בתמונה",
        pinActive: editMsgPinActive,
        pinUntil: editMsgPinUntil || null,
      };

      // אם נבחרה תמונה חדשה – שולחים אותה ב-base64
      if (editMsgImageBase64 && editMsgImageFile) {
        payload.imageBase64 = editMsgImageBase64;   // data URL מלא
        payload.imageType = editMsgImageFile.type;  // "image/png" וכו'
      }

      console.log("📤 Sending important-message JSON:", payload);

      const res = await fetch("/api/important-message", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const txt = await res.text();
        console.error(
          "❌ Important message save failed:",
          res.status,
          res.statusText,
          txt
        );
        alert(`שמירת ההודעה נכשלה. סטטוס ${res.status}`);
        return;
      }

      const data = await res.json();
      console.log("✅ Important message saved:", data);

      setImportantMsg(data.message?.message || editMsg);
      setImportantMsgImage(data.image || null);
      setImportantMsgImageButtonText(
        data.message?.imageButtonText || editMsgImageButtonText
      );
      setIsEditingMsg(false);
      setEditMsgImageFile(null);
      setEditMsgImageBase64(null);

      alert("ההודעה נשמרה!");
    } catch (err) {
      console.error("❌ Error in handleUpdateMsg:", err);
      alert("שגיאה בשמירת ההודעה.");
    }
  };

  function onGoHome(): void {
    setShowSportTest(false);
    setShowProfessionalTest(false);
    setShowTheoryTest(false);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  // ניקוי "דגל" של קוויז מקצועי
  useEffect(() => {
    try {
      localStorage.removeItem("professional_quiz_open");
    } catch {}
  }, []);

  // האם יש תמונה כלשהי להודעה (קיימת או חדשה)
  const hasAnyImage = !!(importantMsgImage || editMsgImageBase64);

  return (
    <div>
      <Sidebar
        displayName={displayName}
        onLogout={onLogout}
        onShowProfile={onShowProfile}
        onGoHome={onGoHome}
        onShowUnitProfiles={isCommander || isAdmin ? onShowUnitProfiles : undefined}
        onShowBookPage={onShowBookPage}
        onShowNotifications={onShowNotifications}
        isAdmin={isAdmin}
        isCommander={isCommander}
        onShowChecklist={onShowChecklist}
        notificationCount={notificationCount}
        onShowProfessionalBookPage={onShowProfessionalBookPage}
      />

      <main className="container">
        {/* כתבות */}
        <section className="grid" aria-labelledby="features-title">
          <h2 className="section-title fullWidthTitle" id="features-title">
            כתבות
          </h2>

          <article className="articleFull articleSpacing">
            <AlternatingArticles
              isAdmin={isAdmin}
              isCommander={isCommander}
              slot={isAdmin ? 0 : (userUnitId || 0)}
            />
          </article>

          <article className="articleFull articleSpacing">
            <AlternatingArticles
              isAdmin={isAdmin}
              isCommander={isCommander}
              slot={isAdmin ? 1 : (userUnitId ? `${userUnitId}_1` : 1)}
            />
          </article>
        </section>

        {/* מבחנים (רק לחיילים, לא מפקדים/אדמין) */}
        {!isAdmin && !isCommander && (
          <section className="grid2" aria-labelledby="more-features-title">
            <h2
              className="section-title fullWidthTitle"
              id="more-features-title"
            >
              מבחנים
            </h2>

            <article>
              <SportCard onClick={() => setShowSportTest(true)} />
            </article>

            <article>
              <Card
                title="מקצועי"
                icon={<FaBroadcastTower className="iconBroadcast" />}
                onClick={() => setShowProfessionalTest(true)}
              />
            </article>

            <article>
              <Card
                title="מקראות"
                icon={<FaBook className="iconBook" />}
                onClick={() => setOpenMikrahot(true)}
              />
            </article>
          </section>
        )}

        {/* הודעות חשובות */}
        <section className="grid3" aria-labelledby="more-features-title-2">
          <h2
            className="section-title fullWidthTitle"
            id="more-features-title-2"
          >
            הודעות חשובות
          </h2>

          <article>
            <Card
              title=""
              icon={null}
              children={
                <>
                  {importantMsgImage && (
                    <div style={{ position: "relative" }}>
                      <img
                        src={importantMsgImage}
                        alt="הודעה חשובה"
                        onClick={() => setFullScreenImage(importantMsgImage)}
                        style={{
                          width: "100%",
                          maxHeight: "200px",
                          objectFit: "cover",
                          borderRadius: "8px",
                          marginBottom: "8px",
                          cursor: "pointer",
                        }}
                      />
                      <div
                        style={{
                          textAlign: "center",
                          fontSize: "13px",
                          color: "#666",
                          fontStyle: "italic",
                          marginBottom: "12px",
                        }}
                      >
                        לחץ על התמונה כדי לפתוח אותה
                      </div>
                    </div>
                  )}

                  <p className="importantMsgText">
                    {importantMsg && importantMsg.trim()
                      ? importantMsg
                      : "אין כרגע הודעות"}
                  </p>

                  {isAdmin && (
                    <div className="adminControls">
                      {!isEditingMsg ? (
                        <button
                          onClick={() => setIsEditingMsg(true)}
                          className="adminBtn edit"
                        >
                          ערוך הודעה
                        </button>
                      ) : (
                        <>
                          <textarea
                            value={editMsg}
                            onChange={(e) => setEditMsg(e.target.value)}
                            rows={3}
                            className="adminTextarea"
                            placeholder="טקסט ההודעה..."
                          />

                          {/* בחירת תמונה */}
                          <div style={{ margin: "12px 0" }}>
                            <label
                              htmlFor="message-image-upload"
                              style={{
                                display: "block",
                                marginBottom: "6px",
                                fontWeight: "bold",
                                fontSize: "14px",
                              }}
                            >
                              תמונה (אופציונלי):
                            </label>
                            <input
                              id="message-image-upload"
                              type="file"
                              accept="image/*"
                              onChange={(e) => {
                                const file = e.target.files?.[0] || null;
                                setEditMsgImageFile(file);
                                setEditMsgImageBase64(null);

                                if (file) {
                                  const reader = new FileReader();
                                  reader.onload = () => {
                                    const result = reader.result as string; // data URL
                                    setEditMsgImageBase64(result);
                                    setImportantMsgImage(result); // תצוגה מקדימה מיד
                                  };
                                  reader.readAsDataURL(file);
                                }
                              }}
                              style={{
                                padding: "8px",
                                border: "1px solid #ccc",
                                borderRadius: "4px",
                                width: "100%",
                                fontSize: "14px",
                              }}
                            />
                            {editMsgImageFile && (
                              <p
                                style={{
                                  fontSize: "12px",
                                  color: "#666",
                                  marginTop: "4px",
                                }}
                              >
                                ✓ נבחר: {editMsgImageFile.name}
                              </p>
                            )}
                          </div>

                          {/* נעיצת הודעה */}
                          <div style={{ margin: "12px 0" }}>
                            <label
                              style={{
                                fontWeight: "bold",
                                fontSize: "14px",
                              }}
                            >
                              <input
                                type="checkbox"
                                checked={editMsgPinActive}
                                onChange={(e) =>
                                  setEditMsgPinActive(e.target.checked)
                                }
                                style={{ marginLeft: 8 }}
                              />
                              נעיצת הודעה
                            </label>
                            {editMsgPinActive && editMsgPinUntil && (
                              <input
                                type="datetime-local"
                                value={editMsgPinUntil}
                                onChange={(e) =>
                                  setEditMsgPinUntil(e.target.value)
                                }
                                style={{
                                  marginTop: 8,
                                  padding: "8px",
                                  border: "1px solid #ccc",
                                  borderRadius: "4px",
                                  width: "94%",
                                  fontSize: "14px",
                                }}
                              />
                            )}
                          </div>

                          {/* טקסט לכפתור התמונה – רק אם יש תמונה */}
                          {hasAnyImage && (
                            <div style={{ margin: "12px 0" }}>
                              <label
                                htmlFor="button-text-input"
                                style={{
                                  display: "block",
                                  marginBottom: "6px",
                                  fontWeight: "bold",
                                  fontSize: "14px",
                                }}
                              >
                                שינוי שם לכפתור התמונה:
                              </label>
                              <input
                                id="button-text-input"
                                type="text"
                                value={editMsgImageButtonText}
                                onChange={(e) =>
                                  setEditMsgImageButtonText(e.target.value)
                                }
                                placeholder="צפה בתמונה"
                                style={{
                                  padding: "8px",
                                  border: "1px solid #ccc",
                                  borderRadius: "4px",
                                  width: "100%",
                                  fontSize: "14px",
                                }}
                              />
                            </div>
                          )}

                          <div className="adminButtons">
                            <button
                              onClick={handleUpdateMsg}
                              className="adminBtn save"
                            >
                              שמור הודעה
                            </button>
                            <button
                              onClick={() => {
                                setIsEditingMsg(false);
                                setEditMsg(importantMsg);
                                setEditMsgImageFile(null);
                                setEditMsgImageBase64(null);
                                setEditMsgImageButtonText(
                                  importantMsgImageButtonText
                                );
                              }}
                              className="adminBtn cancel"
                            >
                              ביטול
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </>
              }
            />
          </article>
        </section>
      </main>

      {showSportTest && (
        <Modal onClose={() => setShowSportTest(false)}>
          <SportTest gender={gender} />
        </Modal>
      )}

      {showProfessionalTest && (
        <Modal onClose={() => setShowProfessionalTest(false)}>
          <ProfessionalIndexPage
            onClose={() => setShowProfessionalTest(false)}
          />
        </Modal>
      )}

      {showTheoryTest && (
        <Modal onClose={() => setShowTheoryTest(false)}>
          <MikrahotQuizPage />
        </Modal>
      )}

      {fullScreenImage && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: "rgba(0, 0, 0, 0.9)",
            zIndex: 10000,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "20px",
          }}
          onClick={() => setFullScreenImage(null)}
        >
          <button
            onClick={() => setFullScreenImage(null)}
            style={{
              position: "absolute",
              top: "20px",
              right: "20px",
              background: "white",
              border: "none",
              borderRadius: "50%",
              width: "40px",
              height: "40px",
              fontSize: "24px",
              cursor: "pointer",
              zIndex: 10001,
            }}
          >
            ×
          </button>
          <img
            src={fullScreenImage}
            alt="תמונה במסך מלא"
            onClick={(e) => e.stopPropagation()}
            style={{
              maxWidth: "100%",
              maxHeight: "100%",
              objectFit: "contain",
              borderRadius: "8px",
            }}
          />
        </div>
      )}

      {openMikrahot && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "#fff",
            zIndex: 9999,
            overflow: "auto",
          }}
        >
          <div
            style={{ maxWidth: 1200, margin: "12px auto", padding: 12 }}
          >
            <MikrahotIndexPage onClose={() => setOpenMikrahot(false)} />
          </div>
        </div>
      )}
    </div>
  );
}

// Card component
function Card({
  title,
  icon,
  children,
  onClick,
}: {
  title: string;
  icon?: React.ReactNode;
  children?: React.ReactNode;
  onClick?: () => void;
}) {
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!onClick) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onClick();
    }
  };

  return (
    <div
      className="card"
      role={onClick ? "button" : "region"}
      aria-label={title || "כרטיס"}
      tabIndex={onClick ? 0 : undefined}
      onClick={onClick}
      onKeyDown={handleKeyDown}
    >
      <h3 className="card-title">{title}</h3>
      {icon && <div className="card-icon">{icon}</div>}
      {children}
    </div>
  );
}

// SportCard
function SportCard({ onClick }: { onClick: () => void }) {
  return (
    <div
      className="card"
      role="button"
      aria-label="מבחן ספורט"
      tabIndex={0}
      onClick={onClick}
    >
      <h3 className="card-title">ספורט</h3>
      <div className="card-icon">
        <FaRunning className="fa-running" />
      </div>
    </div>
  );
}

// Modal
function Modal({
  onClose,
  children,
}: {
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="modalOverlay">
      <div className="modalContent">
        <button
          onClick={onClose}
          className="modalCloseBtn"
          aria-label="סגור"
        >
          ✖
        </button>
        {children}
      </div>
    </div>
  );
}