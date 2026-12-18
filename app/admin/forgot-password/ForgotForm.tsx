"use client";

import { useActionState } from "react";
import { requestPasswordReset, type ForgotState } from "@/lib/actions/auth";

export function ForgotForm() {
  const [state, formAction, pending] = useActionState<ForgotState, FormData>(requestPasswordReset, {});

  if (state.sent) {
    return (
      <div className="auth-card">
        <p className="eyebrow">Admin</p>
        <h1>Periksa email Anda</h1>
        <p className="muted">Jika email tersebut terdaftar, tautan untuk mengatur ulang password telah dikirim. Tautan berlaku sebentar, jadi segera buka.</p>
      </div>
    );
  }

  return (
    <form action={formAction} className="auth-card">
      <p className="eyebrow">Admin</p>
      <h1>Atur ulang password</h1>
      <p className="muted">Masukkan email admin. Kami akan mengirim tautan untuk membuat password baru.</p>
      <div className="field">
        <label htmlFor="email">Email</label>
        <input id="email" name="email" type="email" autoComplete="username" required maxLength={254} />
      </div>
      {state.error && (
        <p className="form-error" role="alert">
          {state.error}
        </p>
      )}
      <button className="btn btn-primary" type="submit" disabled={pending}>
        {pending ? "Mengirim…" : "Kirim tautan"}
      </button>
    </form>
  );
}
