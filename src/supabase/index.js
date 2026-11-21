"use client";

import { createClient } from "@supabase/supabase-js";

let supabase;

export function supabaseClient() {
  if (supabase) return supabase;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !key) {
    throw new Error("Missing Supabase environment variables.");
  }

  supabase = createClient(url, key);

  return supabase;
}