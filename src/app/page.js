
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabaseClient } from "@/supabase";
import { useTheme } from "@/components/theme-provider";

export default function HomePage() {
  const router = useRouter();
  const supabase = supabaseClient();
  const { theme, toggleTheme } = useTheme();

  const [user, setUser] = useState(null);
  const [posts, setPosts] = useState([]);
  const [profiles, setProfiles] = useState({});
  const [likedPostIds, setLikedPostIds] = useState([]);
  const [likeCounts, setLikeCounts] = useState({});
  const [commentCounts, setCommentCounts] = useState({});
  const [loadingLikes, setLoadingLikes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    loadFeed();
  }, []);

  async function loadFeed() {
    setLoading(true);
    setErrorMessage("");

    const { data: authData, error: authError } =
      await supabase.auth.getUser();

    if (authError || !authData.user) {
      router.replace("/login");
      return;
    }

    const currentUser = authData.user;
    setUser(currentUser);

    const { data: postData, error: postError } = await supabase
      .from("posts")
      .select("*")
      .order("created_at", { ascending: false });

    if (postError) {
      console.error("Posts error:", postError);
      setErrorMessage("Could not load posts. Please try again.");
      setLoading(false);
      return;
    }

    const postList = postData || [];
    setPosts(postList);

    const postIds = postList.map((post) => post.id);
    const userIds = [...new Set(postList.map((post) => post.user_id))];

    if (userIds.length > 0) {
      const { data: profileData, error: profileError } = await supabase
        .from("profiles")
        .select("id, username, avatar_url")
        .in("id", userIds);

      if (!profileError) {
        const profileMap = {};

        (profileData || []).forEach((profile) => {
          profileMap[profile.id] = profile;
        });

        setProfiles(profileMap);
      }
    }

    if (postIds.length > 0) {
      const [likesResult, commentsResult] = await Promise.all([
        supabase
          .from("likes")
          .select("post_id, user_id")
          .in("post_id", postIds),

        supabase
          .from("comments")
          .select("post_id")
          .in("post_id", postIds),
      ]);

      if (likesResult.error) {
        console.error("Likes error:", likesResult.error);
        setErrorMessage("Like haruulj chadsangue");
      } else {
        const counts = {};
        const currentUserLikes = [];

        postIds.forEach((id) => {
          counts[id] = 0;
        });

        (likesResult.data || []).forEach((like) => {
          counts[like.post_id] = (counts[like.post_id] || 0) + 1;

          if (like.user_id === currentUser.id) {
            currentUserLikes.push(like.post_id);
          }
        });

        setLikeCounts(counts);
        setLikedPostIds(currentUserLikes);
      }

      if (commentsResult.error) {
        console.error("Comments count error:", commentsResult.error);
        setCommentCounts({});
      } else {
        const counts = {};

        postIds.forEach((id) => {
          counts[id] = 0;
        });

        (commentsResult.data || []).forEach((comment) => {
          counts[comment.post_id] = (counts[comment.post_id] || 0) + 1;
        });

        setCommentCounts(counts);
      }
    } else {
      setLikeCounts({});
      setLikedPostIds([]);
      setCommentCounts({});
    }

    setLoading(false);
  }

  async function toggleLike(postId) {
    if (!user || loadingLikes.includes(postId)) return;

    setErrorMessage("");
    setLoadingLikes((previous) => [...previous, postId]);

    const isLiked = likedPostIds.includes(postId);

    if (isLiked) {
      const { error } = await supabase
        .from("likes")
        .delete()
        .eq("post_id", postId)
        .eq("user_id", user.id);

      if (error) {
        console.error("Unlike error:", error);
        setErrorMessage("Could not remove your like. Please try again.");
      } else {
        setLikedPostIds((previous) =>
          previous.filter((id) => id !== postId)
        );

        setLikeCounts((previous) => ({
          ...previous,
          [postId]: Math.max((previous[postId] || 0) - 1, 0),
        }));
      }
    } else {
      const { error } = await supabase.from("likes").insert({
        post_id: postId,
        user_id: user.id,
      });

      if (error) {
        console.error("Like error:", error);
        setErrorMessage("Like darj chadsangue");
      } else {
        setLikedPostIds((previous) => [...previous, postId]);

        setLikeCounts((previous) => ({
          ...previous,
          [postId]: (previous[postId] || 0) + 1,
        }));
      }
    }

    setLoadingLikes((previous) =>
      previous.filter((id) => id !== postId)
    );
  }

  async function logOut() {
    await supabase.auth.signOut();
    router.replace("/login");
  }

  return (
    <main className="instagram-page">
      <header className="instagram-header">
        <Link href="/" className="instagram-logo">
          Instagram
        </Link>

        <button className="theme-toggle" onClick={toggleTheme}>
          {theme === "light" ? "🌙 Dark mode" : "☀️ Light mode"}
        </button>
      </header>

      <div className="instagram-layout">
        <aside className="instagram-sidebar">
          <Link href="/" className="nav-item">
            <span>Home</span>
          </Link>

          <Link href="/search" className="nav-item">
            <span>Search</span>
          </Link>

          <Link href="/profile" className="nav-item">
            <span>Profile</span>
          </Link>

          <Link href="/create-post" className="nav-item">
            <span>Create post</span>
          </Link>

          <button className="nav-item logout-button" onClick={logOut}>
            <span>Log out</span>
          </button>
        </aside>

        <section className="instagram-feed">
          {loading ? (
            <p className="feed-message">Loading posts...</p>
          ) : errorMessage && posts.length === 0 ? (
            <p className="feed-message">{errorMessage}</p>
          ) : posts.length === 0 ? (
            <div className="empty-feed">
              <h2>Post oruulare</h2>
              <Link href="/create-post" className="share-button">
                Create a post
              </Link>
            </div>
          ) : (
            <>
              {errorMessage && (
                <p className="feed-error">{errorMessage}</p>
              )}

              {posts.map((post) => {
                const profile = profiles[post.user_id];
                const isLiked = likedPostIds.includes(post.id);
                const isLikeLoading = loadingLikes.includes(post.id);

                return (
                  <article className="feed-post" key={post.id}>
                    <div className="post-header">
                      {profile?.avatar_url ? (
                        <img
                          src={profile.avatar_url}
                          className="post-avatar"
                          alt=""
                        />
                      ) : (
                        <div className="post-avatar post-avatar-fallback">
                          {profile?.username?.[0]?.toUpperCase() || "?"}
                        </div>
                      )}

                      <strong>
                        {profile?.username || "Instagram user"}
                      </strong>
                    </div>

                    <img
                      src={post.image_url}
                      className="feed-post-image"
                      alt={post.caption || "Instagram post"}
                    />

                    <div className="feed-post-actions">
                      <button
                        type="button"
                        className={`like-button ${isLiked ? "liked" : ""}`}
                        onClick={() => toggleLike(post.id)}
                        disabled={isLikeLoading}
                        aria-label={isLiked ? "Unlike post" : "Like post"}
                        title={isLiked ? "Unlike" : "Like"}
                      >
                        <svg
                          width="27"
                          height="27"
                          viewBox="0 0 24 24"
                          fill={isLiked ? "currentColor" : "none"}
                          stroke="currentColor"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8z" />
                        </svg>
                      </button>

                      <Link
                        href={`/comments/${post.id}`}
                        className="comment-icon-link"
                        aria-label="View comments"
                        title="Comments"
                      >
                        <svg
                          width="26"
                          height="26"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8v.5z" />
                        </svg>
                      </Link>
                    </div>

                    <div className="post-counts">
                      <span>
                        {likeCounts[post.id] || 0}{" "}
                        {(likeCounts[post.id] || 0) === 1 ? "like" : "likes"}
                      </span>

                      <Link href={`/comments/${post.id}`}>
                        {commentCounts[post.id] || 0}{" "}
                        {(commentCounts[post.id] || 0) === 1
                          ? "comment"
                          : "comments"}
                      </Link>
                    </div>

                    <div className="post-details">
                      <p className="post-caption">
                        <strong>{profile?.username || "User"}</strong>{" "}
                        {post.caption}
                      </p>

                      <small>
                        {new Date(post.created_at).toLocaleDateString()}
                      </small>
                    </div>
                  </article>
                );
              })}
            </>
          )}
        </section>
      </div>
    </main>
  );
}
