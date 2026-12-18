"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { createProject } from "@/lib/actions/projects";

export function NewProjectForm() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await createProject(title);
      if (!res.ok || !res.data) {
        setError(res.ok ? "Proyek tidak dapat dibuat." : res.error);
        return;
      }
      router.push(`/admin/projects/${res.data.id}`);
    });
  }

  return (
    <form onSubmit={submit} className="admin-panel form-stack">
      <div className="field">
        <label htmlFor="new-title">Judul proyek</label>
        <input
          id="new-title"
          value={title}
          maxLength={160}
          onChange={(e) => setTitle(e.target.value)}
          required
          autoFocus
        />
        <span className="field-hint">Slug dibuat otomatis dari judul dan bisa diubah di editor.</span>
      </div>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="cta-row">
        <button type="submit" className="btn btn-primary" disabled={pending || title.trim() === ""}>
          {pending ? "Membuat…" : "Buat draft"}
        </button>
      </div>
    </form>
  );
}
