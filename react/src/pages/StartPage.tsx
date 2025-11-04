import "../styles/base.css";
import "../styles/StartPage.css";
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
  isCommander?: boolean;
  onShowUnitProfiles?: () => void;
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
          // add newest to front so latest shows on top
          if (!unseen.includes(data.message)) {
            unseen = [data.message, ...unseen];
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
            if (!unseen.includes(data.message)) {
              unseen = [data.message, ...unseen];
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

  // Fetch unseen notifications for non-admin users (newest-first, map to {_id, message})
  useEffect(() => {
    if (isAdmin) return;

    const token = localStorage.getItem("token");
    async function fetchUnseen() {
      try {
        const res = await fetch("/api/important-message/unseen", {
          headers: { Authorization: `Bearer ${token}` }
        });
        const data = await res.json();
        if (Array.isArray(data.unseen)) {
          // already newest-first from server; ensure format {_id, message}
          setNotifications(data.unseen.map((m: any) => ({ _id: m._id, message: m.message })));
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

  // remove the throw and implement a real handler
  function onGoHome(): void {
    // close any open modals/menus and scroll to top
    setShowSportTest(false);
    setShowProfessionalTest(false);
    setShowTheoryTest(false);
    setShowNotificationsModal(false);
    // bring user to top of the page
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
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
          <h2 className="section-title fullWidthTitle" id="features-title">
            כתבות
          </h2>

          {/* Two article cards side-by-side (removed the third/bottom card) */}
          <article className="articleFull articleSpacing">
            <AlternatingArticles isAdmin={isAdmin} slot={0} />
          </article>

          <article className="articleFull articleSpacing">
            <AlternatingArticles isAdmin={isAdmin} slot={1} />
          </article>
        </section>
        {/* More features section */}
        <section className="grid2" aria-labelledby="more-features-title">
          <h2 className="section-title fullWidthTitle" id="more-features-title">מבחנים</h2>
          <article>
            <SportCard onClick={() => setShowSportTest(true)} />
          </article>
          <article>
            <Card
              title="מקצועי"
              icon={<FaBroadcastTower className="iconBroadcast" />}
              //onClick={() => setShowProfessionalTest(true)}
            />
          </article>
          <article>
            <Card
              title="עיוני"
              icon={<FaBook className="iconBook" />}
              //onClick={() => setShowTheoryTest(true)}
            />
          </article>
        </section>
        {/* Additional features section */}
        <section className="grid3" aria-labelledby="more-features-title-2">
          <h2 className="section-title fullWidthTitle" id="more-features-title-2">הודעות חשובות</h2>
          <article>
            <Card
              title=""
              icon={null}
              children={
                <>
                  <p className="importantMsgText">
                    {importantMsg && importantMsg.trim() ? importantMsg : "אין כרגע הודעות"}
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
                            onChange={e => setEditMsg(e.target.value)}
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
        <div className="notificationsPopup" style={{ maxHeight: notifications.length > 2 ? "320px" : "unset" }}>
          <h3 className="notificationsTitle">התראות</h3>

          {notifications.length === 0 ? (
            <div className="noNotifications">אין התראות חדשות.</div>
          ) : (
            notifications.map((msgObj, idx) => (
              <div
                key={msgObj._id || idx}
                className="notificationItem"
                style={{ borderBottom: idx < notifications.length - 1 ? "1px solid #eee" : "none" }}
              >
                <div className="notificationMsg">
                  {msgObj.message}
                </div>

                <button
                  onClick={() => handleSeenNotification(msgObj._id)}
                  className="notificationBtn"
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
    <div className="modalOverlay">
      <div className="modalContent">
        <button
          onClick={onClose}
          className="modalCloseBtn"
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
