/**
 * UnitFeedPage Component
 * -----------------------------------------------------
 * Displays the unit feed page, showing posts from unit members.
 * Allows users to create new posts if permitted (canPost).
 * Fetches posts from the API and manages loading and error states.
 * Renders each post using the FeedPostCard component.
 * Supports refreshing the feed after posting or editing.
 */

import { useEffect, useState } from "react";
import type { FeedPost } from "../types";
import FeedPostCard from "../components/FeedPostCard";
import NewFeedPost from "../components/NewFeedPost";
import "../styles/FeedPage.css";

interface UnitFeedPageProps {
  /** If true – shows the option for the user to create a new post */
  canPost?: boolean;
}

export default function UnitFeedPage({ canPost = true }: UnitFeedPageProps) {
  // State for feed posts
  const [posts, setPosts] = useState<FeedPost[]>([]);
  // State for loading indicator
  const [loading, setLoading] = useState(true);
  // State for error message
  const [error, setError] = useState<string | null>(null);

  // Fetches posts from the API and updates state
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
        throw new Error(` סטטוס ${res.status}: ${text}`);
      }

      const data = await res.json();
      setPosts(data);
    } catch (err: any) {
      setError(err.message || "שגיאה בטעינת הפיד");
    } finally {
      setLoading(false);
    }
  }

  // Loads posts on initial mount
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

  // Example admin/commander flags (replace with actual logic if needed)
  const isAdmin = false;
  const isCommander = false;

  /**
   * Renders the unit feed UI, including new post creation and post list.
   */
  return (
    <div className="unit-feed">
      <h2>פיד היחידה</h2>

      {/* New post area – controlled by canPost prop */}
      {canPost && !isAdmin && !isCommander && <NewFeedPost onPosted={fetchPosts} />}

      {posts.length === 0 ? (
        <div className="unit-feed-status">אין פוסטים בפיד עדיין 👀</div>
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