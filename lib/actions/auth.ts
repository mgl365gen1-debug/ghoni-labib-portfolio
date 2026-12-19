"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { loginSchema } from "@/lib/validation";

export interface LoginState {
  error?: string;
  // Email dikembalikan agar tetap terisi setelah React mengosongkan formulir.
  email?: string;
}

export async function signIn(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const rawEmail = String(formData.get("email") ?? "").slice(0, 254);
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) return { error: "Email atau password tidak valid.", email: rawEmail };

  const supabase = await createSupabaseServerClient();
  if (!supabase) return { error: "Supabase belum dikonfigurasi.", email: rawEmail };

  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return { error: "Email atau password salah.", email: rawEmail };

  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (!isAdmin) {
    await supabase.auth.signOut();
    return { error: "Email atau password salah.", email: rawEmail };
  }

  redirect("/admin");
}

export async function signOut(): Promise<void> {
  const supabase = await createSupabaseServerClient();
  await supabase?.auth.signOut();
  redirect("/admin/login");
}

// ---------- Reset password ----------

export interface ForgotState {
  sent?: boolean;
  error?: string;
}

// Selalu menjawab sama, baik email terdaftar maupun tidak, agar tidak membocorkan akun.
export async function requestPasswordReset(_prev: ForgotState, formData: FormData): Promise<ForgotState> {
  const parsed = z
    .string()
    .trim()
    .toLowerCase()
    .email()
    .max(254)
    .safeParse(formData.get("email"));
  if (!parsed.success) return { error: "Masukkan alamat email yang valid." };

  const supabase = await createSupabaseServerClient();
  if (!supabase) return { error: "Supabase belum dikonfigurasi." };

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;
  if (!siteUrl) return { error: "NEXT_PUBLIC_SITE_URL belum diatur di server." };

  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data, {
    redirectTo: `${siteUrl.replace(/\/$/, "")}/auth/callback?next=/admin/reset-password`,
  });
  if (error) return { error: "Gagal mengirim permintaan. Periksa alamat email dan coba lagi." };

  return { sent: true };
}

export interface ResetState {
  error?: string;
}

export async function updatePassword(_prev: ResetState, formData: FormData): Promise<ResetState> {
  const parsed = z
    .object({
      password: z.string().min(10, "Password minimal 10 karakter.").max(128),
      confirm: z.string(),
    })
    .refine((d) => d.password === d.confirm, { message: "Konfirmasi password tidak sama.", path: ["confirm"] })
    .safeParse({ password: formData.get("password"), confirm: formData.get("confirm") });
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const supabase = await createSupabaseServerClient();
  if (!supabase) return { error: "Supabase belum dikonfigurasi." };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Tautan tidak valid atau sudah kedaluwarsa. Minta tautan baru." };

  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (!isAdmin) return { error: "Akun ini tidak memiliki akses admin." };

  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { error: "Password tidak dapat diperbarui. Coba lagi." };

  // Sesi lama diakhiri agar masuk ulang memakai password baru.
  await supabase.auth.signOut();
  redirect("/admin/login?reset=1");
}
