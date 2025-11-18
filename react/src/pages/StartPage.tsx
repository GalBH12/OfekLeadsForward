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
  image?: string;
  imageButtonText?: string;  // 👈 הוסף שדה לטקסט הכפתור
  createdAt?: string;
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
  const [importantMsgImage, setImportantMsgImage] = useState<string | null>(null);
  const [importantMsgImageButtonText, setImportantMsgImageButtonText] = useState<string>("צפה בתמונה");  // 👈 state לטקסט הכפתור
  const [editMsg, setEditMsg] = useState<string>("");
  const [editMsgImage, setEditMsgImage] = useState<File | null>(null);
  const [editMsgImageButtonText, setEditMsgImageButtonText] = useState<string>("צפה בתמונה");  // 👈 state לעריכת טקסט הכפתור
  const [isEditingMsg, setIsEditingMsg] = useState(false);
  const [notifications, setNotifications] = useState<ImportantMessage[]>([]);
  const [showNotificationsModal, setShowNotificationsModal] = useState(false);
  const [openMikrahot, setOpenMikrahot] = useState(false);
  const [fullScreenImage, setFullScreenImage] = useState<string | null>(null);

  // 👇 useEffect אחד משולב - מטפל בהודעה הנוכחית ובהתראות
  useEffect(() => {
    const token = localStorage.getItem("token");
    
    async function fetchMessages() {
      try {
        // 1. טען את ההודעה הנוכחית
        const msgRes = await fetch("/api/important-message");
        const msgData = await msgRes.json();
        
        setImportantMsg(msgData.message || "");
        setImportantMsgImage(msgData.image || null);
        setImportantMsgImageButtonText(msgData.imageButtonText || "צפה בתמונה");  // 👈 טען טקסט כפתור
        setEditMsg(msgData.message || "");
        setEditMsgImageButtonText(msgData.imageButtonText || "צפה בתמונה");  // 👈 טען לעריכה

        // 2. אם זה לא אדמין, טען התראות לא נקראו
        if (!isAdmin) {
          const unseenRes = await fetch("/api/important-message/unseen", {
            headers: { Authorization: `Bearer ${token}` },
          });
          const unseenData = await unseenRes.json();
          
          if (Array.isArray(unseenData.unseen)) {
            setNotifications(unseenData.unseen);
          } else {
            setNotifications([]);
          }
        } else {
          setNotifications([]);
        }
      } catch (err) {
        console.error("Failed to fetch messages:", err);
      }
    }

    fetchMessages();
    
    // רענן כל 15 שניות
    const interval = setInterval(fetchMessages, 15000);
    
    return () => clearInterval(interval);
  }, [isAdmin]);

  // 👇 עדכן את ה-useEffect לטעון גם את טקסט הכפתור
  const handleUpdateMsg = async () => {
    try {
      const token = localStorage.getItem("token");
      
      const formData = new FormData();
      formData.append("message", editMsg);
      formData.append("imageButtonText", editMsgImageButtonText);  // 👈 שלח טקסט כפתור
      
      if (editMsgImage) {
        formData.append("image", editMsgImage);
      }

      const res = await fetch("/api/important-message", {
        method: "POST",
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: formData,
      });
      
      if (res.ok) {
        const data = await res.json();
        setImportantMsg(data.message?.message || editMsg);
        setImportantMsgImage(data.image || null);
        setImportantMsgImageButtonText(data.message?.imageButtonText || editMsgImageButtonText);  // 👈 עדכן
        setIsEditingMsg(false);
        setEditMsgImage(null);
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
    try {
      await fetch("/api/important-message/seen", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ messageId }),
      });
      
      // הסר את ההודעה מהרשימה
      setNotifications((prev) => prev.filter((p) => p._id !== messageId));
      
      // אם זו ההודעה האחרונה, סגור את המודל
      if (notifications.length <= 1) {
        setShowNotificationsModal(false);
      }
    } catch (err) {
      console.error("Failed to mark as seen:", err);
    }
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
      localStorage.removeItem("professional_quiz_open");
    } catch {}
  }, []);

  // 👇 הוסף useEffect שמונע גלילה כשהמודל פתוח
  useEffect(() => {
    if (showNotificationsModal) {
      // מנע גלילה
      document.body.style.overflow = 'hidden';
    } else {
      // החזר גלילה
      document.body.style.overflow = 'unset';
    }
    
    // ניקוי - החזר גלילה כשהקומפוננטה נמחקת
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [showNotificationsModal]);

  return (
    <div>
      <Sidebar
        displayName={displayName}
        onShowNotifications={() => setShowNotificationsModal((p) => !p)}
        notificationCount={notifications.length}
        onLogout={onLogout}
        onShowProfile={onShowProfile}
        onGoHome={onGoHome}
        onShowUnitProfiles={isCommander || isAdmin ? onShowUnitProfiles : undefined} onShowBookPage={function (): void {
          throw new Error("Function not implemented.");
        } }      />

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
              slot={isAdmin ? 1 : (userUnitId ? `${userUnitId}_1` : 1)}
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
                  {/* 👇 תמונה עם הודעה */}
                  {importantMsgImage && (
                    <div style={{ position: 'relative' }}>
                      <img 
                        src={importantMsgImage} 
                        alt="הודעה חשובה" 
                        onClick={() => setFullScreenImage(importantMsgImage)}
                        style={{ 
                          width: '100%', 
                          maxHeight: '200px', 
                          objectFit: 'cover', 
                          borderRadius: '8px',
                          marginBottom: '8px',
                          cursor: 'pointer'
                        }} 
                      />
                      {/* 👇 טקסט מעל התמונה */}
                      <div style={{
                        textAlign: 'center',
                        fontSize: '13px',
                        color: '#666',
                        fontStyle: 'italic',
                        marginBottom: '12px'
                      }}>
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
                          
                          <div style={{ margin: '12px 0' }}>
                            <label 
                              htmlFor="message-image-upload" 
                              style={{ 
                                display: 'block', 
                                marginBottom: '6px',
                                fontWeight: 'bold',
                                fontSize: '14px'
                              }}
                            >
                              תמונה (אופציונלי):
                            </label>
                            <input
                              id="message-image-upload"
                              type="file"
                              accept="image/*"
                              onChange={(e) => {
                                if (e.target.files && e.target.files[0]) {
                                  setEditMsgImage(e.target.files[0]);
                                }
                              }}
                              style={{
                                padding: '8px',
                                border: '1px solid #ccc',
                                borderRadius: '4px',
                                width: '100%',
                                fontSize: '14px'
                              }}
                            />
                            {editMsgImage && (
                              <p style={{ 
                                fontSize: '12px', 
                                color: '#666', 
                                marginTop: '4px' 
                              }}>
                                ✓ נבחר: {editMsgImage.name}
                              </p>
                            )}
                          </div>

                          {/* 👇 שדה חדש לטקסט הכפתור */}
                          <div style={{ margin: '12px 0' }}>
                            <label 
                              htmlFor="button-text-input" 
                              style={{ 
                                display: 'block', 
                                marginBottom: '6px',
                                fontWeight: 'bold',
                                fontSize: '14px'
                              }}
                            >
                              טקסט כפתור התמונה:
                            </label>
                            <input
                              id="button-text-input"
                              type="text"
                              value={editMsgImageButtonText}
                              onChange={(e) => setEditMsgImageButtonText(e.target.value)}
                              placeholder="צפה בתמונה"
                              style={{
                                padding: '8px',
                                border: '1px solid #ccc',
                                borderRadius: '4px',
                                width: '100%',
                                fontSize: '14px'
                              }}
                            />
                          </div>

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
                                setEditMsgImage(null);
                                setEditMsgImageButtonText(importantMsgImageButtonText);  // 👈 אפס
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
        <>
          {/* רקע כהה מאחורי המודל */}
          <div 
            style={{
              position: 'fixed',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              backgroundColor: 'rgba(0, 0, 0, 0.5)',
              zIndex: 9998,
              overflowY: 'hidden'  // 👈 מנע גלילה ברקע
            }}
            onClick={() => setShowNotificationsModal(false)}
          />
          
          {/* המודל עצמו */}
          <div 
            className="notificationsPopup"
            style={{
              position: 'fixed',
              top: '54px',
              right: '60px',
              backgroundColor: 'white',
              borderRadius: '12px',
              boxShadow: '0 4px 20px rgba(0,0,0,0.3)',
              zIndex: 9999,
              width: 'calc(100% - 120px)',  // 👈 תיקון רוחב
              maxWidth: '400px',             // 👈 תיקון maxWidth
              maxHeight: 'calc(100vh - 120px)',
              display: 'flex',
              flexDirection: 'column'
            }}
          >
            {/* כפתור סגירה */}
            <button
              onClick={() => setShowNotificationsModal(false)}
              style={{
                position: 'absolute',
                top: '10px',
                left: '10px',
                background: 'transparent',
                border: 'none',
                fontSize: '28px',
                cursor: 'pointer',
                color: '#666',
                zIndex: 10000,
                padding: '0',
                minHeight: 'auto',
                width: '40px',
                height: '40px'
              }}
            >
              ×
            </button>
            
            {/* כותרת */}
            <h3 
              style={{
                margin: '0',
                padding: '20px',
                paddingLeft: '50px',
                borderBottom: '1px solid #eee',
                textAlign: 'center',
                fontSize: '20px',
                fontWeight: 'bold',
                flexShrink: 0
              }}
            >
              התראות
            </h3>

            {/* אזור הגלילה */}
            <div style={{
              flex: 1,
              overflowY: 'auto',
              overflowX: 'hidden',
              padding: '20px',
              WebkitOverflowScrolling: 'touch'
            }}>
              {notifications.length === 0 ? (
                <div 
                  style={{
                    textAlign: 'center',
                    padding: '40px 20px',
                    color: '#999',
                    fontSize: '16px'
                  }}
                >
                  אין התראות חדשות.
                </div>
              ) : (
                notifications.map((msgObj, idx) => {
                  return (
                    <div 
                      key={msgObj._id || idx} 
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '8px',
                        backgroundColor: '#f9f9f9',
                        border: '1px solid #f44336',
                        borderRadius: '8px',
                        padding: '16px',
                        marginBottom: '12px',
                        marginRight: '-20px',
                        width: '101%'
                      }}
                    >
                      {/* הטקסט */}
                      <div 
                        style={{
                          fontSize: '15px',
                          lineHeight: '1.5',
                          color: '#000000ff',
                          textAlign: 'right',
                          wordWrap: 'break-word'
                        }}
                      >
                        {msgObj.message}
                      </div>
                      
                      {/* הכפתורים אחד ליד השני */}
                      <div style={{
                        display: 'flex',
                        gap: '8px',
                        width: '100%'
                      }}>
                        {/* כפתור תמונה - ירוק */}
                        {msgObj.image && (
                          <button
                            onClick={() => setFullScreenImage(msgObj.image!)}
                            style={{
                              backgroundColor: '#4CAF50',
                              color: 'white',
                              border: 'none',
                              padding: '10px 16px',
                              borderRadius: '6px',
                              cursor: 'pointer',
                              fontSize: '14px',
                              flex: 1,
                              fontWeight: '500',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '6px',
                              minHeight: '44px'
                            }}
                          >
                            {msgObj.imageButtonText || "צפה בתמונה"}  {/* 👈 השתמש בטקסט מותאם */}
                          </button>
                        )}
                        
                        {/* כפתור ראיתי - אדום */}
                        <button
                          onClick={() => handleSeenNotification(msgObj._id)}
                          style={{
                            flex: 1,
                            padding: '10px 16px',
                            backgroundColor: '#f44336',
                            color: 'white',
                            border: 'none',
                            borderRadius: '6px',
                            cursor: 'pointer',
                            fontSize: '14px',
                            fontWeight: '500',
                            minHeight: '44px'
                          }}
                        >
                          ראיתי
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </>
      )}

      {/* 👇 מסך מלא לתמונה */}
      {fullScreenImage && (
        <div 
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.9)',
            zIndex: 10000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px'
          }}
          onClick={() => setFullScreenImage(null)} // 👈 לחיצה על הרקע סוגרת
        >
          <button
            onClick={() => setFullScreenImage(null)}
            style={{
              position: 'absolute',
              top: '20px',
              right: '20px',
              background: 'white',
              border: 'none',
              borderRadius: '50%',
              width: '40px',
              height: '40px',
              fontSize: '24px',
              cursor: 'pointer',
              zIndex: 10001
            }}
          >
            ×
          </button>
          <img 
            src={fullScreenImage} 
            alt="תמונה במסך מלא"
            onClick={(e) => e.stopPropagation()} // 👈 לחיצה על התמונה לא סוגרת
            style={{
              maxWidth: '100%',
              maxHeight: '100%',
              objectFit: 'contain',
              borderRadius: '8px'
            }}
          />
        </div>
      )}

      {openMikrahot && (
        <div style={{ position: "fixed", inset: 0, background: "#fff", zIndex: 9999, overflow: "auto" }}>
          <div style={{ maxWidth: 1200, margin: "12px auto", padding: 12 }}>
            <MikrahotIndexPage onClose={() => setOpenMikrahot(false)} />
          </div>
        </div>
      )}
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