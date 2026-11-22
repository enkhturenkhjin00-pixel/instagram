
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
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadFeed();
  }, []);

  async function loadFeed() {
    setLoading(true);

    const { data: authData, error: authError } =
      await supabase.auth.getUser();

    if (authError || !authData.user) {
      router.replace("/login");
      return;
    }

    setUser(authData.user);

    const { data: postData, error: postError } = await supabase
      .from("posts")
      .select("*")
      .order("created_at", { ascending: false });

    if (postError) {
      console.error(postError);
      setLoading(false);
      return;
    }

    setPosts(postData || []);

    const userIds = [
      ...new Set((postData || []).map((post) => post.user_id)),
    ];

    if (userIds.length > 0) {
      const { data: profileData, error: profileError } =
        await supabase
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

    setLoading(false);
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

          <Link href="/profile" className="nav-item">
            <span>Profile</span>
          </Link>

          <Link href="/create-post" className="nav-item">
            <span>Create post</span>
          </Link>

          <button
            className="nav-item logout-button"
            onClick={logOut}
          >
            <span>Log out</span>
          </button>
        </aside>

        <section className="instagram-feed">
          {loading ? (
            <p className="feed-message">Loading posts...</p>
          ) : posts.length === 0 ? (
            <div className="empty-feed">
              <h2>Post oruulare</h2>
              <Link href="/create-post" className="share-button">
                Create a post
              </Link>
            </div>
          ) : (
            posts.map((post) => {
              const profile = profiles[post.user_id];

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
                    <Link
                      href={`/comments/${post.id}`}
                      className="comment-icon-link"
                      aria-label="View comments"
                      title="Comments"
                    >
                      <svg
                        width="25"
                        height="25"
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
            })
          )}
        </section>
      </div>
    </main>
  );
}
