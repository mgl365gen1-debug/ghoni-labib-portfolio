"use client";

import { createBrowserClient } from "@supabase/ssr";

// Klien browser untuk mengunggah berkas ke Storage memakai sesi admin (cookie).
// Hak tulis tetap dibatasi oleh RLS pada storage.objects.
export function createSupabaseBrowserClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return null;
  return createBrowserClient(url, anonKey);
}
