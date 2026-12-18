import type { Metadata } from "next";
import { ResetForm } from "./ResetForm";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Password Baru",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function ResetPasswordPage() {
  const supabase = await createSupabaseServerClient();
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;

  return (
    <main className="auth-page">
      {user ? (
        <ResetForm />
      ) : (
        <div className="auth-card">
          <p className="eyebrow">Admin</p>
          <h1>Tautan tidak aktif</h1>
          <p className="muted">Tautan reset password tidak valid atau sudah kedaluwarsa.</p>
          <a className="btn btn-primary" href="/admin/forgot-password">Minta tautan baru</a>
        </div>
      )}
    </main>
  );
}
