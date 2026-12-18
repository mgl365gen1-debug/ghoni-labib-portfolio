import { createClient } from "@supabase/supabase-js";
import { getSupabaseEnv } from "./env";

// Klien tanpa cookie untuk membaca konten publik (hanya baris yang diizinkan RLS).
export function createPublicClient() {
  const env = getSupabaseEnv();
  if (!env) return null;
  return createClient(env.url, env.anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
