
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseClient } from "@/supabase";
import "./profile.css";

export default function ProfilePage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [posts, setPosts] = useState([]);
  const [followers, setFollowers] = useState([]);
  const [following, setFollowing] = useState([]);
  const [bio, setBio] = useState("");
  const [editingBio, setEditingBio] = useState(false);
  const [avatarFile, setAvatarFile] = useState(null);
  const [editingPost, setEditingPost] = useState(null);
  const [editCaption, setEditCaption] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const supabase = supabaseClient();

  useEffect(() => {
    loadPage();
  }, []);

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

      const { data: profileData, error: profileError } =
        await supabase
          .from("profiles")
          .select("*")
          .eq("id", currentUser.id)
          .maybeSingle();

      if (profileError) throw profileError;

      let currentProfile = profileData;

      if (!currentProfile) {
        const { data: newProfile, error: createError } =
          await supabase
            .from("profiles")
            .upsert({
              id: currentUser.id,
              email: currentUser.email,
              username:
                currentUser.user_metadata?.username ||
                currentUser.email?.split("@")[0] ||
                "user",
              bio: "",
            })
            .select()
            .single();

        if (createError) throw createError;
        currentProfile = newProfile;
      }

      setProfile(currentProfile);
      setBio(currentProfile.bio || "");

      const { data: postData, error: postsError } =
        await supabase
          .from("posts")
          .select("*")
          .eq("user_id", currentUser.id)
          .order("created_at", { ascending: false });

      if (postsError) throw postsError;

      setPosts(postData || []);

      const { data: followData, error: followError } =
        await supabase
          .from("follow")
          .select("followingUserID, followedUserID")
          .or(
            `followingUserID.eq.${currentUser.id},followedUserID.eq.${currentUser.id}`
          );

      if (followError) throw followError;

      const allFollows = followData || [];

      setFollowers(
        allFollows.filter(
          (follow) => follow.followedUserID === currentUser.id
        )
      );

      setFollowing(
        allFollows.filter(
          (follow) => follow.followingUserID === currentUser.id
        )
      );
    } catch (err) {
      setError(err.message || "Could not load profile.");
    } finally {
      setLoading(false);
    }
  }

  async function uploadImage(file, folder) {
    if (!file) return null;

    if (!file.type.startsWith("image/")) {
      throw new Error("Please choose an image file.");
    }

    if (file.size > 5 * 1024 * 1024) {
      throw new Error("Images must be smaller than 5 MB.");
    }

    const extension = file.name.split(".").pop().toLowerCase();
    const path = `${user.id}/${folder}/${Date.now()}-${crypto.randomUUID()}.${extension}`;

    const { error: uploadError } = await supabase.storage
      .from("instagram-media")
      .upload(path, file, {
        contentType: file.type,
        upsert: false,
      });

    if (uploadError) throw uploadError;

    const { data } = supabase.storage
      .from("instagram-media")
      .getPublicUrl(path);

    return {
      path,
      url: data.publicUrl,
    };
  }

  async function changeAvatar(e) {
    e.preventDefault();
    if (!avatarFile || !user) return;

    setSaving(true);
    setError("");
    setMessage("");

    try {
      const uploaded = await uploadImage(avatarFile, "avatars");

      const { data, error: updateError } = await supabase
        .from("profiles")
        .upsert({
          id: user.id,
          email: user.email,
          username:
            profile?.username ||
            user.user_metadata?.username ||
            user.email?.split("@")[0] ||
            "user",
          bio: profile?.bio || "",
          avatar_url: uploaded.url,
          avatar_path: uploaded.path,
        })
        .select()
        .single();

      if (updateError) throw updateError;

      if (profile?.avatar_path) {
        await supabase.storage
          .from("instagram-media")
          .remove([profile.avatar_path]);
      }

      setProfile(data);
      setAvatarFile(null);
      setMessage("Profile picture updated!");
    } catch (err) {
      setError(err.message || "Could not change profile picture.");
    } finally {
      setSaving(false);
    }
  }

  async function saveBio(e) {
    e.preventDefault();
    if (!user) return;

    setSaving(true);
    setError("");
    setMessage("");

    try {
      const updatedBio = bio.trim();

      const { data, error: updateError } = await supabase
        .from("profiles")
        .upsert({
          id: user.id,
          email: user.email,
          username:
            profile?.username ||
            user.user_metadata?.username ||
            user.email?.split("@")[0] ||
            "user",
          bio: updatedBio,
        })
        .select()
        .single();

      if (updateError) throw updateError;

      setProfile(data);
      setBio(data.bio || "");
      setEditingBio(false);
      setMessage("Bio saved!");
    } catch (err) {
      setError(err.message || "Could not save bio.");
    } finally {
      setSaving(false);
    }
  }

  async function saveCaption(postId) {
    setSaving(true);
    setError("");
    setMessage("");

    try {
      const { data, error: updateError } = await supabase
        .from("posts")
        .update({ caption: editCaption.trim() })
        .eq("id", postId)
        .eq("user_id", user.id)
        .select()
        .single();

      if (updateError) throw updateError;

      setPosts((previous) =>
        previous.map((post) =>
          post.id === postId ? data : post
        )
      );

      setEditingPost(null);
      setEditCaption("");
      setMessage("Caption updated!");
    } catch (err) {
      setError(err.message || "Could not update caption.");
    } finally {
      setSaving(false);
    }
  }

  async function deletePost(post) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this post?"
    );

    if (!confirmed) return;

    setSaving(true);
    setError("");
    setMessage("");

    try {
      const { error: deleteError } = await supabase
        .from("posts")
        .delete()
        .eq("id", post.id)
        .eq("user_id", user.id);

      if (deleteError) throw deleteError;

      setPosts((previous) =>
        previous.filter((item) => item.id !== post.id)
      );

      if (post.image_path) {
        const { error: storageError } = await supabase.storage
          .from("instagram-media")
          .remove([post.image_path]);

        if (storageError) {
          setMessage("Post deleted, but its image could not be removed.");
        } else {
          setMessage("Post deleted!");
        }
      } else {
        setMessage("Post deleted!");
      }
    } catch (err) {
      setError(err.message || "Could not delete post.");
    } finally {
      setSaving(false);
    }
  }

  async function logOut() {
    const { error: logoutError } = await supabase.auth.signOut();

    if (logoutError) {
      setError(logoutError.message);
      return;
    }

    router.replace("/login");
  }

  if (loading) {
    return <main className="profile-loading">Loading Instagram...</main>;
  }

  if (!user || !profile) {
    return (
      <main className="profile-loading">
        {error || "Could not load profile."}
      </main>
    );
  }

  const username =
    profile.username ||
    user.email?.split("@")[0] ||
    "user";

  return (
    <main className="profile-page">
      <header className="profile-topbar">
        <h2>My Profile</h2>

        <div className="profile-topbar-actions">
          <button
            type="button"
            className="home-button"
            onClick={() => router.push("/")}
          >
            ← Home
          </button>

          <button
            type="button"
            className="home-button"
            onClick={() => router.push("/search")}
          >
            Search
          </button>

          <button
            type="button"
            className="home-button"
            onClick={() => router.push("/create-post")}
          >
            Create Post
          </button>

          <button className="logout-button" onClick={logOut}>
            Log out
          </button>
        </div>
      </header>

      <div className="profile-container">
        <section className="profile-header">
          <div className="avatar-section">
            <img
              className="profile-avatar"
              src={
                profile.avatar_url ||
                "https://placehold.co/150x150?text=Profile"
              }
              alt="Profile picture"
            />

            <form onSubmit={changeAvatar} className="avatar-form">
              <label htmlFor="avatar-image">
                Change profile picture
              </label>

              <input
                id="avatar-image"
                type="file"
                accept="image/*"
                onChange={(e) =>
                  setAvatarFile(e.target.files?.[0] || null)
                }
              />

              {avatarFile && (
                <button type="submit" disabled={saving}>
                  {saving ? "Uploading..." : "Save picture"}
                </button>
              )}
            </form>
          </div>

          <div className="profile-information">
            <h1>{username}</h1>

            <div className="profile-stats">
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

            <p className="profile-email">{user.email}</p>

            {!editingBio ? (
              <div className="bio-display">
                <p className="profile-bio">
                  {profile.bio?.trim() || "No bio yet."}
                </p>

                <button
                  type="button"
                  className="small-action"
                  onClick={() => setEditingBio(true)}
                >
                  Edit bio
                </button>
              </div>
            ) : (
              <form onSubmit={saveBio} className="bio-form">
                <textarea
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Write something about yourself..."
                  maxLength={150}
                  rows={3}
                />

                <p>{bio.length}/150 characters</p>

                <button type="submit" disabled={saving}>
                  {saving ? "Saving..." : "Save bio"}
                </button>

                <button
                  type="button"
                  className="cancel-action"
                  onClick={() => {
                    setBio(profile.bio || "");
                    setEditingBio(false);
                  }}
                >
                  Cancel
                </button>
              </form>
            )}
          </div>
        </section>

        <button
          type="button"
          className="create-post-button"
          onClick={() => router.push("/create-post")}
        >
          + Create Post
        </button>

        {error && <p className="profile-error">{error}</p>}
        {message && <p className="profile-message">{message}</p>}

        <section className="posts-section">
          <h2>Posts</h2>

          {posts.length === 0 ? (
            <div className="empty-posts">
              <p>You haven't shared any posts yet.</p>
            </div>
          ) : (
            <div className="posts-grid">
              {posts.map((post) => (
                <article className="profile-post" key={post.id}>
                  <img
                    className="profile-post-image"
                    src={post.image_url}
                    alt={post.caption || "Instagram post"}
                  />

                  <div className="post-details">
                    {editingPost === post.id ? (
                      <div className="edit-caption-form">
                        <textarea
                          value={editCaption}
                          onChange={(e) =>
                            setEditCaption(e.target.value)
                          }
                          maxLength={2200}
                          rows={3}
                        />

                        <button
                          onClick={() => saveCaption(post.id)}
                          disabled={saving}
                        >
                          Save caption
                        </button>

                        <button
                          className="cancel-action"
                          onClick={() => setEditingPost(null)}
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <>
                        <p className="post-caption">
                          {post.caption || "No caption"}
                        </p>

                        <div className="post-actions">
                          <button
                            onClick={() => {
                              setEditingPost(post.id);
                              setEditCaption(post.caption || "");
                            }}
                          >
                            Edit caption
                          </button>

                          <button
                            className="delete-action"
                            onClick={() => deletePost(post)}
                            disabled={saving}
                          >
                            Delete
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
