import React, { useState } from "react";
import ProfileAvatar from "../components/ProfileAvatar";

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
  stats?: any;
}

// Props for the UserProfileCard component
interface UserProfileCardProps {
  profile: UserProfile;
  onClose?: () => void;   // Optional close handler
  onLogout?: () => void;  // Optional logout handler
}

// UserProfileCard component displays user profile info
const UserProfileCard: React.FC<UserProfileCardProps> = ({ profile, onLogout }) => {
  // State for avatar image URL
  const [avatarUrl, setAvatarUrl] = useState(
    profile.avatar && profile.avatar.data
      ? `/api/profile/avatar/${profile._id}`
      : undefined
  );

  // Handles avatar image upload
  const handleAvatarUpload = (file: File) => {
    const formData = new FormData();
    formData.append("avatar", file);

    fetch("/api/profile/avatar", {
      method: "POST",
      body: formData,
      headers: {
        Authorization: `Bearer ${localStorage.getItem("token")}`
      }
    })
      .then(res => res.json())
      .then(() => {
        // Update avatarUrl to force re-render after upload
        setAvatarUrl(`/api/profile/avatar/${profile._id}?${Date.now()}`);
      });
  };

  return (
    <div
      style={{
        maxWidth: 500,
        margin: "40px auto",
        background: "#fff",
        color: "#222",
        borderRadius: 16,
        boxShadow: "0 2px 16px #0002",
        padding: 32,
        textAlign: "center",
        position: "relative",
        minHeight: "70vh"
      }}
    >
      {/* User display name */}
      <h2 style={{ marginBottom: 8 }}>{profile.displayName}</h2>
      {/* Avatar component */}
      <ProfileAvatar avatarUrl={avatarUrl} onUpload={handleAvatarUpload} />
      {/* User email */}
      <div>{profile.email}</div>
      {/* Unit ID */}
      <div>פלוגה: {profile.unitId}</div>
      {/* Gender */}
      <div>מגדר: {profile.gender}</div>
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
          onClick={() => {
            localStorage.removeItem("token");
            if (onLogout) onLogout();
            window.location.reload();
          }}
        >
          התנתקות
        </button>
      )}
    </div>
  );
};

export default UserProfileCard;