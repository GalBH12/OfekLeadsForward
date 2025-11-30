import React, { useEffect, useState } from "react";
import { fetchUnseenNotifications } from "./UnseenNotifications";
import "../styles/NotificationsPage.css";

function CountdownTimer({ until }: { until: string }) {
  const [timeLeft, setTimeLeft] = useState("");

  useEffect(() => {
    function update() {
      const now = new Date();
      const end = new Date(until);
      const diff = end.getTime() - now.getTime();
      if (diff <= 0) setTimeLeft("הסתיים");
      else {
        const days = Math.floor(diff / (24 * 3600000));
        const hours = Math.floor((diff % (24 * 3600000)) / 3600000);
        const minutes = Math.floor((diff % 3600000) / 60000);
        const seconds = Math.floor((diff % 60000) / 1000);
        setTimeLeft(`${days} ימים ${hours} שעות ${minutes} דקות ${seconds} שניות`);
      }
    }
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [until]);

  return <div className="notificationsPinnedTimer">{timeLeft}</div>;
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
  refreshNotifications?: () => void;
}

const NotificationsPage: React.FC<NotificationsPageProps> = ({
  onClose,
  isAdmin,
  refreshNotifications,
}) => {
  if (isAdmin) return null;

  const [notifications, setNotifications] = useState<ImportantMessage[]>([]);
  const [fullScreenImageUrl, setFullScreenImageUrl] = useState<string | null>(null);
  const [loadingSeenId, setLoadingSeenId] = useState<string | null>(null);

  useEffect(() => {
    const interval = setInterval(() => setNotifications(current => [...current]), 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    fetchUnseenNotifications().then(setNotifications);
  }, []);

  const handleSeenNotification = async (messageId: string) => {
    setNotifications(prevNotifications =>
      prevNotifications.filter(notification => notification._id !== messageId)
    );
    setLoadingSeenId(messageId);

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
      const unseenNotifications = await fetchUnseenNotifications();
      setNotifications(unseenNotifications);
    } catch {
      // אפשר להחזיר את ההתראה אם יש שגיאה
    } finally {
      setLoadingSeenId(null);
    }
  };

  const pinnedNotification = notifications.find(
    notification =>
      notification.pinActive &&
      notification.pinUntil &&
      new Date(notification.pinUntil) > new Date()
  );
  const regularNotifications = pinnedNotification
    ? notifications.filter(notification => notification._id !== pinnedNotification._id)
    : notifications;

  return (
    <>
      <div className="notificationsOverlay" onClick={onClose} />
      <div className="notificationsPopup">
        <button className="notificationsCloseBtn" onClick={onClose}>
          ×
        </button>
        <h3 className="notificationsTitle">התראות</h3>
        <div className="notificationsScroll">
          {pinnedNotification && (
            <div className="notificationsPinned">
              <span className="notificationsPinnedTitle">הודעה נעוצה</span>
              <div className="notificationsPinnedMessage">{pinnedNotification.message}</div>
              <CountdownTimer until={pinnedNotification.pinUntil!} />
              {pinnedNotification.image && (
                <button
                  className="notificationsPinnedImageBtn"
                  onClick={() => setFullScreenImageUrl(pinnedNotification.image!)}
                >
                  {pinnedNotification.imageButtonText || "צפה בתמונה"}
                </button>
              )}
            </div>
          )}
          {regularNotifications.length === 0 && !pinnedNotification && (
            <div className="notificationsEmpty">
              אין התראות חדשות.
            </div>
          )}
          {regularNotifications.map((notification, idx) => (
            <div key={notification._id || idx} className="notificationsItem">
              <div className="notificationsItemMessage">{notification.message}</div>
              <div className="notificationsItemButtons">
                {notification.image && (
                  <button
                    className="notificationsImageBtn"
                    onClick={() => setFullScreenImageUrl(notification.image!)}
                  >
                    {notification.imageButtonText || "צפה בתמונה"}
                  </button>
                )}
                <button
                  className="notificationsSeenBtn"
                  onClick={() => handleSeenNotification(notification._id)}
                  disabled={loadingSeenId === notification._id}
                >
                  {loadingSeenId === notification._id ? "מעבד..." : "ראיתי"}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
      {fullScreenImageUrl && (
        <div
          className="notificationsFullScreenImageOverlay"
          onClick={() => setFullScreenImageUrl(null)}
        >
          <button
            className="notificationsFullScreenImageCloseBtn"
            onClick={() => setFullScreenImageUrl(null)}
          >
            ×
          </button>
          <img
            src={fullScreenImageUrl}
            alt="תמונה במסך מלא"
            onClick={e => e.stopPropagation()}
            className="notificationsFullScreenImage"
          />
        </div>
      )}
    </>
  );
};

export default NotificationsPage;