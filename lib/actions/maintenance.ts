"use server";

import { requireAdmin } from "@/lib/admin/guard";
import { fail, NOT_AUTHORIZED, ok, type ActionResult } from "@/lib/admin/result";
import { findOrphans, type StorageFile } from "@/lib/admin/orphans";

const BUCKET = "portfolio";
const ONE_HOUR_MS = 60 * 60 * 1000;
const PAGE = 1000;
const MAX_LIST_CALLS = 2000;

interface ListItem {
  name: string;
  id: string | null;
  created_at?: string | null;
}

// Mengumpulkan seluruh berkas di bawah projects/ (tiga tingkat: proyek, jenis, berkas).
async function collectFiles(
  supabase: NonNullable<Awaited<ReturnType<typeof requireAdmin>>>,
): Promise<{ files: StorageFile[]; truncated: boolean }> {
  const files: StorageFile[] = [];
  let calls = 0;
  let truncated = false;

  async function list(prefix: string): Promise<ListItem[]> {
    const out: ListItem[] = [];
    for (let offset = 0; ; offset += PAGE) {
      if (++calls > MAX_LIST_CALLS) {
        truncated = true;
        return out;
      }
      const { data, error } = await supabase.storage
        .from(BUCKET)
        .list(prefix, { limit: PAGE, offset, sortBy: { column: "name", order: "asc" } });
      if (error) throw new Error(error.message);
      out.push(...((data ?? []) as ListItem[]));
      if ((data ?? []).length < PAGE) break;
    }
    return out;
  }

  // Folder memiliki id null; berkas memiliki id.
  for (const project of await list("projects")) {
    if (project.id !== null) continue;
    for (const kind of await list(`projects/${project.name}`)) {
      if (kind.id !== null) continue;
      for (const file of await list(`projects/${project.name}/${kind.name}`)) {
        if (file.id === null) continue;
        files.push({
          path: `projects/${project.name}/${kind.name}/${file.name}`,
          createdAt: file.created_at ?? null,
        });
      }
    }
  }
  return { files, truncated };
}

export interface OrphanScanResult {
  scanned: number;
  removed: number;
  truncated: boolean;
}

// Menghapus berkas Storage yang tidak lagi dirujuk project_images dan berumur minimal 1 jam.
// Umur minimal melindungi unggahan yang sedang berlangsung dan belum sempat dicatat.
export async function cleanupOrphanImages(): Promise<ActionResult<OrphanScanResult>> {
  const supabase = await requireAdmin();
  if (!supabase) return fail(NOT_AUTHORIZED);

  const { data: rows, error: rowsError } = await supabase.from("project_images").select("storage_path");
  if (rowsError) return fail("Gagal membaca daftar gambar.");
  const dbPaths = new Set((rows ?? []).map((r) => r.storage_path as string));

  let collected;
  try {
    collected = await collectFiles(supabase);
  } catch {
    return fail("Gagal membaca isi Storage. Coba lagi.");
  }

  const orphans = findOrphans(collected.files, dbPaths, Date.now(), ONE_HOUR_MS);
  let removed = 0;
  for (let i = 0; i < orphans.length; i += 100) {
    const batch = orphans.slice(i, i + 100);
    const { data, error } = await supabase.storage.from(BUCKET).remove(batch);
    if (!error) removed += (data ?? []).length;
  }

  return ok({ scanned: collected.files.length, removed, truncated: collected.truncated });
}
