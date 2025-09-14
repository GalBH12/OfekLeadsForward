import React, { useState } from "react";
import ProfileAvatar from "./ProfileAvatar";

// User profile interface
interface UserProfile {
  _id: string;
  displayName: string;
  email: string;
  avatar?: {
    data?: any;
    contentType?: string;
  };
  unitId?: string;
  rank?: string;
  serviceYears?: number;
  kaba?: number;
  gender?: string;
  motivation?: any;
  stats?: any;
}

// Props for the UserProfileCard component
interface UserProfileCardProps {
  profile: UserProfile;
  onClose?: () => void;   // Optional close handler
  onLogout?: () => void;  // Optional logout handler
}

// UserProfileCard component displays user profile info
const UserProfileCard: React.FC<UserProfileCardProps> = ({ profile, onClose, onLogout }) => {
  // State for avatar image URL
  const [avatarUrl, setAvatarUrl] = useState(
    profile.avatar && profile.avatar.data
      ? `http://192.168.1.201:3001/api/profile/avatar/${profile._id}`
      : undefined
  );

  // Handles avatar image upload
  const handleAvatarUpload = (file: File) => {
    const formData = new FormData();
    formData.append("avatar", file);

    fetch("http://192.168.1.201:3001/api/profile/avatar", {
      method: "POST",
      body: formData,
      headers: {
        Authorization: `Bearer ${localStorage.getItem("token")}`
      }
    })
      .then(res => res.json())
      .then(() => {
        // Update avatarUrl to force re-render after upload
        setAvatarUrl(`http://192.168.1.201:3001/api/profile/avatar/${profile._id}?${Date.now()}`);
      });
  };

  return (
    <div
      style={{
        maxWidth: 350,
        margin: "16px auto",
        color: "#fff",
        borderRadius: 12,
        boxShadow: "0 2px 8px #0003", // Match sidebar shadow
        padding: 24,
        textAlign: "center",
        position: "relative"
      }}
    >
      {/* Close button */}
      {onClose && (
        <button
          onClick={onClose}
          style={{
            position: "absolute",
            top: 12,
            right: 12,
            background: "#444",
            color: "#fff",
            border: "none",
            borderRadius: 6,
            padding: "6px 18px",
            cursor: "pointer"
          }}
        >
          סגור
        </button>
      )}

      {/* User display name */}
      <h2 style={{ marginBottom: 8 }}>{profile.displayName}</h2>
      {/* Avatar component */}
      <ProfileAvatar avatarUrl={avatarUrl} onUpload={handleAvatarUpload} />
      {/* User email */}
      <div>{profile.email}</div>
      {/* Unit ID */}
      <div>יחידה: {profile.unitId}</div>
      {/* Gender */}
      <div>מגדר: {profile.gender}</div>
      {/* Motivation status */}
      <div>מוטיבציה: {profile.motivation.status}</div>
      {/* Number of tests taken */}
      <div>כמות מבחנים: {profile.stats.testTaken}</div>
      {/* Rank */}
      <div>דרגה: {profile.rank || ""}</div>
      {/* Service years */}
      <div>שנות שירות: {profile.serviceYears || ""}</div>
      {/* Kaba score */}
      <div>קב"א: {profile.kaba || ""}</div>

      {/* Logout button */}
      {onLogout && (
        <button
          style={{
            marginTop: 32,
            background: "#e53e3e",
            color: "#fff",
            border: "none",
            borderRadius: 6,
            padding: "10px 24px",
            cursor: "pointer"
          }}
          onClick={onLogout}
        >
          התנתקות
        </button>
      )}
    </div>
  );
};

export default UserProfileCard;