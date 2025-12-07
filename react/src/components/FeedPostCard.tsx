/**
 * FeedPostCard Component
 * -----------------------------------------------------
 * Displays a single feed post, including author, image, caption, likes, and comments.
 * Handles like actions and opens a modal for viewing and posting comments.
 * Only users with 'admin' or 'commander' roles (from JWT) can like posts.
 */

import { useState, useEffect } from "react";
import type { FeedPost } from "../types";
import CommentsModal from "./CommentsModal";

/**
 * Props for FeedPostCard:
 * - post: The feed post object to display.
 * - onChanged: Optional callback triggered when likes or comments change.
 */
interface Props {
  post: FeedPost;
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
 * Main FeedPostCard component.
 * Handles state for likes, comments modal, and permission to like.
 */
export default function FeedPostCard({ post, onChanged }: Props) {
  // State for number of likes
  const [likesCount, setLikesCount] = useState(post.likesCount);
  // State for showing comments modal
  const [showComments, setShowComments] = useState(false);
  // State for permission to like
  const [canLike, setCanLike] = useState(false);

  /**
   * Checks user role on mount to determine if liking is allowed.
   */
  useEffect(() => {
    const role = getUserRole();
    setCanLike(role === "admin" || role === "commander");
  }, []);

  /**
   * Handles like button click.
   * Sends like request to API and updates likes count.
   */
  async function handleLike() {
    if (!canLike) return;

    const token = localStorage.getItem("token");
    if (!token) return;

    try {
      const res = await fetch(`/api/feed/posts/${post._id}/like`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) throw new Error("Failed to like post");

      const data = await res.json();
      setLikesCount(data.likesCount);
      onChanged?.();
    } catch (err) {
      console.error(err);
    }
  }

  /**
   * Renders the feed post card UI, including author, image, caption,
   * like button, likes count, and comments modal.
   */
  return (
    <div className="feed-post-card">
      <div className="feed-post-header">
        <span className="nickname">@{post.author.displayName}</span>
      </div>

      <div className="feed-post-image">
        <img src={post.imageUrl} alt={post.caption || "פוסט"} />
      </div>

      {post.caption && <div className="feed-post-caption">{post.caption}</div>}

      <div className="feed-post-actions">
        {canLike && <button onClick={handleLike}>❤️ לייק</button>}
        <span>{likesCount} לייקים</span>
        <button onClick={() => setShowComments(true)}>
          תגובות ({post.commentsCount})
        </button>
      </div>

      {showComments && (
        <CommentsModal
          postId={post._id}
          onClose={() => setShowComments(false)}
          onChanged={onChanged}
        />
      )}
    </div>
  );
}