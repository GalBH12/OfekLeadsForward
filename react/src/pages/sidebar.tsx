import React from "react";
import { FaUser, FaHome, FaUsers, FaBell, FaBook } from "react-icons/fa"; // Import icons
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
  onShowBookPage: () => void; // Add this line
}

const Sidebar: React.FC<SidebarProps> = ({
  onShowProfile,
  onGoHome,
  onShowUnitProfiles,
  onShowNotifications,
  notificationCount = 0,
  onShowBookPage
}) => {
  return (
    <>
      {/* Header */}
      <div style={{
        position: "fixed",
        top: 0,
        left: 0,
        width: "100%",
        display: "flex",
        justifyContent: "flex-end",
        background: "#f8f8f8",
        padding: "8px 16px",
        boxShadow: "0 2px 8px rgba(0,0,0,0.04)",
        zIndex: 100
      }}>
        {/* Notification button */}
        <button
          style={{
            background: "none",
            border: "none",
            position: "relative",
            marginLeft: 12,
            cursor: "pointer"
          }}
          onClick={() => onShowNotifications && onShowNotifications()} // Toggle modal
          aria-label="התראות"
        >
          <FaBell style={{ fontSize: "1.7em", color: "#e74c3c" }} />
          {notificationCount > 0 && (
            <span style={{
              position: "absolute",
              top: -4,
              right: -4,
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
        {/* Book page button */}
        <button
          style={{
            background: "none",
            border: "none",
            position: "relative",
            marginLeft: 12,
            cursor: "pointer"
          }}
          onClick={onShowBookPage} // Add this handler
          aria-label="ספר המקראות"
        >
          <FaBook style={{ fontSize: "1.7em", color: "#8e44ad" }} />
        </button>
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
        {onShowUnitProfiles && (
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
      </div>
    </>
  );
};

export default Sidebar;