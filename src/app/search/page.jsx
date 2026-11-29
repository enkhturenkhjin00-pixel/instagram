
"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseClient } from "@/supabase";
import "./page.css";

const supabase = supabaseClient();

export default function Page() {
  const router = useRouter();

  const [query, setQuery] = useState("");
  const [users, setUsers] = useState([]);
  const [currentUser, setCurrentUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [searching, setSearching] = useState(false);

  const searchNumber = useRef(0);

  useEffect(() => {
    async function getUser() {
      const { data, error } = await supabase.auth.getUser();

      if (error || !data.user) {
        router.replace("/login");
        return;
      }

      setCurrentUser(data.user);
      setLoading(false);
    }

    getUser();
  }, [router]);

  async function handleQuery(e) {
    const value = e.target.value;
    setQuery(value);

    if (!value.trim()) {
      searchNumber.current++;
      setUsers([]);
      setSearching(false);
      return;
    }

    if (!currentUser) return;

    const thisSearch = ++searchNumber.current;
    setSearching(true);

    const { data, error } = await supabase
      .from("profiles")
      .select("id, username, avatar_url")
      .ilike("username", `%${value.trim()}%`)
      .neq("id", currentUser.id)
      .limit(20);

    if (thisSearch !== searchNumber.current) return;

    if (error) {
      console.log("Search error:", error);
      setUsers([]);
    } else {
      setUsers(data || []);
    }

    setSearching(false);
  }

  function openProfile(userId) {
    router.push(`/profile/${userId}`);
  }

  if (loading) {
    return <p>Loading...</p>;
  }

  return (
    <main className="search-page">
      <div className="search-container">
        <h1 className="search-title">Search</h1>

        <input
          type="text"
          value={query}
          onChange={handleQuery}
          placeholder="Search usernames..."
          className="search-input"
        />

        {searching && (
          <p className="search-message">Searching...</p>
        )}

        {!searching && query.trim() && users.length === 0 && (
          <p className="search-message">No users found.</p>
        )}

        {!query.trim() && (
          <p className="search-message">
          </p>
        )}

        <div className="search-list">
          {users.map((person) => (
            <div
              key={person.id}
              onClick={() => openProfile(person.id)}
              className="search-user"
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

              <span className="search-username">
                {person.username}
              </span>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
