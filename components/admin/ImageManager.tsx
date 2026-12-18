"use client";

import { useRef, useState, type DragEvent } from "react";
import { addProjectImages, deleteProjectImage, reorderProjectImages, updateProjectImage } from "@/lib/actions/projects";
import { IMAGE_KINDS, type ImageKind } from "@/lib/admin/schemas";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import { storageUrl } from "@/lib/storage";
import type { ProjectImage } from "@/lib/types";
import { SortableList } from "./SortableList";

const MAX_BYTES = 10 * 1024 * 1024;
const ACCEPTED: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

const KIND_LABEL: Record<ImageKind, string> = {
  cover: "Cover",
  concept: "Konsep",
  mockup: "Mockup",
  process: "Proses",
  result: "Hasil",
};

function sortByOrder(list: ProjectImage[]) {
  return [...list].sort((a, b) => a.sort_order - b.sort_order);
}

export function ImageManager({ projectId, initialImages }: { projectId: string; initialImages: ProjectImage[] }) {
  const [images, setImages] = useState<ProjectImage[]>(sortByOrder(initialImages));
  const [batchKind, setBatchKind] = useState<ImageKind>("process");
  const [progress, setProgress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  async function uploadFiles(fileList: FileList | File[]) {
    setError(null);
    const files = Array.from(fileList);
    if (files.length === 0) return;

    const invalid = files.find((f) => !ACCEPTED[f.type]);
    if (invalid) {
      setError(`Format "${invalid.name}" tidak didukung. Gunakan JPG, PNG, WebP, atau GIF.`);
      return;
    }
    const tooLarge = files.find((f) => f.size > MAX_BYTES);
    if (tooLarge) {
      setError(`"${tooLarge.name}" melebihi 10 MB.`);
      return;
    }
    if (images.length + files.length > 30) {
      setError("Maksimal 30 gambar per proyek.");
      return;
    }

    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      setError("Supabase belum dikonfigurasi.");
      return;
    }

    const uploaded: string[] = [];
    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        setProgress(`Mengunggah ${i + 1} dari ${files.length}…`);
        const path = `projects/${projectId}/${batchKind}/${crypto.randomUUID()}.${ACCEPTED[file.type]}`;
        const { error: uploadError } = await supabase.storage
          .from("portfolio")
          .upload(path, file, { contentType: file.type, cacheControl: "3600", upsert: false });
        if (uploadError) throw new Error(`Gagal mengunggah "${file.name}": ${uploadError.message}`);
        uploaded.push(path);
      }

      setProgress("Menyimpan ke daftar gambar…");
      const res = await addProjectImages({
        projectId,
        items: uploaded.map((storage_path) => ({ storage_path, kind: batchKind })),
      });
      if (!res.ok) throw new Error(res.error);
      setImages((prev) => sortByOrder([...prev, ...(res.data ?? [])]));
    } catch (err) {
      // Berkas yatim dibersihkan agar Storage tidak menyimpan gambar tanpa catatan.
      if (uploaded.length > 0) await supabase.storage.from("portfolio").remove(uploaded);
      setError(err instanceof Error ? err.message : "Unggah gagal.");
    } finally {
      setProgress(null);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files.length > 0) void uploadFiles(e.dataTransfer.files);
  }

  async function updateImage(id: string, input: { kind?: ImageKind; caption?: string }) {
    setError(null);
    const res = await updateProjectImage(id, input);
    if (!res.ok) {
      setError(res.error ?? "Gagal memperbarui gambar.");
      return;
    }
    setImages((prev) =>
      prev.map((img) => {
        if (input.kind === "cover" && img.kind === "cover" && img.id !== id) return { ...img, kind: "process" };
        return img.id === id ? { ...img, ...input } : img;
      }),
    );
  }

  async function removeImage(id: string) {
    if (!window.confirm("Hapus gambar ini dari proyek? Berkas di Storage juga akan dihapus.")) return;
    setError(null);
    const res = await deleteProjectImage(id);
    if (!res.ok) {
      setError(res.error ?? "Gagal menghapus gambar.");
      return;
    }
    setImages((prev) => prev.filter((img) => img.id !== id));
  }

  return (
    <div className="image-manager">
      <div
        className={`dropzone${dragOver ? " is-over" : ""}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
      >
        <p>Seret gambar ke sini, atau</p>
        <div className="dropzone-controls">
          <label className="btn btn-ghost">
            Pilih berkas
            <input
              ref={inputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              multiple
              className="sr-only"
              onChange={(e) => e.target.files && void uploadFiles(e.target.files)}
              disabled={progress !== null}
            />
          </label>
          <select
            aria-label="Kategori gambar untuk unggahan"
            value={batchKind}
            onChange={(e) => setBatchKind(e.target.value as ImageKind)}
          >
            {IMAGE_KINDS.map((k) => (
              <option key={k} value={k}>
                {KIND_LABEL[k]}
              </option>
            ))}
          </select>
        </div>
        <p className="field-hint">JPG, PNG, WebP, atau GIF. Maksimal 10 MB per berkas.</p>
        {progress && <p className="muted" role="status">{progress}</p>}
      </div>

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}

      {images.length === 0 ? (
        <p className="muted">Belum ada gambar.</p>
      ) : (
        <SortableList
          items={images}
          label="gambar"
          onReorder={(ids) => {
            setImages((prev) => ids.map((id) => prev.find((img) => img.id === id)!).filter(Boolean));
            return reorderProjectImages(projectId, ids);
          }}
          render={(img) => {
            const url = storageUrl(img.storage_path);
            return (
              <div className="image-row">
                {url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={url} alt="" className="image-thumb" loading="lazy" />
                ) : (
                  <div className="image-thumb image-thumb-empty" aria-hidden="true" />
                )}
                <div className="image-fields">
                  <select
                    aria-label="Jenis gambar"
                    value={img.kind}
                    onChange={(e) => void updateImage(img.id, { kind: e.target.value as ImageKind })}
                  >
                    {IMAGE_KINDS.map((k) => (
                      <option key={k} value={k}>
                        {KIND_LABEL[k]}
                      </option>
                    ))}
                  </select>
                  <input
                    aria-label="Keterangan gambar"
                    placeholder="Keterangan (opsional)"
                    maxLength={300}
                    defaultValue={img.caption ?? ""}
                    onBlur={(e) => {
                      const next = e.target.value.trim();
                      if (next !== (img.caption ?? "")) void updateImage(img.id, { caption: next });
                    }}
                  />
                  <button type="button" className="link-danger" onClick={() => void removeImage(img.id)}>
                    Hapus
                  </button>
                </div>
              </div>
            );
          }}
        />
      )}
    </div>
  );
}
