// components/CommentsModal.tsx
import React, { useEffect, useState } from "react";
import type { FeedComment } from "../types";
import "../styles/CommentsModal.css";

interface CommentsModalProps {
  postId: string;
  onClose: () => void;
  onChanged?: () => void;
}

// 🔹 עוזר קטן – לקרוא role מה־JWT ב־localStorage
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

const CommentsModal: React.FC<CommentsModalProps> = ({
  postId,
  onClose,
  onChanged,
}) => {
  const [comments, setComments] = useState<FeedComment[]>([]);
  const [newComment, setNewComment] = useState("");
  const [loading, setLoading] = useState(true);
  const [canComment, setCanComment] = useState(false);

  useEffect(() => {
    const role = getUserRole();
    setCanComment(role === "admin" || role === "commander");
  }, []);

  async function fetchComments() {
    try {
      setLoading(true);
      const token = localStorage.getItem("token");
      const res = await fetch(`/api/feed/posts/${postId}/comments`, {
        headers: {
          Authorization: token ? `Bearer ${token}` : "",
        },
      });

      const data = await res.json();
      setComments(data);
    } catch (err) {
      console.error("Error loading comments:", err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchComments();
  }, [postId]);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!newComment.trim()) return;

    try {
      const token = localStorage.getItem("token");
      const res = await fetch(`/api/feed/posts/${postId}/comments`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: token ? `Bearer ${token}` : "",
        },
        body: JSON.stringify({ text: newComment }),
      });

      if (!res.ok) throw new Error("שגיאה ביצירת תגובה");

      const created = await res.json();
      setComments((prev) => [...prev, created]);
      setNewComment("");
      onChanged?.();
    } catch (err) {
      console.error("Error creating comment:", err);
    }
  }

  return (
    <div className="comments-modal">
      <div className="comments-modal-content">
        <button className="close-btn" onClick={onClose}>
          ✕
        </button>

        <h3 className="comments-title">תגובות</h3>

        {loading ? (
          <div className="comments-loading">טוען...</div>
        ) : comments.length === 0 ? (
          <div className="comments-empty">אין עדיין תגובות לפוסט הזה</div>
        ) : (
          <div className="comments-list">
            {comments.map((c) => (
              <div key={c._id} className="comment-item">
                {/* 🔹 רק DisplayName */}
                <span className="comment-nickname">@{c.author.displayName}</span>
                <span className="comment-text">{c.text}</span>
              </div>
            ))}
          </div>
        )}

        {canComment && (
          <form onSubmit={handleSubmit} className="comment-form">
            <input
              type="text"
              placeholder="כתוב תגובה..."
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
            />
            <button type="submit">שלח</button>
          </form>
        )}
      </div>
    </div>
  );
};

export default CommentsModal;