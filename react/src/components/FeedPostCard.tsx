// components/FeedPostCard.tsx
import { useState, useEffect } from "react";
import type { FeedPost } from "../types";
import CommentsModal from "./CommentsModal";

interface Props {
  post: FeedPost;
  onChanged?: () => void;
}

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

export default function FeedPostCard({ post, onChanged }: Props) {
  const [likesCount, setLikesCount] = useState(post.likesCount);
  const [showComments, setShowComments] = useState(false);
  const [canLike, setCanLike] = useState(false);

  useEffect(() => {
    const role = getUserRole();
    setCanLike(role === "admin" || role === "commander");
  }, []);

  async function handleLike() {
    if (!canLike) return;

    const token = localStorage.getItem("token");
    if (!token) return;

    try {
      const res = await fetch(`/api/feed/posts/${post._id}/like`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) throw new Error("שגיאה בלייק");

      const data = await res.json();
      setLikesCount(data.likesCount);
      onChanged?.();
    } catch (err) {
      console.error(err);
    }
  }

  return (
    <div className="feed-post-card">
      <div className="feed-post-header">
        {/* 🔹 כאן – רק displayName */}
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