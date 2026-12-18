"use client";

import { formatSavedAt, type SaveState } from "./hooks/useAutosave";

export function SaveStatus({ state, savedAt, error }: { state: SaveState; savedAt: Date | null; error: string | null }) {
  let text = "Semua perubahan sudah tersimpan.";
  let tone = "ok";
  if (state === "pending") text = "Perubahan menunggu disimpan…";
  if (state === "saving") text = "Menyimpan draft…";
  if (state === "saved" && savedAt) text = `Draft tersimpan pukul ${formatSavedAt(savedAt)}.`;
  if (state === "error") {
    text = error ?? "Gagal menyimpan.";
    tone = "error";
  }
  if (state === "idle") text = "Belum ada perubahan.";
  return (
    <p className={`save-status save-${tone}`} role="status" aria-live="polite">
      {text}
    </p>
  );
}
