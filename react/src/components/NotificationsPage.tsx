import React, { useEffect, useState } from "react";
import { fetchUnseenNotifications } from "./UnseenNotifications";

// טיימר שמציג ימים/שעות/דקות/שניות
function CountdownTimer({ until }: { until: string }) {
  const [timeLeft, setTimeLeft] = useState("");

  useEffect(() => {
    function update() {
      const now = new Date();
      const end = new Date(until);
      const diff = end.getTime() - now.getTime();
      if (diff <= 0) setTimeLeft("הסתיים");
      else {
        const d = Math.floor(diff / (24 * 3600000));
        const h = Math.floor((diff % (24 * 3600000)) / 3600000);
        const m = Math.floor((diff % 3600000) / 60000);
        const s = Math.floor((diff % 60000) / 1000);
        setTimeLeft(`${d} ימים ${h} שעות ${m} דקות ${s} שניות`);
      }
    }
    update();
    const t = setInterval(update, 1000);
    return () => clearInterval(t);
  }, [until]);

  return <div style={{ fontWeight: "bold", color: "#ff9800", fontSize: 18 }}>{timeLeft}</div>;
}

interface ImportantMessage {
  _id: string;
  message: string;
  image?: string;
  imageButtonText?: string;
  pinActive?: boolean;
  pinUntil?: string;
}

interface NotificationsPageProps {
  onClose: () => void;
  isAdmin?: boolean;
  refreshNotifications?: () => void; // ← הוסף כאן
}

const NotificationsPage: React.FC<NotificationsPageProps> = ({ onClose, isAdmin, refreshNotifications }) => {
  if (isAdmin) return null; // Hide notifications for admins only

  const [notifications, setNotifications] = useState<ImportantMessage[]>([]);
  const [fullScreenImage, setFullScreenImage] = useState<string | null>(null);
  const [loadingSeen, setLoadingSeen] = useState<string | null>(null);

  // Force re-render every second for timer
  useEffect(() => {
    const interval = setInterval(() => setNotifications(n => [...n]), 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    fetchUnseenNotifications().then(setNotifications);
  }, []);

  const handleSeenNotification = async (messageId: string) => {
    // עדכון אופטימיסטי: הסר את ההתראה מהסטייט מיד
    setNotifications(prev => prev.filter(n => n._id !== messageId));
    setLoadingSeen(messageId);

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
      if (refreshNotifications) {
        await refreshNotifications();
      }
      // רענן גם את הסטייט המקומי
      const unseen = await fetchUnseenNotifications();
      setNotifications(unseen);
    } catch {
      // אפשר להחזיר את ההתראה אם יש שגיאה
    } finally {
      setLoadingSeen(null);
    }
  };

  // מצא הודעה נעוצה פעילה
  const pinned = notifications.find(
    n => n.pinActive && n.pinUntil && new Date(n.pinUntil) > new Date()
  );
  // סנן את ההודעה הנעוצה מתוך שאר ההתראות
  const regular = pinned
    ? notifications.filter(n => n._id !== pinned._id)
    : notifications;

  return (
    <>
      <div 
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.5)',
          zIndex: 9998,
        }}
        onClick={onClose}
      />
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
          width: 'calc(100% - 120px)',
          maxWidth: '400px',
          maxHeight: 'calc(100vh - 120px)',
          display: 'flex',
          flexDirection: 'column'
        }}
      >
        <button
          onClick={onClose}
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
        <div style={{
          flex: 1,
          overflowY: 'auto',
          overflowX: 'hidden',
          padding: '20px',
          WebkitOverflowScrolling: 'touch'
        }}>
          {/* הודעה נעוצה בראש, וכל השאר מתחת */}
          {pinned && (
            <div
              style={{
                background: '#fffbe6',
                border: '2px solid #ff9800',
                borderRadius: '8px',
                padding: '16px',
                marginBottom: '12px',
                textAlign: 'center',
                boxShadow: '0 2px 8px rgba(0,0,0,0.06)'
              }}
            >
              <strong style={{ fontSize: 18, display: "block", marginBottom: 8 }}>הודעה נעוצה</strong>
              <div style={{ margin: '8px 0', fontSize: 16 }}>{pinned.message}</div>
              <CountdownTimer until={pinned.pinUntil!} />
              {pinned.image && (
                <button
                  onClick={() => setFullScreenImage(pinned.image!)}
                  style={{
                    backgroundColor: '#4CAF50',
                    color: 'white',
                    border: 'none',
                    padding: '10px 16px',
                    borderRadius: '6px',
                    cursor: 'pointer',
                    fontSize: '15px',
                    fontWeight: '500',
                    margin: '12px 0'
                  }}
                >
                  {pinned.imageButtonText || "צפה בתמונה"}
                </button>
              )}
            </div>
          )}
          {regular.length === 0 && !pinned && (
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
          )}
          {regular.map((msgObj, idx) => (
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
              <div style={{ display: 'flex', gap: '8px', width: '100%' }}>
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
                    {msgObj.imageButtonText || "צפה בתמונה"}
                  </button>
                )}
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
                  disabled={loadingSeen === msgObj._id}
                >
                  {loadingSeen === msgObj._id ? "מעבד..." : "ראיתי"}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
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
          onClick={() => setFullScreenImage(null)}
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
            onClick={e => e.stopPropagation()}
            style={{
              maxWidth: '100%',
              maxHeight: '100%',
              objectFit: 'contain',
              borderRadius: '8px'
            }}
          />
        </div>
      )}
    </>
  );
};

export default NotificationsPage;