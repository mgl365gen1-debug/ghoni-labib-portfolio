"use client";

import { useState, useTransition } from "react";
import { cleanupOrphanImages, type OrphanScanResult } from "@/lib/actions/maintenance";

export function OrphanCleanup() {
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<OrphanScanResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  function run() {
    if (!window.confirm("Hapus berkas gambar di Storage yang tidak lagi dipakai proyek mana pun? Berkas yang diunggah kurang dari 1 jam lalu tidak disentuh.")) return;
    setError(null);
    setResult(null);
    startTransition(async () => {
      const res = await cleanupOrphanImages();
      if (res.ok && res.data) setResult(res.data);
      else if (!res.ok) setError(res.error);
    });
  }

  return (
    <div className="stack">
      <p className="muted">
        Memindai folder <code>projects/</code> di Storage dan menghapus berkas yang tidak tercatat di tabel gambar. Berkas
        yang lebih baru dari 1 jam dibiarkan agar unggahan yang sedang berjalan tidak ikut terhapus.
      </p>
      <div className="cta-row">
        <button type="button" className="btn btn-ghost" onClick={run} disabled={pending}>
          {pending ? "Memindai…" : "Periksa dan bersihkan berkas yatim"}
        </button>
      </div>
      {result && (
        <p className="notice notice-ok" role="status">
          Dipindai {result.scanned} berkas. Dihapus {result.removed} berkas yatim.
          {result.truncated && " Pemindaian dibatasi; jalankan lagi untuk melanjutkan."}
        </p>
      )}
      {error && (
        <p className="notice notice-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
