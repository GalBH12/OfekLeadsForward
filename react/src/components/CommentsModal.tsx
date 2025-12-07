/**
 * CommentsModal Component
 * -----------------------------------------------------
 * Displays a modal window for viewing and posting comments on a feed post.
 * Handles fetching, displaying, and submitting comments.
 * Only users with 'admin' or 'commander' roles (from JWT) can post comments.
 */

import React, { useEffect, useState } from "react";
import type { FeedComment } from "../types";
import "../styles/CommentsModal.css";

/**
 * Props for CommentsModal:
 * - postId: ID of the feed post to display comments for.
 * - onClose: Callback to close the modal.
 * - onChanged: Optional callback triggered when comments change.
 */
interface CommentsModalProps {
  postId: string;
  onClose: () => void;
  onChanged?: () => void;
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
 * Main CommentsModal component.
 * Handles state for comments, loading, new comment input, and permission to comment.
 */
const CommentsModal: React.FC<CommentsModalProps> = ({
  postId,
  onClose,
  onChanged,
}) => {
  // State for comments list
  const [comments, setComments] = useState<FeedComment[]>([]);
  // State for new comment input
  const [newComment, setNewComment] = useState("");
  // State for loading indicator
  const [loading, setLoading] = useState(true);
  // State for permission to comment
  const [canComment, setCanComment] = useState(false);

  /**
   * Checks user role on mount to determine if commenting is allowed.
   */
  useEffect(() => {
    const role = getUserRole();
    setCanComment(role === "admin" || role === "commander");
  }, []);

  /**
   * Fetches comments for the current post from the API.
   * Sets loading state and updates comments list.
   */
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

  /**
   * Fetch comments whenever the postId changes.
   */
  useEffect(() => {
    fetchComments();
  }, [postId]);

  /**
   * Handles submission of a new comment.
   * Sends the comment to the API and updates the comments list.
   */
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

      if (!res.ok) throw new Error("Error creating comment");

      const created = await res.json();
      setComments((prev) => [...prev, created]);
      setNewComment("");
      onChanged?.();
    } catch (err) {
      console.error("Error creating comment:", err);
    }
  }

  /**
   * Renders the modal UI, including comments list, loading state,
   * empty state, and comment form (if allowed).
   */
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
                {/* Display only the author's display name */}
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