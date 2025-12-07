/**
 * ProfileAvatar Component
 * -----------------------------------------------------
 * Displays a user's profile avatar image or a default icon.
 * Allows the user to upload a new avatar image by clicking the avatar.
 * Handles file selection and passes the selected file to the parent via onUpload.
 */

import React, { useRef } from "react";
import type { ProfileAvatarProps } from "../types";

const ProfileAvatar: React.FC<ProfileAvatarProps> = ({ avatarUrl, onUpload }) => {
  // Reference to the hidden file input
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Handle avatar click to open file dialog
  const handleClick = () => fileInputRef.current?.click();

  // Handle file selection and upload
  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file && onUpload) onUpload(file);
  };

  return (
    <>
      {/* If avatarUrl exists, show the image, otherwise show a default icon */}
      {avatarUrl ? (
        <img
          src={avatarUrl}
          alt="avatar"
          style={{
            width: 90,
            height: 90,
            borderRadius: "50%",
            objectFit: "cover",
            display: "block",
            margin: "0 auto 16px auto",
            cursor: "pointer"
          }}
          onClick={handleClick}
        />
      ) : (
        <div
          style={{
            width: 90,
            height: 90,
            borderRadius: "50%",
            background: "#444",
            margin: "0 auto 16px auto",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 40,
            color: "#fff",
            cursor: "pointer"
          }}
          onClick={handleClick}
        >
          👤
        </div>
      )}
      {/* Hidden file input for uploading avatar */}
      <input
        type="file"
        accept="image/*"
        style={{ display: "none" }}
        ref={fileInputRef}
        onChange={handleChange}
      />
    </>
  );
};

export default ProfileAvatar;