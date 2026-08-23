/**
 * StartPage Component
 * -----------------------------------------------------
 * Main landing page for the application after user login.
 * Displays the sidebar, articles, tests, and important messages.
 * Handles navigation between the home page and the unit feed.
 * Loads the user's unit ID from the server if not provided via props.
 * Manages modal dialogs for sport, professional, and Mikrahot tests.
 * Handles image popups for important messages.
 * Cleans up quiz flags and manages body class for image popups.
 * Passes all relevant props to the Sidebar and other child components.
 */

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
import { type Step } from "react-joyride";
import FeedPage from "./FeedPage";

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
  unitIdFromServer?: string | number | null;
  onStartTour: () => void;
  tourSteps: Step[];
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
  unitIdFromServer = null,
  onStartTour,
}: StartPageProps) {
  // State for user's unit ID (loaded from server if not provided)
  const [userUnitId, setUserUnitId] = useState<string | number | null>(
    unitIdFromServer
  );

  // State for active page: "home" or "unitFeed"
  const [activePage, setActivePage] = useState<"home" | "unitFeed">("home");

  // Loads unitId from server if not provided via props with Cold Start safety
  useEffect(() => {
    if (unitIdFromServer != null) return;

    const token = localStorage.getItem("token");
    if (!token) return;

    let cancelled = false;

    (async () => {
      try {
        const res = await fetch("/api/me", {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) return;

        // הגנה מפני קבלת HTML (כמו דף הבית) במקום JSON בזמן התעוררות השרת
        const contentType = res.headers.get("content-type");
        if (!contentType || !contentType.includes("application/json")) {
          console.warn("⚠️ /api/me returned non-JSON response, skipping auto-load.");
          return;
        }

        const data = await res.json();
        if (!cancelled) {
          setUserUnitId(data.unitId ?? null);
        }
      } catch (err) {
        console.error("Failed to load /api/me in StartPage:", err);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [unitIdFromServer]);

  // State for modal dialogs and popups
  const [showSportTest, setShowSportTest] = useState(false);
  const [showProfessionalTest, setShowProfessionalTest] = useState(false);
  const [showTheoryTest, setShowTheoryTest] = useState(false);
  const [openMikrahot, setOpenMikrahot] = useState(false);
  const [popupImage, setPopupImage] = useState<string | null>(null);

  // Navigates to the home page and resets modals
  function onGoHome(): void {
    setActivePage("home");
    setShowSportTest(false);
    setShowProfessionalTest(false);
    setShowTheoryTest(false);
    setOpenMikrahot(false);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  // Navigates to the unit feed and resets modals
  function onShowFeedPage(): void {
    setActivePage("unitFeed");
    setShowSportTest(false);
    setShowProfessionalTest(false);
    setShowTheoryTest(false);
    setOpenMikrahot(false);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  // Removes professional quiz flag on mount
  useEffect(() => {
    try {
      localStorage.removeItem("professional_quiz_open");
    } catch {}
  }, []);

  // Adds/removes body class for image popup
  useEffect(() => {
    if (popupImage) {
      document.body.classList.add("popup-open");
    } else {
      document.body.classList.remove("popup-open");
    }
  }, [popupImage]);

  /**
   * Renders the StartPage UI, including sidebar, articles, tests,
   * important messages, modals, and unit feed.
   */
  return (
    <div>
      <Sidebar
        displayName={displayName}
        onLogout={onLogout}
        onShowProfile={onShowProfile}
        onGoHome={onGoHome}
        onShowUnitProfiles={
          isCommander || isAdmin ? onShowUnitProfiles : undefined
        }
        onShowBookPage={onShowBookPage}
        onShowNotifications={onShowNotifications}
        isAdmin={isAdmin}
        isCommander={isCommander}
        onShowChecklist={onShowChecklist}
        notificationCount={notificationCount}
        onShowProfessionalBookPage={onShowProfessionalBookPage}
        onStartTour={onStartTour}
        onShowFeedPage={onShowFeedPage}
      />

      {/* Home page content */}
      {activePage === "home" && (
        <>
          <main className="container" id="ofek-main">
            {/* Articles section */}
            <section
              className="grid"
              aria-labelledby="features-title"
              id="ofek-articles-section"
            >
              <h2 className="section-title fullWidthTitle" id="features-title">
                כתבות
              </h2>

              <article className="articleFull articleSpacing">
                <AlternatingArticles
                  isAdmin={isAdmin}
                  isCommander={isCommander}
                  slot={isAdmin ? 0 : userUnitId || 0}
                />
              </article>

              <article className="articleFull articleSpacing">
                <AlternatingArticles
                  isAdmin={isAdmin}
                  isCommander={isCommander}
                  slot={isAdmin ? 1 : userUnitId ? `${userUnitId}_1` : 1}
                />
              </article>
            </section>

            {/* Tests section (only for soldiers) */}
            {!isAdmin && !isCommander && (
              <section
                className="grid2"
                aria-labelledby="more-features-title"
                id="ofek-tests-section"
              >
                <h2
                  className="section-title fullWidthTitle"
                  id="more-features-title"
                >
                  מבחנים
                </h2>

                <div className="examCardsRow">
                  <SportCard
                    className="examCard"
                    onClick={() => setShowSportTest(true)}
                  />
                  <Card
                    title="מקצועי"
                    icon={<FaBroadcastTower className="iconBroadcast" />}
                    className="examCard"
                    onClick={() => setShowProfessionalTest(true)}
                  />
                  <Card
                    title="מקראות"
                    icon={<FaBook className="iconBook" />}
                    className="examCard"
                    onClick={() => setOpenMikrahot(true)}
                  />
                </div>
              </section>
            )}

            {/* Important messages section */}
            <section
              className="grid3"
              aria-labelledby="more-features-title-2"
              id="ofek-important-section"
            >
              <h2
                className="section-title fullWidthTitle"
                id="more-features-title-2"
              >
                הודעות חשובות
              </h2>

              <article>
                <ImportantMessageSection
                  isAdmin={isAdmin}
                  isCommander={isCommander}
                  userUnitId={userUnitId}
                  onOpenImageFullScreen={(src) => setPopupImage(src)}
                />
              </article>
            </section>
          </main>

          {/* Sport test modal */}
          {showSportTest && (
            <Modal onClose={() => setShowSportTest(false)}>
              <SportTest gender={gender} />
            </Modal>
          )}

          {/* Professional test modal */}
          {showProfessionalTest && (
            <Modal onClose={() => setShowProfessionalTest(false)}>
              <ProfessionalIndexPage
                onClose={() => setShowProfessionalTest(false)}
              />
            </Modal>
          )}

          {/* Mikrahot quiz modal */}
          {showTheoryTest && (
            <Modal onClose={() => setShowTheoryTest(false)}>
              <MikrahotQuizPage />
            </Modal>
          )}

          {/* Mikrahot full screen modal */}
          {openMikrahot && (
            <div className="modalOverlay">
              <div
                className="modalContent"
                style={{ maxWidth: 1200, margin: "12px auto", padding: 12 }}
              >
                <MikrahotIndexPage onClose={() => setOpenMikrahot(false)} />
              </div>
            </div>
          )}

          {/* Image popup modal */}
          {popupImage && (
            <div
              className="popupImageOverlay"
              onClick={() => setPopupImage(null)}
            >
              <div
                className="popupImageContent"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  className="popupImageCloseBtn"
                  onClick={() => setPopupImage(null)}
                >
                  ✖
                </button>
                <img src={popupImage} alt="תמונה" className="popupImage" />
              </div>
            </div>
          )}
        </>
      )}

      {/* Unit feed page */}
      {activePage === "unitFeed" && (
        <>
          <Sidebar
            displayName={displayName}
            onLogout={onLogout}
            onShowProfile={onShowProfile}
            onGoHome={onGoHome}
            onShowUnitProfiles={
              isCommander || isAdmin ? onShowUnitProfiles : undefined
            }
            onShowBookPage={onShowBookPage}
            onShowNotifications={onShowNotifications}
            isAdmin={isAdmin}
            isCommander={isCommander}
            onShowChecklist={onShowChecklist}
            notificationCount={notificationCount}
            onShowProfessionalBookPage={onShowProfessionalBookPage}
            onStartTour={onStartTour}
            onShowFeedPage={onShowFeedPage}
            hideTourBtn={true}
          />
          <main className="container" id="ofek-unit-feed-main">
            <FeedPage />
          </main>
        </>
      )}
    </div>
  );
}

/**
 * ImportantMessageSection Component
 * -----------------------------------------------------
 * Displays the important message for the unit or admin.
 * Loads the message and image from the API.
 * Allows admins and commanders to edit the message, upload an image, and pin the message.
 * Handles image preview and full screen popup.
 * Provides controls for saving and canceling edits.
 */
function ImportantMessageSection({
  isAdmin,
  isCommander,
  userUnitId,
  onOpenImageFullScreen,
}: {
  isAdmin: boolean;
  isCommander: boolean;
  userUnitId: string | number | null;
  onOpenImageFullScreen: (src: string | null) => void;
}) {
  const [importantMsg, setImportantMsg] = useState<string>("");
  const [imageSrc, setImageSrc] = useState<string | null>(null);
  const [imageButtonText, setImageButtonText] =
    useState<string>("צפה בתמונה");
  const [isEditingMsg, setIsEditingMsg] = useState(false);
  const [editMsg, setEditMsg] = useState<string>("");
  const [editImageFile, setEditImageFile] = useState<File | null>(null);
  const [editImageBase64, setEditImageBase64] = useState<string | null>(null);
  const [pinActive, setPinActive] = useState(false);
  const [pinUntil, setPinUntil] = useState<string>("");

  // Loads the important message (GET /api/important-message)
  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const token = localStorage.getItem("token");
        const headers: any = {};
        if (token) headers.Authorization = `Bearer ${token}`;

        // Send unitId only if the user is a commander
        let url = "/api/important-message";
        if (isCommander && userUnitId) {
          url += `?unitId=${userUnitId}`;
        }

        const res = await fetch(url, { headers });
        if (!res.ok) return;

        // הגנה מפני קבלת HTML בטעות גם בקריאה הזו
        const contentType = res.headers.get("content-type");
        if (!contentType || !contentType.includes("application/json")) return;

        const msgData = await res.json();

        if (cancelled) return;

        const now = Date.now();
        const pinUntilTime = msgData.pinUntil
          ? new Date(msgData.pinUntil).getTime()
          : 0;
        const isPinned = msgData.pinActive && pinUntilTime > now;

        const messageText = msgData.message || "";
        const img = msgData.image || null;
        const btnText = msgData.imageButtonText || "צפה בתמונה";

        setImportantMsg(messageText);
        setImageSrc(img);
        setImageButtonText(btnText);
        setEditMsg(messageText);
        setPinActive(!!msgData.pinActive);
        setPinUntil(
          pinUntilTime > 0
            ? new Date(pinUntilTime).toISOString().slice(0, 16)
            : ""
        );

        if (!isPinned) {
          setPinUntil("");
        }
      } catch (err) {
        console.error("Failed to fetch message:", err);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isCommander, userUnitId]);

  const hasAnyImage = !!(imageSrc || editImageBase64);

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
        imageButtonText: imageButtonText || "צפה בתמונה",
        pinActive,
        pinUntil: pinUntil || null,
      };

      if (editImageBase64 && editImageFile) {
        payload.imageBase64 = editImageBase64;
        payload.imageType = editImageFile.type;
      }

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

      const newMessage = data.message?.message ?? editMsg;
      const newImage = data.image ?? imageSrc;
      const newBtnText =
        data.message?.imageButtonText ?? imageButtonText;

      setImportantMsg(newMessage);
      setImageSrc(newImage);
      setImageButtonText(newBtnText);

      setIsEditingMsg(false);
      setEditImageFile(null);
      setEditImageBase64(null);

      alert("ההודעה נשמרה!");
    } catch (err) {
      console.error("❌ Error in handleUpdateMsg:", err);
      alert("שגיאה בשמירת ההודעה.");
    }
  };

  return (
    <Card title="" icon={null}>
      <>
        {imageSrc && (
          <div style={{ position: "relative" }}>
            <img
              src={imageSrc}
              alt="הודעה חשובה"
              onClick={() => onOpenImageFullScreen(imageSrc)}
              className="importantMsgImage"
              style={{ cursor: "pointer" }}
            />
            <div className="imageHint">
              לחץ על התמונה כדי לפתוח אותה
            </div>
          </div>
        )}

        <p className="importantMsgText">
          {importantMsg && importantMsg.trim()
            ? importantMsg
            : "אין כרגע הודעות"}
        </p>

        {(isAdmin || isCommander) && (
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
                      setEditImageFile(file);
                      setEditImageBase64(null);

                      if (file) {
                        const reader = new FileReader();
                        reader.onload = () => {
                          const result = reader.result as string;
                          setEditImageBase64(result);
                          setImageSrc(result); //Preview immediately when selecting an image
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
                  {editImageFile && (
                    <p
                      style={{
                        fontSize: "12px",
                        color: "#666",
                        marginTop: "4px",
                      }}
                    >
                      ✓ נבחר: {editImageFile.name}
                    </p>
                  )}
                </div>

                {/* Pin message */}
                <div style={{ margin: "12px 0" }}>
                  <label
                    style={{ fontWeight: "bold", fontSize: "14px" }}
                  >
                    <input
                      type="checkbox"
                      checked={pinActive}
                      onChange={(e) => setPinActive(e.target.checked)}
                      style={{ marginLeft: 8 }}
                    />
                    נעיצת הודעה
                  </label>
                  {pinActive && (
                    <input
                      type="datetime-local"
                      value={pinUntil}
                      onChange={(e) => setPinUntil(e.target.value)}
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

                {/* Button text for the image – only if there is an image */}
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
                      value={imageButtonText}
                      onChange={(e) =>
                        setImageButtonText(e.target.value)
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
                      setEditImageFile(null);
                      setEditImageBase64(null);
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
    </Card>
  );
}

/**
 * Card Component
 * -----------------------------------------------------
 * Generic card UI component for displaying content with an optional icon.
 * Supports click and keyboard interaction for accessibility.
 */
function Card({
  title,
  icon,
  children,
  onClick,
  className,
}: {
  title: string;
  icon?: React.ReactNode;
  children?: React.ReactNode;
  onClick?: () => void;
  className?: string;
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
      className={`card${className ? " " + className : ""}`}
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

/**
 * SportCard Component
 * -----------------------------------------------------
 * Specialized card for the sport test, displays a running icon and handles click.
 */
function SportCard({
  onClick,
  className,
}: {
  onClick: () => void;
  className?: string;
}) {
  return (
    <div
      className={`card${className ? " " + className : ""}`}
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

/**
 * Modal Component
 * -----------------------------------------------------
 * Generic modal dialog for displaying content in an overlay.
 * Handles close button and click outside to close.
 */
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