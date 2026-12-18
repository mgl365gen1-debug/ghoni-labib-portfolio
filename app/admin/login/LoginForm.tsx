"use client";

import { useActionState } from "react";
import { signIn, type LoginState } from "@/lib/actions/auth";

export function LoginForm({ configured }: { configured: boolean }) {
  const [state, formAction, pending] = useActionState<LoginState, FormData>(signIn, {});

  return (
    <form action={formAction} className="auth-card">
      <p className="eyebrow">Admin</p>
      <h1>Masuk</h1>

      {!configured && (
        <p className="form-error" role="alert">
          Supabase belum dikonfigurasi.
        </p>
      )}

      <div className="field">
        <label htmlFor="email">Email</label>
        <input id="email" name="email" type="email" autoComplete="username" required maxLength={254} defaultValue={state.email ?? ""} />
      </div>

      <div className="field">
        <label htmlFor="password">Password</label>
        <input id="password" name="password" type="password" autoComplete="current-password" required minLength={8} maxLength={128} />
      </div>

      {state.error && (
        <p className="form-error" role="alert">
          {state.error}
        </p>
      )}

      <button className="btn btn-primary" type="submit" disabled={pending || !configured}>
        {pending ? "Memproses…" : "Masuk"}
      </button>
      <a href="/admin/forgot-password" className="back-link">Lupa password?</a>
    </form>
  );
}
