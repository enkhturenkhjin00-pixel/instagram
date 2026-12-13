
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
  const [currentUserId, setCurrentUserId] = useState(null);
  const [followers, setFollowers] = useState([]);
  const [following, setFollowing] = useState([]);
  const [loading, setLoading] = useState(true);
  const [followLoading, setFollowLoading] = useState(false);

  const isMe = currentUserId === id;

  const amIFollowing = followers.some(
    (follow) => follow.followingUserID === currentUserId
  );

  async function getFollows() {
    const { data, error } = await supabase
      .from("follow")
      .select("followingUserID, followedUserID")
      .or(`followingUserID.eq.${id},followedUserID.eq.${id}`);

    if (error) {
      console.error("Follow loading error:", error.message);
      return;
    }

    const followData = data || [];

    setFollowers(
      followData.filter((follow) => follow.followedUserID === id)
    );

    setFollowing(
      followData.filter((follow) => follow.followingUserID === id)
    );
  }

  useEffect(() => {
    async function loadPage() {
      setLoading(true);
      setProfile(null);
      setPosts([]);
      setFollowers([]);
      setFollowing([]);

      const { data: authData, error: authError } =
        await supabase.auth.getUser();

      if (authError || !authData.user) {
        router.replace("/login");
        return;
      }

      setCurrentUserId(authData.user.id);

      const { data: profileData, error: profileError } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", id)
        .maybeSingle();

      if (profileError || !profileData) {
        console.error("Profile error:", profileError?.message);
        setLoading(false);
        return;
      }

      setProfile(profileData);

      const { data: postsData, error: postsError } = await supabase
        .from("posts")
        .select("*")
        .eq("user_id", id)
        .order("created_at", { ascending: false });

      if (postsError) {
        console.error("Posts error:", postsError.message);
      } else {
        setPosts(postsData || []);
      }

      await getFollows();
      setLoading(false);
    }

    if (id) {
      loadPage();
    }
  }, [id, router]);

  async function toggleFollow() {
    if (!currentUserId || currentUserId === id || followLoading) return;

    setFollowLoading(true);

    let error;

    if (amIFollowing) {
      const result = await supabase
        .from("follow")
        .delete()
        .eq("followingUserID", currentUserId)
        .eq("followedUserID", id);

      error = result.error;
    } else {
      const result = await supabase
        .from("follow")
        .insert({
          followingUserID: currentUserId,
          followedUserID: id,
          status: "accepted",
        });

      error = result.error;
    }

    if (error) {
      console.error("Follow error:", error.message);
      alert(error.message || "Something went wrong.");
    } else {
      await getFollows();
    }

    setFollowLoading(false);
  }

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
            <p>Ene hereglegh baihgui baina</p>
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
                  <span>
                    <strong>{followers.length}</strong> followers
                  </span>
                  <span>
                    <strong>{following.length}</strong> following
                  </span>
                </div>

                {profile.bio && (
                  <p className="public-profile-bio">
                    {profile.bio}
                  </p>
                )}

                {currentUserId && !isMe && (
                  <button
                    className={`public-profile-follow ${
                      amIFollowing ? "following" : ""
                    }`}
                    onClick={toggleFollow}
                    disabled={followLoading}
                  >
                    {followLoading
                      ? "Please wait..."
                      : amIFollowing
                      ? "Unfollow"
                      : "Follow"}
                  </button>
                )}
              </div>
            </section>

            <div className="public-profile-divider" />

            <section className="public-profile-posts">
              <h2>Posts</h2>

              {posts.length === 0 ? (
                <div className="public-profile-empty">
                  <h3>No posts</h3>
                  <p>Ene hereglegch post oruulaagui baina</p>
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
