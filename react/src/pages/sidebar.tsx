import React, { useState, useRef, useEffect } from "react";
import "../styles/sidebar.css";
import UserProfileCard from "../components/UserProfileCard";

// Props for the Sidebar component
interface SidebarProps {
  onLogout: () => void; // Callback for logout action
}

const Sidebar: React.FC<SidebarProps> = ({ onLogout }) => {
  // State to control sidebar open/close
  const [open, setOpen] = useState(false);
  // State to show/hide user profile
  const [showProfile, setShowProfile] = useState(false);
  // State to hold user profile data
  const [profile, setProfile] = useState(null);
  // State for error messages
  const [error, setError] = useState<string | null>(null);
  // State for user's display name
  const [displayName, setDisplayName] = useState("");
  // Ref to track touch start position for swipe gestures
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    // Allow opening/closing sidebar from browser console for debugging
    (window as any).openSidebar = () => setOpen(true);
    (window as any).closeSidebar = () => setOpen(false);
  }, []);

  useEffect(() => {
    // Fetch current user's display name from server
    fetch("http://192.168.1.201:3001/api/me", {
      headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
    })
      .then(res => res.json())
      .then(data => setDisplayName(data.displayName));
  }, []);

  // Handle touch start event for swipe gestures
  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };

  // Handle touch end event for swipe gestures
  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const touchEndX = e.changedTouches[0].clientX;
    const diff = touchStartX.current - touchEndX;

    // Swipe right-to-left to open sidebar
    if (!open && diff > 50) setOpen(true);
    // Swipe left-to-right to close sidebar
    if (open && diff < -50) setOpen(false);

    touchStartX.current = null;
  };

  // Show user profile by fetching profile data from server
  const handleShowProfile = () => {
    fetch(`http://192.168.1.201:3001/api/profile/${encodeURIComponent(displayName)}`)
      .then(res => {
        if (!res.ok) throw new Error("Profile not found");
        return res.json();
      })
      .then(data => {
        setProfile(data);
        setError(null);
        setShowProfile(true);
      })
      .catch(() => {
        setProfile(null);
        setError("לא נמצאו נתונים עבור המשתמש");
        setShowProfile(true);
      });
  };

  // Close user profile view
  const handleCloseProfile = () => {
    setShowProfile(false);
    setProfile(null);
    setError(null);
  };

  return (
    <div
      className={`sidebar-container${open ? " open" : ""}`}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Overlay message when sidebar is closed */}
      {!open && <div>החלק מימין לשמאל כדי לפתוח את התפריט</div>}
      <div className="sidebar">
        <div className="sidebar-header" style={{ textAlign: "center", marginBottom: 24 }}>
          {/* Display user's name and open profile on click */}
          <div
            style={{
              color: "blue",
              fontWeight: "bold",
              cursor: "pointer",
              marginTop: "12px",
              display: "inline-flex",
              alignItems: "center"
            }}
            onClick={handleShowProfile}
          >
            שלום, {displayName}
            {/* Down arrow next to display name */}
            <span style={{ fontSize: 18, marginRight: 6, marginLeft: 4 }}>▼</span>
          </div>
        </div>
        {/* Add logout button below the header */}
        <button
          style={{
            margin: "16px auto",
            display: "block",
            background: "#e74c3c",
            color: "#fff",
            border: "none",
            borderRadius: "6px",
            padding: "10px 24px",
            fontWeight: "bold",
            cursor: "pointer"
          }}
          onClick={() => {
            localStorage.removeItem("token");
            onLogout();
          }}
        >
          התנתק
        </button>
        {/* Show user profile card or error/loading message */}
        {showProfile && (
          <div style={{ marginTop: 24 }}>
            {error && <div style={{ color: "red" }}>{error}</div>}
            {profile && (
              <UserProfileCard
                profile={profile}
                onClose={handleCloseProfile}
                onLogout={onLogout}
              />
            )}
            {!profile && !error && <div>טוען...</div>}
          </div>
        )}
      </div>
    </div>
  );
};

export default Sidebar;