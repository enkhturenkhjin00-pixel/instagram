"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabaseClient } from "@/supabase";

export default function CreatePostPage() {
  const router = useRouter();
  const supabase = supabaseClient();

  const [file, setFile] = useState(null);
  const [caption, setCaption] = useState("");
  const [preview, setPreview] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  function chooseImage(e) {
    const selectedFile = e.target.files?.[0];

    if (!selectedFile) return;

    if (!selectedFile.type.startsWith("image/")) {
      setError("Please choose an image.");
      return;
    }

    if (selectedFile.size > 5 * 1024 * 1024) {
      setError("Your image must be smaller than 5MB.");
      return;
    }

    setError("");
    setFile(selectedFile);
    setPreview(URL.createObjectURL(selectedFile));
  }

  async function sharePost(e) {
    e.preventDefault();
    setError("");

    if (!file) {
      setError("Please choose a photo first.");
      return;
    }

    setLoading(true);

    let uploadedPath = null;

    try {
      const { data: authData, error: authError } =
        await supabase.auth.getUser();

      if (authError) throw authError;

      const user = authData.user;

      if (!user) {
        router.replace("/login");
        return;
      }

      const extension = file.name.split(".").pop()?.toLowerCase() || "jpg";
      const filePath =
        `${user.id}/posts/${Date.now()}-${crypto.randomUUID()}.${extension}`;

      const { error: uploadError } = await supabase.storage
        .from("instagram-media")
        .upload(filePath, file);

      if (uploadError) throw uploadError;

      uploadedPath = filePath;

      const { data: urlData } = supabase.storage
        .from("instagram-media")
        .getPublicUrl(filePath);

      const { error: insertError } = await supabase
        .from("posts")
        .insert({
          user_id: user.id,
          image_url: urlData.publicUrl,
          image_path: filePath,
          caption: caption.trim(),
        });

      if (insertError) throw insertError;

      router.push("/");
    } catch (err) {
      if (uploadedPath) {
        await supabase.storage
          .from("instagram-media")
          .remove([uploadedPath]);
      }

      setError(err.message || "Could not share your post.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="instagram-page">
      <header className="instagram-header">
        <Link href="/" className="instagram-logo">
          Instagram
        </Link>

        <Link href="/" className="cancel-link">
          Cancel
        </Link>
      </header>

      <section className="create-post-page">
        <h1>Create new post</h1>

        <form onSubmit={sharePost} className="create-post-card">

          {!preview ? (
            <div className="image-picker">

              <label className="choose-photo-button">
                Choose
                <input
                  type="file"
                  accept="image/*"
                  onChange={chooseImage}
                  hidden
                />
              </label>
            </div>
          ) : (
            <div className="post-preview">
              <img src={preview} alt="Post preview" />

              <button
                type="button"
                className="change-photo-button"
                onClick={() => {
                  setFile(null);
                  setPreview("");
                }}
              >
                Change photo
              </button>
            </div>
          )}

          <div className="caption-area">

            <textarea
              id="caption"
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Write a caption..."
              maxLength={2200}
            />

            <small>{caption.length}/2200</small>
          </div>

          {error && <p className="form-error">{error}</p>}

          <button
            type="submit"
            className="share-button"
            disabled={!file || loading}
          >
            {loading ? "Sharing..." : "Share"}
          </button>

        </form>
      </section>
    </main>
  );
}