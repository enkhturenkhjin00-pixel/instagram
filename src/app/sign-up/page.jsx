"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabaseClient } from "@/supabase";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function SignUpPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSignUp(e) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const supabase = supabaseClient();

      const { data, error: signUpError } =
        await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: {
              username: username.trim(),
            },
          },
        });

      if (signUpError) throw signUpError;

      if (!data.user) {
        throw new Error("Account could not be created.");
      }

      if (!data.session) {
        setError(
          "Account created, but email confirmation is still enabled. Turn it off in Supabase."
        );
        return;
      }

      const { error: profileError } = await supabase
        .from("profiles")
        .upsert({
          id: data.user.id,
          email: email.trim(),
          username: username.trim(),
        });

      if (profileError) throw profileError;

      router.replace("/profile");
    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="auth-page">
      <div className="auth-column">
        <section className="auth-card">
          <h1 className="brand">Instagram</h1>

          <form className="auth-form" onSubmit={handleSignUp}>
            <Input
              type="text"
              placeholder="Username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
            />

            <Input
              type="email"
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />

            <Input
              type="password"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={6}
              required
            />

            {error && <p className="auth-error">{error}</p>}

            <Button
              type="submit"
              disabled={loading}
              className="primary"
            >
              {loading ? "Creating account..." : "Sign up"}
            </Button>
          </form>

          <p className="auth-note">
            By signing up, you agree to our terms and privacy policy.
          </p>
        </section>

        <section className="switch-card">
          Already have an account?
          <Link href="/login">Log in</Link>
        </section>
      </div>
    </main>
  );
}