/**
 * NewFeedPost Component
 * -----------------------------------------------------
 * Allows soldiers to create and publish new feed posts with an image and caption.
 * Handles image selection, preview, caption input, and post submission.
 * Only users with the 'soldier' role (from JWT) can see and use the post creation form.
 */

import { useState, type ChangeEvent } from "react";
import { FaCamera } from "react-icons/fa";

/**
 * Props for NewFeedPost:
 * - onPosted: Callback triggered after a successful post creation.
 */
interface NewFeedPostProps {
  onPosted: () => void;
}

/**
 * Reads the user's role from the JWT stored in localStorage.
 * Returns the role string or null if not available.
 */
function getUserRole(): string | null {
  const token = localStorage.getItem("token");
  if (!token) return null;
  try {
    const [, payloadBase64] = token.split(".");
    const payloadJson = atob(payloadBase64);
    const payload = JSON.parse(payloadJson);
    return payload.role || null;
  } catch {
    return null;
  }
}

/**
 * Main NewFeedPost component.
 * Handles state for caption, image selection, uploading status, and permission to post.
 */
export default function NewFeedPost({ onPosted }: NewFeedPostProps) {
  const [caption, setCaption] = useState("");
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const role = getUserRole();
  const canPost = role === "soldier";

  /**
   * Handles image file selection and converts it to a base64 string for preview and upload.
   */
  function handleImageChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      setImageBase64(reader.result as string);
    };
    reader.readAsDataURL(file);
  }

  /**
   * Handles post submission.
   * Sends the image and caption to the API and resets the form on success.
   */
  async function handleSubmit() {
    if (!imageBase64) {
      alert("חובה לבחור תמונה");
      return;
    }

    const token = localStorage.getItem("token");
    if (!token) {
      alert("לא נמצא טוקן");
      return;
    }

    try {
      setUploading(true);

      const res = await fetch("/api/feed/posts", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          imageUrl: imageBase64,
          caption,
        }),
      });

      if (!res.ok) {
        const txt = await res.text();
        throw new Error("שגיאה ביצירת פוסט: " + txt);
      }

      setCaption("");
      setImageBase64(null);
      onPosted();
    } catch (err) {
      console.error(err);
      alert("שגיאה בהעלאת פוסט");
    } finally {
      setUploading(false);
    }
  }

  /**
   * Renders a message if the user is not allowed to post.
   */
  if (!canPost) {
    return (
      <div className="new-post-box" style={{ opacity: 0.7 }}>
        <h3 style={{ marginBottom: 10 }}>יצירת פוסט חדש</h3>
        <p style={{ margin: 0, fontSize: 14 }}>
          רק חיילים יכולים לפרסם פוסטים בפיד.
        </p>
      </div>
    );
  }

  /**
   * Renders the post creation form, including image upload, preview, caption input, and submit button.
   */
  return (
    <div className="new-post-box">
      <h3 style={{ marginBottom: 10 }}>יצירת פוסט חדש</h3>

      <label className="upload-image-btn" style={{ marginBottom: 18 }}>
        <FaCamera size={32} color="#7c3aed" /> &nbsp;
        <span
          style={{
            fontSize: 14,
            color: "#000000ff",
            fontWeight: 500,
            textAlign: "center",
            letterSpacing: "0.5px",
          }}
        >
          העלאת תמונה
        </span>
        <input
          type="file"
          accept="image/*"
          onChange={handleImageChange}
          style={{ display: "none" }}
        />
      </label>

      {imageBase64 && (
        <img
          src={imageBase64}
          alt="preview"
          style={{
            width: "100%",
            borderRadius: 8,
            marginTop: 12,
            marginBottom: 12,
          }}
        />
      )}

      <textarea
        placeholder="כתוב כיתוב לפוסט..."
        value={caption}
        onChange={(e) => setCaption(e.target.value)}
        style={{
          width: "100%",
          minHeight: 60,
          borderRadius: 6,
          padding: 8,
          border: "1px solid #ccc",
          marginBottom: 10,
          resize: "none",
        }}
      />

      <button
        onClick={handleSubmit}
        disabled={uploading}
        style={{
          background: "#007bff",
          color: "white",
          border: "none",
          padding: "10px 16px",
          borderRadius: 6,
          cursor: "pointer",
          width: "100%",
          fontSize: 16,
        }}
      >
        {uploading ? "מעלה..." : "פרסם פוסט"}
      </button>
    </div>
  );
}