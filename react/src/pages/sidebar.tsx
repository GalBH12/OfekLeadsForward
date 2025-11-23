import React from "react";
import { FaUser, FaHome, FaUsers, FaBell, FaBook, FaBriefcase, FaBars } from "react-icons/fa"; // Import icons
import "../styles/sidebar.css";

// Props for the Sidebar component
interface SidebarProps {
  displayName?: string;         // Optional: Display name of the user
  onLogout: () => void;         // Callback for logout action
  onShowProfile: () => void;    // Callback to show profile page
  onGoHome?: () => void;        // Optional: Callback to go to StartPage
  onShowUnitProfiles?: () => void;
  onShowNotifications?: () => void;
  notificationCount?: number;
  onShowBookPage?: () => void; // Add this line
  onShowProfessionalBookPage?: () => void; // <-- add this
  isAdmin?: boolean; // <-- add this line
  isCommander?: boolean; // <-- add this line
  onShowChecklist?: () => void;
}

const Sidebar: React.FC<SidebarProps> = ({
  onShowProfile,
  onGoHome,
  onShowUnitProfiles,
  onShowNotifications,
  notificationCount = 0,
  onShowBookPage,
  onShowProfessionalBookPage, // <-- add this line
  isAdmin, // <-- add this line
  isCommander // <-- add this line
}) => {
  function setShowChecklist(_arg0: boolean): void {
    throw new Error("Function not implemented.");
  }

  return (
    <>
      {/* Header */}
      <div style={{
        position: "fixed",
        top: 0,
        left: 0,
        width: "100%",
        height: 65,
        background: "#f8f8f8",
        boxShadow: "0 2px 8px rgba(0,0,0,0.04)",
        zIndex: 100
      }}>
        {/* פעמון בשמאל */}
        {!isAdmin && (
          <button
            style={{
              position: "absolute",
              left: 16,
              top: "50%",
              transform: "translateY(-50%)",
              background: "none",
              border: "none",
              cursor: "pointer"
            }}
            onClick={onShowNotifications}
            aria-label="התראות"
          >
            <FaBell style={{ fontSize: "1.7em", color: "#e74c3c" }} />
            {notificationCount > 0 && (
              <span style={{
                position: "absolute",
                top: -4,
                right: -12,
                background: "#e74c3c",
                color: "#fff",
                borderRadius: "50%",
                padding: "2px 7px",
                fontSize: "0.9em",
                fontWeight: "bold"
              }}>
                {notificationCount}
              </span>
            )}
          </button>
        )}
        {/* מרכז: חוברת מקראות וחוברת מקצועי */}
        {!(isAdmin || isCommander) && (
          <div style={{
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            height: "100%",
            gap: 16
          }}>
            {/* חוברת מקראות */}
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
              <button
                style={{
                  background: "none",
                  border: "none",
                  cursor: "pointer"
                }}
                onClick={onShowBookPage}
                aria-label="חוברת מקראות"
              >
                <FaBook style={{ fontSize: "1.7em", color: "#8e44ad" }} />
              </button>
              <span style={{
                fontSize: "0.9em",
                color: "#8e44ad",
                marginTop: -10
              }}>
                חוברת מקראות ישראל
              </span>
            </div>
            {/* חוברת מקצועי */}
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
              <button
                style={{
                  background: "none",
                  border: "none",
                  cursor: "pointer"
                }}
                onClick={onShowProfessionalBookPage}
                aria-label="חוברת מקצועית"
              >
                <FaBriefcase style={{ fontSize: "1.7em", color: "#2980b9" }} />
              </button>
              <span style={{
                fontSize: "0.9em",
                color: "#2980b9",
                marginTop: -10
              }}>
                חוברת מקצועית
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Footer buttons */}
      <div style={{
        position: "fixed",
        bottom: 0,
        left: 0,
        width: "100%",
        display: "flex",
        justifyContent: "center",
        background: "#f8f8f8",
        padding: "12px 0",
        boxShadow: "0 -2px 8px rgba(0,0,0,0.04)",
        zIndex: 100
      }}>
        <button
          style={{
            margin: "0 12px",
            background: "#2ecc71",
            color: "#fff",
            border: "none",
            borderRadius: "50%",
            padding: "10px",
            fontWeight: "bold",
            cursor: "pointer",
            width: "48px",
            height: "48px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: "1.5em"
          }}
          onClick={onGoHome}
        >
          <FaHome />
        </button>
        <button
          style={{
            margin: "0 12px",
            background: "#3498db",
            color: "#fff",
            border: "none",
            borderRadius: "50%",
            padding: "10px",
            fontWeight: "bold",
            cursor: "pointer",
            width: "48px",
            height: "48px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: "1.5em"
          }}
          onClick={() => {
            onShowProfile();
          }}
        >
          <FaUser />
        </button>
        {/* Commander button */}
        {(isAdmin || isCommander) && onShowUnitProfiles && (
          <button
            style={{
              margin: "0 12px",
              background: "#f39c12",
              color: "#fff",
              border: "none",
              borderRadius: "50%",
              padding: "10px",
              fontWeight: "bold",
              cursor: "pointer",
              width: "48px",
              height: "48px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "1.5em"
            }}
            onClick={onShowUnitProfiles}
            title="חיילי היחידה"
          >
            <FaUsers />
          </button>
        )}
        {/* כפתור מעקב משימות לחייל בלבד */}
        {!(isAdmin || isCommander) && (
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
            <button
              style={{
                background: "none",
                border: "none",
                cursor: "pointer"
              }}
              onClick={() => setShowChecklist(true)}
              aria-label="מעקב משימות"
            >
              <FaBars style={{ fontSize: "1.7em", color: "#27ae60" }} />
            </button>
            <span style={{
              fontSize: "0.9em",
              color: "#27ae60",
              marginTop: -10
            }}>
              מעקב משימות
            </span>
          </div>
        )}
      </div>
    </>
  );
};

export default Sidebar;