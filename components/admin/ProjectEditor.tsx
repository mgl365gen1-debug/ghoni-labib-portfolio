"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { publishProject, saveProjectDraft, setProjectStatus } from "@/lib/actions/projects";
import type { ProjectFields } from "@/lib/admin/schemas";
import { slugify } from "@/lib/slug";
import { useAutosave } from "./hooks/useAutosave";
import { ImageManager } from "./ImageManager";
import { SaveStatus } from "./SaveStatus";
import { StatusBadge, type ProjectStatus } from "./StatusBadge";
import type { ProjectImage } from "@/lib/types";

export interface TaxonomyOption {
  id: string;
  name: string;
  subcategories: { id: string; name: string }[];
}

interface Props {
  projectId: string;
  initial: ProjectFields;
  initialStatus: ProjectStatus;
  initialPending: boolean;
  images: ProjectImage[];
  categories: TaxonomyOption[];
}

const NARRATIVE_FIELDS: { key: keyof ProjectFields; label: string; hint: string }[] = [
  { key: "background", label: "Latar Belakang", hint: "Konteks proyek dan klien." },
  { key: "challenge", label: "Tantangan", hint: "Masalah atau batasan utama." },
  { key: "goal", label: "Tujuan", hint: "Hasil yang ingin dicapai." },
  { key: "process", label: "Proses Kreatif", hint: "Tahapan riset dan pengerjaan." },
  { key: "concepts", label: "Eksplorasi Konsep", hint: "Arah konsep yang dicoba." },
  { key: "result", label: "Hasil Akhir", hint: "Hasil yang diterapkan." },
];

export function ProjectEditor({ projectId, initial, initialStatus, initialPending, images, categories }: Props) {
  const router = useRouter();
  const [values, setValues] = useState<ProjectFields>(initial);
  const [softwareText, setSoftwareText] = useState(initial.software.join(", "));
  const [status, setStatus] = useState<ProjectStatus>(initialStatus);
  const [hasPending, setHasPending] = useState(initialPending);
  const [publishMessage, setPublishMessage] = useState<string | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [pendingStatus, startStatusTransition] = useTransition();
  const dirty = useRef(false);
  const slugTouched = useRef(initial.slug !== slugify(initial.title));

  const autosave = useAutosave<ProjectFields>(async (draft) => {
    const res = await saveProjectDraft(projectId, draft);
    if (res.ok) setHasPending(true);
    return res;
  });

  useEffect(() => {
    if (!dirty.current) return;
    dirty.current = false;
    autosave.schedule(values);
    // autosave.schedule stabil; hanya nilai form yang memicu penjadwalan.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [values]);

  function patch(partial: Partial<ProjectFields>) {
    dirty.current = true;
    setPublishMessage(null);
    setValues((prev) => ({ ...prev, ...partial }));
  }

  const subcategories = useMemo(
    () => categories.find((c) => c.id === values.category_id)?.subcategories ?? [],
    [categories, values.category_id],
  );

  function publish() {
    autosave.cancel();
    const payload = values;
    setPublishMessage(null);
    autosave.enqueue(async () => {
      const res = await publishProject(projectId, payload);
      if (res.ok) {
        setHasPending(false);
        setStatus("published");
        setPublishMessage("Proyek dipublikasikan dan sudah tampil di situs.");
        router.refresh();
      }
      return res;
    });
  }

  function changeStatus(next: ProjectStatus) {
    setStatusError(null);
    startStatusTransition(async () => {
      autosave.cancel();
      const res = await setProjectStatus(projectId, next);
      if (!res.ok) {
        setStatusError(res.error ?? "Status tidak dapat diubah.");
        return;
      }
      setStatus(next);
      if (next !== "published") setHasPending(false);
      router.refresh();
    });
  }

  return (
    <div className="editor">
      <header className="editor-head">
        <div>
          <Link href="/admin/projects" className="back-link">
            ← Semua proyek
          </Link>
          <h1>{values.title || "Proyek tanpa judul"}</h1>
          <div className="editor-meta">
            <StatusBadge status={status} />
            {hasPending && <span className="badge badge-pending">Ada perubahan belum dipublikasikan</span>}
          </div>
        </div>
        <div className="editor-actions">
          <SaveStatus state={autosave.state} savedAt={autosave.savedAt} error={autosave.error} />
          <button type="button" className="btn btn-primary" onClick={publish} disabled={pendingStatus}>
            {status === "published" ? "Publikasikan perubahan" : "Publikasikan"}
          </button>
        </div>
      </header>

      {publishMessage && <p className="notice notice-ok" role="status">{publishMessage}</p>}
      {statusError && <p className="notice notice-error" role="alert">{statusError}</p>}

      <div className="editor-grid">
        <div className="editor-main">
          <section className="admin-panel" aria-labelledby="basic-title">
            <h2 id="basic-title">Informasi Proyek</h2>
            <div className="form-grid">
              <div className="field">
                <label htmlFor="title">Judul</label>
                <input
                  id="title"
                  value={values.title}
                  maxLength={160}
                  onChange={(e) => {
                    const title = e.target.value;
                    patch(slugTouched.current ? { title } : { title, slug: slugify(title) });
                  }}
                />
              </div>
              <div className="field">
                <label htmlFor="slug">Slug (alamat halaman)</label>
                <input
                  id="slug"
                  value={values.slug}
                  maxLength={120}
                  onChange={(e) => {
                    slugTouched.current = true;
                    patch({ slug: e.target.value.toLowerCase() });
                  }}
                />
                <span className="field-hint">/projects/{values.slug || "…"}</span>
              </div>
              <div className="field">
                <label htmlFor="client">Klien</label>
                <input
                  id="client"
                  value={values.client ?? ""}
                  maxLength={160}
                  onChange={(e) => patch({ client: e.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor="software">Software</label>
                <input
                  id="software"
                  value={softwareText}
                  placeholder="Illustrator, Photoshop, InDesign"
                  onChange={(e) => {
                    setSoftwareText(e.target.value);
                    patch({
                      software: e.target.value
                        .split(",")
                        .map((s) => s.trim())
                        .filter(Boolean),
                    });
                  }}
                />
              </div>
              <div className="field">
                <label htmlFor="category">Kategori</label>
                <select
                  id="category"
                  value={values.category_id ?? ""}
                  onChange={(e) => patch({ category_id: e.target.value || null, subcategory_id: null })}
                >
                  <option value="">Tanpa kategori</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="subcategory">Subkategori</label>
                <select
                  id="subcategory"
                  value={values.subcategory_id ?? ""}
                  disabled={!values.category_id || subcategories.length === 0}
                  onChange={(e) => patch({ subcategory_id: e.target.value || null })}
                >
                  <option value="">Tanpa subkategori</option>
                  {subcategories.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="field">
              <label htmlFor="summary">Ringkasan</label>
              <textarea
                id="summary"
                rows={3}
                maxLength={400}
                value={values.summary ?? ""}
                onChange={(e) => patch({ summary: e.target.value })}
              />
              <span className="field-hint">{(values.summary ?? "").length}/400</span>
            </div>
          </section>

          <section className="admin-panel" aria-labelledby="case-title">
            <h2 id="case-title">Full Case Study</h2>
            {NARRATIVE_FIELDS.map((f) => (
              <div className="field" key={f.key}>
                <label htmlFor={f.key}>{f.label}</label>
                <textarea
                  id={f.key}
                  rows={5}
                  maxLength={5000}
                  value={(values[f.key] as string | null) ?? ""}
                  onChange={(e) => patch({ [f.key]: e.target.value } as Partial<ProjectFields>)}
                />
                <span className="field-hint">{f.hint} Pisahkan paragraf dengan baris kosong.</span>
              </div>
            ))}
          </section>
        </div>

        <aside className="editor-side">
          <section className="admin-panel" aria-labelledby="publish-title">
            <h2 id="publish-title">Publikasi</h2>
            <p className="muted">
              Perubahan teks disimpan otomatis sebagai draft. Draft tidak tampil di situs sampai dipublikasikan.
            </p>
            <div className="stack">
              {status !== "published" ? (
                <button type="button" className="btn btn-primary" onClick={publish}>
                  Publikasikan
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-ghost"
                  disabled={pendingStatus}
                  onClick={() => changeStatus("draft")}
                >
                  Tarik ke draft
                </button>
              )}
              {status !== "archived" && (
                <button
                  type="button"
                  className="btn btn-ghost"
                  disabled={pendingStatus}
                  onClick={() => changeStatus("archived")}
                >
                  Arsipkan
                </button>
              )}
              {status === "archived" && (
                <button
                  type="button"
                  className="btn btn-ghost"
                  disabled={pendingStatus}
                  onClick={() => changeStatus("draft")}
                >
                  Pulihkan ke draft
                </button>
              )}
            </div>
          </section>

          <section className="admin-panel" aria-labelledby="images-title">
            <h2 id="images-title">Gambar</h2>
            <ImageManager projectId={projectId} initialImages={images} />
          </section>
        </aside>
      </div>
    </div>
  );
}
