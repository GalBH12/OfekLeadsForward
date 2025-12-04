// pages/UnitFeedPage.tsx
import { useEffect, useState } from "react";
import type { FeedPost } from "../types";
import FeedPostCard from "../components/FeedPostCard";
import NewFeedPost from "../components/NewFeedPost";
import "../styles/FeedPage.css";

interface UnitFeedPageProps {
  /** אם true – מציגים לחייל אפשרות להעלות פוסט חדש */
  canPost?: boolean;
}

export default function UnitFeedPage({ canPost = true }: UnitFeedPageProps) {
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function fetchPosts() {
    try {
      setLoading(true);
      setError(null);

      const token = localStorage.getItem("token");
      const res = await fetch("/api/feed/posts", {
        headers: {
          Authorization: token ? `Bearer ${token}` : "",
        },
      });

      if (!res.ok) {
        const text = await res.text();
        throw new Error(`סטטוס ${res.status}: ${text}`);
      }

      const data = await res.json();
      setPosts(data);
    } catch (err: any) {
      setError(err.message || "שגיאה בטעינת הפיד");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchPosts();
  }, []);

  if (loading) {
    return (
      <div className="unit-feed">
        <div className="unit-feed-status">טוען פיד...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="unit-feed">
        <div className="unit-feed-status">שגיאה: {error}</div>
      </div>
    );
  }

  const isAdmin = false; // נניח שיש לך משתנה isAdmin
  const isCommander = false; // נניח שיש לך משתנה isCommander

  return (
    <div className="unit-feed">
      <h2>פיד היחידה</h2>

      {/* ✨ אזור יצירת פוסט חדש – נשלט ע"י canPost מההורה */}
      {canPost && !isAdmin && !isCommander && <NewFeedPost onPosted={fetchPosts} />}

      {posts.length === 0 ? (
        <div className="unit-feed-status">עדיין אין פוסטים בפיד 👀</div>
      ) : (
        posts.map((post) => (
          <FeedPostCard
            key={post._id}
            post={post}
            onChanged={fetchPosts}
          />
        ))
      )}
    </div>
  );
}