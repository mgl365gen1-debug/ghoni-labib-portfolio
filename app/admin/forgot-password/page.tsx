import type { Metadata } from "next";
import { ForgotForm } from "./ForgotForm";

export const metadata: Metadata = {
  title: "Atur Ulang Password",
  robots: { index: false, follow: false },
};

export default async function ForgotPasswordPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const sp = await searchParams;
  return (
    <main className="auth-page">
      <div className="auth-stack">
        {sp.error === "link" && (
          <p className="form-error" role="alert">Tautan tidak valid atau sudah kedaluwarsa. Minta tautan baru.</p>
        )}
        <ForgotForm />
        <a href="/admin/login" className="back-link">← Kembali ke halaman masuk</a>
      </div>
    </main>
  );
}
