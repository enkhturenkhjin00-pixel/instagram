
"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { supabaseClient } from "@/supabase";
import "./page.css";

const supabase = supabaseClient();

export default function PublicProfilePage() {
  const { id } = useParams();
  const router = useRouter();

  const [profile, setProfile] = useState(null);
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function getProfile() {
      const { data: profileData, error: profileError } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", id)
        .maybeSingle();

      if (profileError || !profileData) {
        setLoading(false);
        return;
      }

      setProfile(profileData);

      const { data: postsData, error: postsError } = await supabase
        .from("posts")
        .select("*")
        .eq("user_id", id)
        .order("created_at", { ascending: false });

      if (!postsError) {
        setPosts(postsData || []);
      }

      setLoading(false);
    }

    if (id) {
      getProfile();
    }
  }, [id]);

  return (
    <main className="public-profile-page">
      <div className="public-profile-container">
        <button
          className="public-profile-back"
          onClick={() => router.push("/search")}
        >
          ← Back to Search
        </button>

        {loading ? (
          <p className="public-profile-message">Loading profile...</p>
        ) : !profile ? (
          <div className="public-profile-message">
            <h2>User not found</h2>
            <p>This profile may no longer exist.</p>
            <button
              className="public-profile-button"
              onClick={() => router.push("/search")}
            >
              Back to Search
            </button>
          </div>
        ) : (
          <>
            <section className="public-profile-header">
              <div className="public-profile-avatar">
                {profile.avatar_url ? (
                  <img
                    src={profile.avatar_url}
                    alt={profile.username}
                  />
                ) : (
                  <span>
                    {profile.username?.slice(0, 2).toUpperCase() || "?"}
                  </span>
                )}
              </div>

              <div className="public-profile-info">
                <h1>{profile.username}</h1>

                <div className="public-profile-stats">
                  <span>
                    <strong>{posts.length}</strong> posts
                  </span>
                </div>

                {profile.bio && (
                  <p className="public-profile-bio">
                    {profile.bio}
                  </p>
                )}
              </div>
            </section>

            <div className="public-profile-divider" />

            <section className="public-profile-posts">
              <h2>Posts</h2>

              {posts.length === 0 ? (
                <div className="public-profile-empty">
                  <h3>No posts yet</h3>
                  <p>This user hasn't shared any posts.</p>
                </div>
              ) : (
                <div className="public-profile-grid">
                  {posts.map((post) => (
                    <div
                      key={post.id}
                      className="public-profile-post"
                    >
                      <img
                        src={post.image_url}
                        alt={post.caption || "User post"}
                      />
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </main>
  );
}
