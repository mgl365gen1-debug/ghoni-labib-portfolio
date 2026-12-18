"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type SaveState = "idle" | "pending" | "saving" | "saved" | "error";
export type SaveResult = { ok: boolean; error?: string };

// Auto-save: perubahan ditunda (debounce), lalu disimpan satu per satu secara berurutan.
// Respons yang datang terlambat tidak pernah menimpa perubahan yang lebih baru.
export function useAutosave<T>(save: (value: T) => Promise<SaveResult>, delay = 1200) {
  const [state, setState] = useState<SaveState>("idle");
  const [error, setError] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<Date | null>(null);

  const latest = useRef<T | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const chain = useRef<Promise<void>>(Promise.resolve());
  const saveRef = useRef(save);

  useEffect(() => {
    saveRef.current = save;
  }, [save]);

  const clearTimer = useCallback(() => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
  }, []);

  const enqueue = useCallback((task: () => Promise<SaveResult>) => {
    chain.current = chain.current.then(async () => {
      setState("saving");
      try {
        const res = await task();
        if (res.ok) {
          setError(null);
          setSavedAt(new Date());
        } else {
          setError(res.error ?? "Gagal menyimpan.");
        }
        if (latest.current === null && !timer.current) setState(res.ok ? "saved" : "error");
      } catch {
        setError("Koneksi terputus. Perubahan belum tersimpan.");
        if (latest.current === null && !timer.current) setState("error");
      }
    });
    return chain.current;
  }, []);

  const flush = useCallback(() => {
    clearTimer();
    const value = latest.current;
    if (value === null) return chain.current;
    latest.current = null;
    return enqueue(() => saveRef.current(value));
  }, [clearTimer, enqueue]);

  const schedule = useCallback(
    (value: T) => {
      latest.current = value;
      setState("pending");
      clearTimer();
      timer.current = setTimeout(() => {
        timer.current = null;
        void flush();
      }, delay);
    },
    [clearTimer, delay, flush],
  );

  const cancel = useCallback(() => {
    clearTimer();
    latest.current = null;
  }, [clearTimer]);

  // Simpan perubahan yang masih tertunda saat komponen dilepas.
  useEffect(() => {
    return () => {
      if (latest.current !== null) void flush();
      clearTimer();
    };
  }, [clearTimer, flush]);

  // Peringatan sebelum meninggalkan halaman saat ada perubahan belum tersimpan.
  useEffect(() => {
    if (state !== "pending" && state !== "saving") return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [state]);

  return { state, error, savedAt, schedule, flush, enqueue, cancel };
}

export function formatSavedAt(date: Date | null): string {
  if (!date) return "";
  return date.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
}
