import React, { useEffect, useState } from "react";
import "../styles/base.css";
import "../styles/StartPage.css";
import SportTest from "./SportTest";
import { FaRunning, FaBook, FaBroadcastTower } from "react-icons/fa";
import AlternatingArticles from "./AlternatingArticles";
import Sidebar from "./sidebar";
// Professional quiz index file
import ProfessionalQuiz from "./ProfessionalQuiz";
import MikrahotQuizPage from "./MikrahotQuizPage";
import MikrahotIndexPage from "./MikrahotIndexPage";

interface ImportantMessage {
  _id: string;
  message: string;
  // add other fields if needed
}

interface StartPageProps {
  displayName: string;
  onLogout: () => void;
  onShowProfile: () => void;
  gender: "זכר" | "נקבה";
  isAdmin?: boolean;
  isCommander?: boolean;
  onShowUnitProfiles?: () => void;
}

export default function StartPage({
  displayName,
  onLogout,
  onShowProfile,
  gender,
  isAdmin = false,
  isCommander = false,
  onShowUnitProfiles,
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
      });
  }, []);

  const [showSportTest, setShowSportTest] = useState(false);
  const [showProfessionalTest, setShowProfessionalTest] = useState(false);
  const [showTheoryTest, setShowTheoryTest] = useState(false);
  const [importantMsg, setImportantMsg] = useState<string>("");
  const [editMsg, setEditMsg] = useState<string>("");
  const [isEditingMsg, setIsEditingMsg] = useState(false);
  const [notifications, setNotifications] = useState<ImportantMessage[]>(
    []
  );
  const [showNotificationsModal, setShowNotificationsModal] = useState(false);
  const [openMikrahot, setOpenMikrahot] = useState(false);

  useEffect(() => {
    fetch("/api/important-message")
      .then((res) => res.json())
      .then((data) => {
        setImportantMsg(data.message || "");
        setEditMsg(data.message || "");
        if (!isAdmin && data.message) {
          let unseen = getUnseenMessages();
          if (!unseen.includes(data.message)) {
            unseen = [data.message, ...unseen];
            saveUnseenMessages(unseen);
          }
          setNotifications(unseen.map((msg) => ({ _id: msg, message: msg })));
        } else {
          setNotifications([]);
        }
      })
      .catch(() => {
        /* ignore fetch error */
      });

    const interval = setInterval(() => {
      fetch("/api/important-message")
        .then((res) => res.json())
        .then((data) => {
          setImportantMsg(data.message || "");
          if (!isAdmin && data.message) {
            let unseen = getUnseenMessages();
            if (!unseen.includes(data.message)) {
              unseen = [data.message, ...unseen];
              saveUnseenMessages(unseen);
            }
            setNotifications(
              unseen.map((msg) => ({ _id: msg, message: msg }))
            );
          } else {
            setNotifications([]);
          }
        })
        .catch(() => {
          /* ignore poll error */
        });
    }, 15000);

    return () => clearInterval(interval);
  }, [isAdmin]);

  useEffect(() => {
    if (isAdmin) return;
    const token = localStorage.getItem("token");
    async function fetchUnseen() {
      try {
        const res = await fetch("/api/important-message/unseen", {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json();
        if (Array.isArray(data.unseen)) {
          setNotifications(
            data.unseen.map((m: any) => ({ _id: m._id, message: m.message }))
          );
        } else {
          setNotifications([]);
        }
      } catch {
        setNotifications([]);
      }
    }
    fetchUnseen();
    const interval = setInterval(fetchUnseen, 15000);
    return () => clearInterval(interval);
  }, [isAdmin]);

  const handleUpdateMsg = async () => {
    try {
      const token = localStorage.getItem("token");
      const res = await fetch("/api/important-message", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ message: editMsg }),
      });
      if (res.ok) {
        const msgRes = await fetch("/api/important-message");
        const msgData = await msgRes.json();
        setImportantMsg(msgData.message || editMsg);
        setIsEditingMsg(false);
        alert("ההודעה נשמרה!");
      } else {
        alert("שמירת ההודעה נכשלה.");
      }
    } catch {
      alert("שגיאה בשמירת ההודעה.");
    }
  };

  const handleSeenNotification = async (messageId: string) => {
    const token = localStorage.getItem("token");
    await fetch("/api/important-message/seen", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ messageId }),
    });
    setNotifications((prev) => prev.filter((p) => p._id !== messageId));
    setShowNotificationsModal((v) => (v && notifications.length <= 1 ? false : v));
  };

  function onGoHome(): void {
    setShowSportTest(false);
    setShowProfessionalTest(false);
    setShowTheoryTest(false);
    setShowNotificationsModal(false);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  useEffect(() => {
    try {
      // prevent auto-reopen after refresh
      localStorage.removeItem("professional_quiz_open");
    } catch {}
  }, []);

  return (
    <div>
      <Sidebar
        displayName={displayName}
        onShowNotifications={() => setShowNotificationsModal((p) => !p)}
        notificationCount={notifications.length}
        onLogout={onLogout}
        onShowProfile={onShowProfile}
        onGoHome={onGoHome}
        onShowUnitProfiles={isCommander || isAdmin ? onShowUnitProfiles : undefined}
      />

      <main className="container">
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
              slot={isAdmin ? 1 : (userUnitId ? `${userUnitId}_1` : 1)}  // 👈 הוסף _1!
            />
          </article>
        </section>

        {!isAdmin && !isCommander && (
          <section className="grid2" aria-labelledby="more-features-title">
            <h2 className="section-title fullWidthTitle" id="more-features-title">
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
              <Card title="מקראות" icon={<FaBook className="iconBook" />} onClick={() => setOpenMikrahot(true)} />
            </article>
          </section>
        )}

        <section className="grid3" aria-labelledby="more-features-title-2">
          <h2 className="section-title fullWidthTitle" id="more-features-title-2">
            הודעות חשובות
          </h2>

          <article>
            <Card
              title=""
              icon={null}
              children={
                <>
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
                          />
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
          <ProfessionalQuiz onClose={() => setShowProfessionalTest(false)} />
        </Modal>
      )}

      {showTheoryTest && (
        <Modal onClose={() => setShowTheoryTest(false)}>
          <MikrahotQuizPage />
        </Modal>
      )}

      {!isAdmin && showNotificationsModal && (
        <div
          className="notificationsPopup"
          style={{ maxHeight: notifications.length > 2 ? "320px" : "unset" }}
        >
          <h3 className="notificationsTitle">התראות</h3>

          {notifications.length === 0 ? (
            <div className="noNotifications">אין התראות חדשות.</div>
          ) : (
            notifications.map((msgObj, idx) => {
              return (
                <div
                  key={msgObj._id || idx}
                  className="notificationItem"
                  style={{
                    borderBottom:
                      idx < notifications.length - 1 ? "1px solid #eee" : "none",
                  }}
                >
                  <div className="notificationMsg">{msgObj.message}</div>

                  <button
                    onClick={() => handleSeenNotification(msgObj._id)}
                    className="notificationBtn"
                  >
                    ראיתי
                  </button>
                </div>
              );
            })
          )}
        </div>
      )}

      {openMikrahot && (
        <div style={{ position: "fixed", inset: 0, background: "#fff", zIndex: 9999, overflow: "auto" }}>
          <div style={{ maxWidth: 1200, margin: "12px auto", padding: 12 }}>
            <MikrahotIndexPage onClose={() => setOpenMikrahot(false)} />
          </div>
        </div>
      )}

      {/* Logout button fixed at the bottom */}
      <div style={{ position: "fixed", right: 12, bottom: 12, zIndex: 12000 }}>
        <button
          className="btn"
          onClick={onLogout}
          aria-label="התנתק"
        >
          התנתק
        </button>
      </div>
    </div>
  );
}

/* Card component */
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

/* SportCard */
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

/* Modal */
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
        <button onClick={onClose} className="modalCloseBtn" aria-label="סגור">
          ✖
        </button>
        {children}
      </div>
    </div>
  );
}

function getUnseenMessages(): string[] {
  const unseen = localStorage.getItem("unseenMessages");
  return unseen ? JSON.parse(unseen) : [];
}

function saveUnseenMessages(unseen: string[]) {
  localStorage.setItem("unseenMessages", JSON.stringify(unseen));
}
