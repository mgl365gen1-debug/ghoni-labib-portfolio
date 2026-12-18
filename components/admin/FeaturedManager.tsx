"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { reorderFeatured, setFeatured } from "@/lib/actions/projects";
import { SortableList } from "./SortableList";

export interface FeaturedItem {
  id: string;
  title: string;
  categoryName: string | null;
}

export function FeaturedManager({ featured, available }: { featured: FeaturedItem[]; available: FeaturedItem[] }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function toggle(id: string, on: boolean) {
    setError(null);
    startTransition(async () => {
      const res = await setFeatured(id, on);
      if (!res.ok) setError(res.error ?? "Gagal memperbarui featured.");
      router.refresh();
    });
  }

  return (
    <div className="featured-layout">
      {error && (
        <p className="notice notice-error" role="alert">
          {error}
        </p>
      )}

      <section className="admin-panel" aria-labelledby="featured-list-title">
        <h2 id="featured-list-title">Featured di beranda ({featured.length})</h2>
        <p className="muted">Urutan di bawah ini adalah urutan tampil di situs. Seret atau gunakan tombol panah.</p>
        {featured.length === 0 ? (
          <p className="muted">Belum ada proyek yang difeatured.</p>
        ) : (
          <SortableList
            items={featured}
            label="proyek featured"
            onReorder={(ids) => reorderFeatured(ids)}
            render={(item) => (
              <div className="project-row">
                <div className="project-row-main">
                  <strong>{item.title}</strong>
                  <div className="project-row-meta">
                    <span className="muted">{item.categoryName ?? "Tanpa kategori"}</span>
                  </div>
                </div>
                <button type="button" className="btn btn-ghost" disabled={pending} onClick={() => toggle(item.id, false)}>
                  Hapus dari featured
                </button>
              </div>
            )}
          />
        )}
      </section>

      <section className="admin-panel" aria-labelledby="available-title">
        <h2 id="available-title">Proyek published lainnya ({available.length})</h2>
        {available.length === 0 ? (
          <p className="muted">Semua proyek published sudah difeatured, atau belum ada proyek yang dipublikasikan.</p>
        ) : (
          <ul className="plain-rows">
            {available.map((item) => (
              <li key={item.id}>
                <div className="project-row">
                  <div className="project-row-main">
                    <strong>{item.title}</strong>
                    <div className="project-row-meta">
                      <span className="muted">{item.categoryName ?? "Tanpa kategori"}</span>
                    </div>
                  </div>
                  <button type="button" className="btn btn-primary" disabled={pending} onClick={() => toggle(item.id, true)}>
                    Tambahkan
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
