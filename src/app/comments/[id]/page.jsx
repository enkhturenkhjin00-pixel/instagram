
"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { supabaseClient } from "@/supabase";
import { useTheme } from "@/components/theme-provider";
import "./comments.css";

export default function CommentsPage() {
  const router = useRouter();
  const params = useParams();
  const postId = params.id;
  const supabase = supabaseClient();
  const { theme, toggleTheme } = useTheme();

  const [user, setUser] = useState(null);
  const [post, setPost] = useState(null);
  const [comments, setComments] = useState([]);
  const [profiles, setProfiles] = useState({});
  const [newComment, setNewComment] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (postId) {
      loadPage();
    }
  }, [postId]);

  async function loadPage() {
    setLoading(true);
    setError("");

    try {
      const { data: authData, error: authError } =
        await supabase.auth.getUser();

      if (authError || !authData.user) {
        router.replace("/login");
        return;
      }

      const currentUser = authData.user;
      setUser(currentUser);

      const { data: postData, error: postError } =
        await supabase
          .from("posts")
          .select("*")
          .eq("id", postId)
          .single();

      if (postError) throw postError;

      setPost(postData);

      const { data: commentData, error: commentError } =
        await supabase
          .from("comments")
          .select("*")
          .eq("post_id", postId)
          .order("created_at", { ascending: true });

      if (commentError) throw commentError;

      setComments(commentData || []);

      const userIds = [
        ...new Set([
          postData.user_id,
          currentUser.id,
          ...(commentData || []).map((comment) => comment.user_id),
        ]),
      ];

      const { data: profileData, error: profileError } =
        await supabase
          .from("profiles")
          .select("id, username, avatar_url")
          .in("id", userIds);

      if (profileError) throw profileError;

      const profileMap = {};

      (profileData || []).forEach((profile) => {
        profileMap[profile.id] = profile;
      });

      setProfiles(profileMap);
    } catch (err) {
      setError(err.message || "Could not load comments.");
    } finally {
      setLoading(false);
    }
  }

  async function submitComment(e) {
    e.preventDefault();

    const commentText = newComment.trim();

    if (!commentText || !user || sending) return;

    setSending(true);
    setError("");

    try {
      const { data, error: insertError } =
        await supabase
          .from("comments")
          .insert({
            post_id: postId,
            user_id: user.id,
            content: commentText,
          })
          .select()
          .single();

      if (insertError) throw insertError;

      setComments((previous) => [...previous, data]);
      setNewComment("");
    } catch (err) {
      setError(err.message || "Could not post comment.");
    } finally {
      setSending(false);
    }
  }

  async function deleteComment(commentId) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this comment?"
    );

    if (!confirmed) return;

    const { error: deleteError } = await supabase
      .from("comments")
      .delete()
      .eq("id", commentId)
      .eq("user_id", user.id);

    if (deleteError) {
      setError(deleteError.message);
      return;
    }

    setComments((previous) =>
      previous.filter((comment) => comment.id !== commentId)
    );
  }

  async function logOut() {
    const { error: logoutError } = await supabase.auth.signOut();

    if (logoutError) {
      setError(logoutError.message);
      return;
    }

    router.replace("/login");
  }

  function formatDate(date) {
    return new Date(date).toLocaleString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  }

  function Avatar({ profile, className = "" }) {
    if (profile?.avatar_url) {
      return (
        <img
          src={profile.avatar_url}
          alt=""
          className={`comments-avatar ${className}`}
        />
      );
    }

    return (
      <div className={`comments-avatar comments-avatar-fallback ${className}`}>
        {profile?.username?.[0]?.toUpperCase() || "?"}
      </div>
    );
  }

  const postProfile = post ? profiles[post.user_id] : null;

  return (
    <main className="instagram-page comments-page">
      <header className="instagram-header">
        <Link href="/" className="instagram-logo">
          Instagram
        </Link>

        <button className="theme-toggle" onClick={toggleTheme}>
          {theme === "light" ? "🌙 Dark mode" : "☀️ Light mode"}
        </button>
      </header>

      <div className="instagram-layout comments-layout">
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

          <button className="nav-item logout-button" onClick={logOut}>
            <span>Log out</span>
          </button>
        </aside>

        <section className="comments-main">
          {loading ? (
            <p className="feed-message">Loading comments...</p>
          ) : !post ? (
            <div className="comments-empty">
              <h2>Post not found</h2>
              <p>{error || "This post may have been deleted."}</p>
              <button onClick={() => router.push("/")}>
                Back to Home
              </button>
            </div>
          ) : (
            <article className="comments-post-card">
              <div className="comments-page-heading">
                <button
                  className="comments-back-button"
                  onClick={() => router.push("/")}
                >
                  ← Back to Home
                </button>
                <h2>Comments</h2>
              </div>

              <div className="comments-post-header">
                <Avatar profile={postProfile} />
                <strong>
                  {postProfile?.username || "Instagram user"}
                </strong>
              </div>

              <img
                src={post.image_url}
                alt={post.caption || "Instagram post"}
                className="comments-post-image"
              />

              <div className="comments-post-caption">
                <p>
                  <strong>
                    {postProfile?.username || "Instagram user"}
                  </strong>{" "}
                  {post.caption || ""}
                </p>
                <small>{formatDate(post.created_at)}</small>
              </div>

              <div className="comments-divider" />

              <section className="comments-list-section">
                <h3>Comments ({comments.length})</h3>

                {error && (
                  <p className="comments-error">{error}</p>
                )}

                {comments.length === 0 ? (
                  <div className="no-comments">
                    <h3>comment baihgu bna</h3>
                  </div>
                ) : (
                  <div className="comments-list">
                    {comments.map((comment) => {
                      const commentProfile = profiles[comment.user_id];

                      return (
                        <article className="comment-item" key={comment.id}>
                          <Avatar profile={commentProfile} />

                          <div className="comment-content">
                            <p className="comment-text">
                              <strong>
                                {commentProfile?.username || "Instagram user"}
                              </strong>{" "}
                              {comment.content}
                            </p>

                            <div className="comment-meta">
                              <span>{formatDate(comment.created_at)}</span>

                              {comment.user_id === user?.id && (
                                <button
                                  className="comment-delete-button"
                                  onClick={() => deleteComment(comment.id)}
                                >
                                  Delete
                                </button>
                              )}
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>

              <form className="comment-form" onSubmit={submitComment}>
                <Avatar profile={profiles[user?.id]} />

                <input
                  type="text"
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  placeholder="Add a comment..."
                  maxLength={1000}
                />

                <button
                  type="submit"
                  disabled={!newComment.trim() || sending}
                >
                  {sending ? "Posting..." : "Post"}
                </button>
              </form>
            </article>
          )}
        </section>
      </div>
    </main>
  );
}
