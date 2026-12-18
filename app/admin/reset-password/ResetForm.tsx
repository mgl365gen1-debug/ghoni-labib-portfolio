"use client";

import { useActionState } from "react";
import { updatePassword, type ResetState } from "@/lib/actions/auth";

export function ResetForm() {
  const [state, formAction, pending] = useActionState<ResetState, FormData>(updatePassword, {});

  return (
    <form action={formAction} className="auth-card">
      <p className="eyebrow">Admin</p>
      <h1>Password baru</h1>
      <p className="muted">Minimal 10 karakter. Setelah disimpan, Anda perlu masuk ulang.</p>
      <div className="field">
        <label htmlFor="password">Password baru</label>
        <input id="password" name="password" type="password" autoComplete="new-password" required minLength={10} maxLength={128} />
      </div>
      <div className="field">
        <label htmlFor="confirm">Ulangi password</label>
        <input id="confirm" name="confirm" type="password" autoComplete="new-password" required minLength={10} maxLength={128} />
      </div>
      {state.error && (
        <p className="form-error" role="alert">
          {state.error}
        </p>
      )}
      <button className="btn btn-primary" type="submit" disabled={pending}>
        {pending ? "Menyimpan…" : "Simpan password"}
      </button>
    </form>
  );
}
