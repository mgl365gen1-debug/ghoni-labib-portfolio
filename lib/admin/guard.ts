import { createSupabaseServerClient } from "@/lib/supabase/server";

export type AdminClient = NonNullable<Awaited<ReturnType<typeof createSupabaseServerClient>>>;

// Dipakai di setiap server action. Middleware dan layout hanya lapis pertama;
// setiap mutasi tetap memverifikasi peran admin di sisi server.
export async function requireAdmin(): Promise<AdminClient | null> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (!isAdmin) return null;

  return supabase;
}
