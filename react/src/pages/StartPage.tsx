import "../styles/base.css";
import SportTest from "./SportTest";
import { useState, useEffect } from "react";
import { FaRunning, FaBook, FaBroadcastTower } from "react-icons/fa";
import AlternatingArticles from "./AlternatingArticles";
import Sidebar from "./sidebar"; // Import the Sidebar component

interface ImportantMessage {
  _id: string;
  message: string;
  // add other fields if needed
}

// Props for the StartPage component
interface StartPageProps {
  displayName: string;
  onLogout: () => void;
  onShowProfile: () => void;
  gender: "זכר" | "נקבה";
  isAdmin?: boolean;
  isCommander?: boolean; // <-- add this
  onShowUnitProfiles?: () => void; // <-- add this
}

// Main StartPage component
export default function App({
  displayName,
  onLogout,
  onShowProfile,
  gender,
  isAdmin = false,
  isCommander = false,
  onShowUnitProfiles
}: StartPageProps) {
  const [showSportTest, setShowSportTest] = useState(false);
  const [showProfessionalTest, setShowProfessionalTest] = useState(false);
  const [showTheoryTest, setShowTheoryTest] = useState(false);
  const [importantMsg, setImportantMsg] = useState<string>("");
  const [editMsg, setEditMsg] = useState<string>("");
  const [] = useState<string>("");
  const [] = useState(false);
  const [isEditingMsg, setIsEditingMsg] = useState(false);
  const [notifications, setNotifications] = useState<ImportantMessage[]>([]);
  const [showNotificationsModal, setShowNotificationsModal] = useState(false);

  // Load unseen messages and poll for new ones
  useEffect(() => {
    // Initial fetch
    fetch("/api/important-message")
      .then(res => res.json())
      .then(data => {
        setImportantMsg(data.message || "");
        setEditMsg(data.message || "");
        if (!isAdmin && data.message) {
          let unseen = getUnseenMessages();
          // Only add if not already in unseen
          if (!unseen.includes(data.message)) {
            unseen.push(data.message);
            saveUnseenMessages(unseen);
          }
          setNotifications(unseen.map(msg => ({ _id: msg, message: msg })));
        } else {
          setNotifications([]);
        }
      });

    // Poll for changes every 15 seconds
    const interval = setInterval(() => {
      fetch("/api/important-message")
        .then(res => res.json())
        .then(data => {
          setImportantMsg(data.message || "");
          if (!isAdmin && data.message) {
            let unseen = getUnseenMessages();
            // Only add if not already in unseen
            if (!unseen.includes(data.message)) {
              unseen.push(data.message);
              saveUnseenMessages(unseen);
            }
            setNotifications(unseen.map(msg => ({ _id: msg, message: msg })));
          } else {
            setNotifications([]);
          }
        });
    }, 15000);

    return () => clearInterval(interval);
  }, [isAdmin]);

  // Fetch unseen notifications for non-admin users
  const token = localStorage.getItem("token");

  useEffect(() => {
    if (isAdmin) return;

    function fetchUnseen() {
      fetch("/api/important-message/unseen", {
        headers: { Authorization: `Bearer ${token}` }
      })
        .then(res => res.json())
        .then(data => {
          setNotifications(data.unseen || []);
        });
    }

    fetchUnseen();
    const interval = setInterval(fetchUnseen, 15000);

    return () => clearInterval(interval);
  }, [isAdmin, token]);

  // Handler for admin to update message
  const handleUpdateMsg = async () => {
    try {
      const token = localStorage.getItem("token");
      const res = await fetch("/api/important-message", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ message: editMsg })
      });
      if (res.ok) {
        // Fetch the latest message from the server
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

  // Handler for "ראיתי" for a specific message
  const handleSeenNotification = async (messageId: string) => {
    const token = localStorage.getItem("token");
    await fetch("/api/important-message/seen", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ messageId })
    });
    // Remove the notification from the list
    setNotifications(notifications.filter(msgObj => msgObj._id !== messageId));
    if (notifications.length === 1) setShowNotificationsModal(false);
  };

  function onGoHome(): void {
    throw new Error("Function not implemented.");
  }

  return (
    <div>
      <Sidebar
        displayName={displayName}
        onShowNotifications={() => setShowNotificationsModal(prev => !prev)}
        notificationCount={notifications.length}
        onLogout={onLogout}
        onShowProfile={onShowProfile}
        onGoHome={onGoHome}
        onShowUnitProfiles={isCommander || isAdmin ? onShowUnitProfiles : undefined}
      />
      
      <main className="container">
        {/* Features section */}
        <section className="grid" aria-labelledby="features-title">
          <h2 className="section-title" id="features-title" style={{ gridColumn: "1 / -1" }}>
            כתבות
          </h2>

          {/* Two article cards side-by-side (removed the third/bottom card) */}
          <article style={{ gridColumn: "1 / -1", marginBottom: 16 }}>
            <AlternatingArticles isAdmin={isAdmin} slot={0} />
          </article>

          <article style={{ gridColumn: "1 / -1", marginBottom: 16 }}>
            <AlternatingArticles isAdmin={isAdmin} slot={1} />
          </article>
        </section>
        {/* More features section */}
        <section className="grid2" aria-labelledby="more-features-title">
          <h2 className="section-title" id="more-features-title" style={{ gridColumn: "1 / -1" }}>מבחנים</h2>
          <article>
            <SportCard onClick={() => setShowSportTest(true)} />
          </article>
          <article>
            <Card
              title="מקצועי"
              icon={<FaBroadcastTower style={{ color: "#3498db" }} />}
              //onClick={() => setShowProfessionalTest(true)}
            />
          </article>
          <article>
            <Card
              title="עיוני"
              icon={<FaBook style={{ color: "#e67e22" }} />}
              //onClick={() => setShowTheoryTest(true)}
            />
          </article>
        </section>
        {/* Additional features section */}
        <section className="grid3" aria-labelledby="more-features-title-2">
          <h2 className="section-title" id="more-features-title-2">הודעות חשובות</h2>
          <article>
            <Card
              title=""
              icon={null}
              children={
                <>
                  <p style={{ fontWeight: "bold", color: "#000000ff" }}>
                    {importantMsg && importantMsg.trim() ? importantMsg : "אין כרגע הודעות"}
                  </p>
                  {isAdmin && (
                    <div style={{ marginTop: 12 }}>
                      {!isEditingMsg ? (
                        <button
                          onClick={() => setIsEditingMsg(true)}
                          style={{
                            background: "#3498db",
                            color: "#fff",
                            border: "none",
                            borderRadius: 6,
                            padding: "6px 18px",
                            fontWeight: "bold",
                            cursor: "pointer"
                          }}
                        >
                          ערוך הודעה
                        </button>
                      ) : (
                        <>
                          <textarea
                            value={editMsg}
                            onChange={e => setEditMsg(e.target.value)}
                            rows={3}
                            style={{ width: "100%", fontSize: "1em" }}
                          />
                          <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                            <button
                              onClick={handleUpdateMsg}
                              style={{
                                background: "#2ecc71",
                                color: "#fff",
                                border: "none",
                                borderRadius: 6,
                                padding: "6px 18px",
                                fontWeight: "bold",
                                cursor: "pointer"
                              }}
                            >
                              שמור הודעה
                            </button>
                            <button
                              onClick={() => {
                                setIsEditingMsg(false);
                                setEditMsg(importantMsg);
                              }}
                              style={{
                                background: "#e74c3c",
                                color: "#fff",
                                border: "none",
                                borderRadius: 6,
                                padding: "6px 18px",
                                fontWeight: "bold",
                                cursor: "pointer"
                              }}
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
      {/* SportTest modal */}
      {showSportTest && (
        <Modal onClose={() => setShowSportTest(false)}>
          <SportTest gender={gender} />
        </Modal>
      )}
      {showProfessionalTest && (
        <Modal onClose={() => setShowProfessionalTest(false)}>
          {/* Replace with your ProfessionalTest component */}
          <div>מקצועי</div>
        </Modal>
      )}
      {showTheoryTest && (
        <Modal onClose={() => setShowTheoryTest(false)}>
          {/* Replace with your TheoryTest component */}
          <div>עיוני</div>
        </Modal>
      )}
      {!isAdmin && showNotificationsModal && (
        <div style={{
          position: "fixed",
          top: 60,
          right: 20,
          background: "#fff",
          border: "1px solid #e74c3c",
          borderRadius: "10px",
          boxShadow: "0 2px 8px #0002",
          zIndex: 2000,
          padding: "18px",
          minWidth: "260px",
          maxHeight: notifications.length > 2 ? "320px" : "unset",
          overflowY: notifications.length > 2 ? "auto" : "visible"
        }}>
          <h4 style={{ color: "#000000ff", margin: "0 0 12px 0" }}>התראות</h4>
          {notifications.length === 0 ? (
            <div>אין התראות חדשות.</div>
          ) : (
            notifications.map((msgObj, idx) => (
              <div key={msgObj._id || idx} style={{ marginBottom: 12 }}>
                <div style={{ fontWeight: "bold" }}>{msgObj.message}</div>
                <button
                  onClick={() => handleSeenNotification(msgObj._id)}
                  style={{
                    marginTop: 8,
                    background: "#e74c3c",
                    color: "#fff",
                    border: "none",
                    borderRadius: 6,
                    padding: "6px 18px",
                    fontWeight: "bold",
                    cursor: "pointer"
                  }}
                >
                  ראיתי
                </button>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}

// Card component for displaying feature cards
function Card({ title, icon, children }: { title: string; icon?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="card" role="region" aria-label={title}>
      <h3 className="card-title">{title}</h3>
      {icon && <div className="card-icon">{icon}</div>}
      {children}
    </div>
  );
}

// SportCard component for the third card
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

// Modal component for displaying modals
function Modal({ onClose, children }: { onClose: () => void; children: React.ReactNode }) {
  return (
    <div style={{
      position: "fixed",
      top: 0, left: 0, right: 0, bottom: 0,
      background: "#0008",
      zIndex: 999,
      display: "flex",
      alignItems: "center",
      justifyContent: "center"
    }}>
      <div style={{ position: "relative" }}>
        <button
          onClick={onClose}
          style={{
            position: "absolute",
            top: 8,
            left: 8,
            background: "transparent",
            border: "none",
            fontSize: 24,
            color: "#333",
            cursor: "pointer"
          }}
          aria-label="סגור"
        >✖</button>
        {children}
      </div>
    </div>
  );
}

function getUnseenMessages(): string[] {
  // Retrieve unseen messages from localStorage or return empty array
  const unseen = localStorage.getItem("unseenMessages");
  return unseen ? JSON.parse(unseen) : [];
}

function saveUnseenMessages(unseen: string[]) {
  // Save unseen messages to localStorage
  localStorage.setItem("unseenMessages", JSON.stringify(unseen));
}
