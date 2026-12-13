
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseClient } from "@/supabase";
import "./page.css";

const supabase = supabaseClient();

export default function SearchPage() {
  const router = useRouter();

  const [currentUser, setCurrentUser] = useState(null);
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState("");
  const [followedIds, setFollowedIds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [followingId, setFollowingId] = useState(null);

  useEffect(() => {
    loadUsers();
  }, []);

  async function loadUsers() {
    setLoading(true);

    const { data: authData, error: authError } =
      await supabase.auth.getUser();

    if (authError || !authData.user) {
      router.replace("/login");
      return;
    }

    const user = authData.user;
    setCurrentUser(user);

    const { data: profileData, error: profileError } = await supabase
      .from("profiles")
      .select("*")
      .order("username");

    if (profileError) {
      console.error(profileError.message);
    } else {
      setUsers(profileData || []);
    }

    const { data: followData, error: followError } = await supabase
      .from("follow")
      .select("followedUserID")
      .eq("followingUserID", user.id);

    if (followError) {
      console.error(followError.message);
    } else {
      setFollowedIds(
        (followData || []).map((follow) => follow.followedUserID)
      );
    }

    setLoading(false);
  }

  async function handleFollow(userId) {
    if (
      !currentUser ||
      userId === currentUser.id ||
      followingId !== null
    ) {
      return;
    }

    const isFollowing = followedIds.includes(userId);

    setFollowingId(userId);

    if (isFollowing) {
      const { error } = await supabase
        .from("follow")
        .delete()
        .eq("followingUserID", currentUser.id)
        .eq("followedUserID", userId);

      if (error) {
        console.error("Unfollow error:", error.message);
        alert(error.message);
      } else {
        setFollowedIds((previous) =>
          previous.filter((id) => id !== userId)
        );
      }
    } else {
      const { error } = await supabase
        .from("follow")
        .insert({
          followingUserID: currentUser.id,
          followedUserID: userId,
          status: "accepted",
        });

      if (error) {
        console.error("Follow error:", error.message);
        alert(error.message);
      } else {
        setFollowedIds((previous) => [...previous, userId]);
      }
    }

    setFollowingId(null);
  }

  const filteredUsers = users.filter((person) =>
    person.username?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <main className="search-page">
      <div className="search-container">
        <h1>Search</h1>

        <input
          className="search-input"
          type="text"
          placeholder="Search users..."
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />

        {loading ? (
          <p>Loading users...</p>
        ) : filteredUsers.length === 0 ? (
          <p>No users found.</p>
        ) : (
          <div className="search-users-list">
            {filteredUsers.map((person) => {
              const isFollowing = followedIds.includes(person.id);
              const isOwnProfile = person.id === currentUser?.id;

              return (
                <div className="search-user" key={person.id}>
                  <div
                    className="search-user-profile"
                    onClick={() => router.push(`/profile/${person.id}`)}
                  >
                    <div className="search-avatar">
                      {person.avatar_url ? (
                        <img
                          src={person.avatar_url}
                          alt={person.username}
                        />
                      ) : (
                        <span>
                          {person.username?.slice(0, 2).toUpperCase() || "?"}
                        </span>
                      )}
                    </div>

                    <strong>{person.username}</strong>
                  </div>

                  {!isOwnProfile && (
                    <button
                      type="button"
                      className={`search-follow-button ${
                        isFollowing ? "following" : ""
                      }`}
                      onClick={() => handleFollow(person.id)}
                      disabled={followingId !== null}
                    >
                      {followingId === person.id
                        ? "Please wait..."
                        : isFollowing
                        ? "Unfollow"
                        : "Follow"}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
