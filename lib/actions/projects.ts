"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { mapDbError } from "@/lib/admin/errors";
import { requireAdmin, type AdminClient } from "@/lib/admin/guard";
import { fail, NOT_AUTHORIZED, ok, type ActionResult } from "@/lib/admin/result";
import {
  addImagesSchema,
  imageUpdateSchema,
  isOwnedImagePath,
  projectFieldsSchema,
  UUID_RE,
  type ProjectFields,
} from "@/lib/admin/schemas";
import { slugify } from "@/lib/slug";
import type { ProjectImage } from "@/lib/types";

const BUCKET = "portfolio";
const uuidSchema = z.string().regex(UUID_RE, "ID tidak valid.");

function publicChanged() {
  revalidatePath("/", "layout");
}

async function checkTaxonomy(
  supabase: AdminClient,
  categoryId: string | null,
  subcategoryId: string | null,
): Promise<string | null> {
  if (subcategoryId && !categoryId) return "Pilih kategori sebelum memilih subkategori.";
  if (!subcategoryId) return null;
  const { data, error } = await supabase
    .from("subcategories")
    .select("category_id")
    .eq("id", subcategoryId)
    .maybeSingle();
  if (error) return mapDbError(error);
  if (!data) return "Subkategori tidak ditemukan.";
  if (data.category_id !== categoryId) return "Subkategori tidak termasuk kategori yang dipilih.";
  return null;
}

async function demoteOtherCovers(supabase: AdminClient, projectId: string, keepImageId: string) {
  await supabase
    .from("project_images")
    .update({ kind: "process" })
    .eq("project_id", projectId)
    .eq("kind", "cover")
    .neq("id", keepImageId);
}

// ---------- Proyek ----------

export async function createProject(title: string): Promise<ActionResult<{ id: string }>> {
  const parsed = z.string().trim().min(1, "Judul wajib diisi.").max(160).safeParse(title);
  if (!parsed.success) return fail(parsed.error.issues[0].message);

  const supabase = await requireAdmin();
  if (!supabase) return fail(NOT_AUTHORIZED);

  const base = slugify(parsed.data) || "proyek";
  const { data: last } = await supabase
    .from("projects")
    .select("sort_order")
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();
  const sortOrder = (last?.sort_order ?? -1) + 1;

  for (let attempt = 0; attempt < 20; attempt++) {
    const slug = attempt === 0 ? base : `${base}-${attempt + 1}`;
    const { data, error } = await supabase
      .from("projects")
      .insert({ title: parsed.data, slug, status: "draft", sort_order: sortOrder })
      .select("id")
      .single();
    if (!error && data) return ok({ id: data.id as string });
    if (error?.code !== "23505") return fail(mapDbError(error));
  }
  return fail("Tidak dapat membuat slug yang unik. Coba judul lain.");
}

export async function saveProjectDraft(projectId: string, input: unknown): Promise<ActionResult> {
  const id = uuidSchema.safeParse(projectId);
  if (!id.success) return fail("ID proyek tidak valid.");
  const parsed = projectFieldsSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0].message);

  const supabase = await requireAdmin();
  if (!supabase) return fail(NOT_AUTHORIZED);

  const taxError = await checkTaxonomy(supabase, parsed.data.category_id, parsed.data.subcategory_id);
  if (taxError) return fail(taxError);

  const { error } = await supabase
    .from("project_drafts")
    .upsert({ project_id: id.data, data: parsed.data }, { onConflict: "project_id" });
  if (error) return fail(mapDbError(error));
  return ok();
}

export async function publishProject(projectId: string, input: unknown): Promise<ActionResult> {
  const id = uuidSchema.safeParse(projectId);
  if (!id.success) return fail("ID proyek tidak valid.");
  const parsed = projectFieldsSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0].message);

  const supabase = await requireAdmin();
  if (!supabase) return fail(NOT_AUTHORIZED);

  const taxError = await checkTaxonomy(supabase, parsed.data.category_id, parsed.data.subcategory_id);
  if (taxError) return fail(taxError);

  const fields: ProjectFields = parsed.data;
  const { data, error } = await supabase
    .from("projects")
    .update({ ...fields, status: "published" })
    .eq("id", id.data)
    .select("id")
    .maybeSingle();
  if (error) return fail(mapDbError(error));
  if (!data) return fail("Proyek tidak ditemukan.");

  // Draft sudah menjadi kenyataan di kolom; hapus agar indikator "belum dipublikasikan" hilang.
  await supabase.from("project_drafts").delete().eq("project_id", id.data);
  publicChanged();
  return ok();
}

export async function setProjectStatus(
  projectId: string,
  status: "draft" | "published" | "archived",
): Promise<ActionResult> {
  const id = uuidSchema.safeParse(projectId);
  if (!id.success) return fail("ID proyek tidak valid.");
  if (!["draft", "published", "archived"].includes(status)) return fail("Status tidak valid.");

  const supabase = await requireAdmin();
  if (!supabase) return fail(NOT_AUTHORIZED);

  const { data: row } = await supabase.from("projects").select("*").eq("id", id.data).maybeSingle();
  if (!row) return fail("Proyek tidak ditemukan.");

  if (status === "published") {
    const { data: draft } = await supabase
      .from("project_drafts")
      .select("project_id")
      .eq("project_id", id.data)
      .maybeSingle();
    if (draft) return fail("Ada perubahan belum dipublikasikan. Buka editor untuk mempublikasikannya.");
    const check = projectFieldsSchema.safeParse(row);
    if (!check.success) return fail("Lengkapi judul dan slug di editor sebelum mempublikasikan.");
  }

  const update: Record<string, unknown> = { status };
  if (status !== "published") {
    update.is_featured = false;
    update.featured_order = null;
  }
  const { error } = await supabase.from("projects").update(update).eq("id", id.data);
  if (error) return fail(mapDbError(error));
  publicChanged();
  return ok();
}

export async function deleteProject(projectId: string): Promise<ActionResult<{ filesFailed: number }>> {
  const id = uuidSchema.safeParse(projectId);
  if (!id.success) return fail("ID proyek tidak valid.");

  const supabase = await requireAdmin();
  if (!supabase) return fail(NOT_AUTHORIZED);

  const { data: images, error: imgError } = await supabase
    .from("project_images")
    .select("storage_path")
    .eq("project_id", id.data);
  if (imgError) return fail(mapDbError(imgError));
  const paths = (images ?? []).map((i) => i.storage_path as string);

  // Baris dihapus lebih dulu (cascade ke gambar dan draft). Berkas yang gagal dihapus
  // menjadi file yatim, yang akan dibersihkan oleh fitur pembersihan, bukan baris rusak.
  const { error } = await supabase.from("projects").delete().eq("id", id.data);
  if (error) return fail(mapDbError(error));

  let filesFailed = 0;
  if (paths.length > 0) {
    const { error: removeError } = await supabase.storage.from(BUCKET).remove(paths);
    if (removeError) filesFailed = paths.length;
  }
  publicChanged();
  return ok({ filesFailed });
}

export async function reorderProjects(ids: string[]): Promise<ActionResult> {
  const parsed = z.array(uuidSchema).min(1).max(1000).safeParse(ids);
  if (!parsed.success) return fail("Daftar urutan tidak valid.");

  const supabase = await requireAdmin();
  if (!supabase) return fail(NOT_AUTHORIZED);

  const results = await Promise.all(
    parsed.data.map((id, index) => supabase.from("projects").update({ sort_order: index }).eq("id", id)),
  );
  const failed = results.find((r) => r.error);
  if (failed?.error) return fail(mapDbError(failed.error));
  publicChanged();
  return ok();
}

// ---------- Featured ----------

export async function setFeatured(projectId: string, featured: boolean): Promise<ActionResult> {
  const id = uuidSchema.safeParse(projectId);
  if (!id.success) return fail("ID proyek tidak valid.");

  const supabase = await requireAdmin();
  if (!supabase) return fail(NOT_AUTHORIZED);

  if (!featured) {
    const { error } = await supabase
      .from("projects")
      .update({ is_featured: false, featured_order: null })
      .eq("id", id.data);
    if (error) return fail(mapDbError(error));
    publicChanged();
    return ok();
  }

  const { data: row } = await supabase.from("projects").select("status").eq("id", id.data).maybeSingle();
  if (!row) return fail("Proyek tidak ditemukan.");
  if (row.status !== "published") return fail("Hanya proyek yang sudah dipublikasikan yang bisa difeatured.");

  const { data: last } = await supabase
    .from("projects")
    .select("featured_order")
    .eq("is_featured", true)
    .order("featured_order", { ascending: false, nullsFirst: false })
    .limit(1)
    .maybeSingle();
  const nextOrder = (last?.featured_order ?? -1) + 1;

  const { error } = await supabase
    .from("projects")
    .update({ is_featured: true, featured_order: nextOrder })
    .eq("id", id.data);
  if (error) return fail(mapDbError(error));
  publicChanged();
  return ok();
}

export async function reorderFeatured(ids: string[]): Promise<ActionResult> {
  const parsed = z.array(uuidSchema).min(1).max(100).safeParse(ids);
  if (!parsed.success) return fail("Daftar urutan tidak valid.");

  const supabase = await requireAdmin();
  if (!supabase) return fail(NOT_AUTHORIZED);

  const results = await Promise.all(
    parsed.data.map((id, index) =>
      supabase
        .from("projects")
        .update({ featured_order: index })
        .eq("id", id)
        .eq("is_featured", true),
    ),
  );
  const failed = results.find((r) => r.error);
  if (failed?.error) return fail(mapDbError(failed.error));
  publicChanged();
  return ok();
}

// ---------- Gambar ----------

export async function addProjectImages(input: unknown): Promise<ActionResult<ProjectImage[]>> {
  const parsed = addImagesSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const { projectId, items } = parsed.data;

  for (const item of items) {
    if (!isOwnedImagePath(item.storage_path, projectId)) return fail("Path gambar tidak valid.");
  }

  const supabase = await requireAdmin();
  if (!supabase) return fail(NOT_AUTHORIZED);

  // Berkas harus benar-benar ada di Storage; mencegah baris gambar yang menunjuk ke berkas hilang.
  const folders = new Map<string, Set<string>>();
  for (const item of items) {
    const parts = item.storage_path.split("/");
    const folder = parts.slice(0, 3).join("/");
    if (!folders.has(folder)) {
      const { data, error } = await supabase.storage.from(BUCKET).list(folder, { limit: 1000 });
      if (error) return fail("Gagal memverifikasi berkas di Storage. Coba lagi.");
      folders.set(folder, new Set((data ?? []).map((f) => f.name)));
    }
    const name = item.storage_path.split("/").pop() ?? "";
    if (!folders.get(folder)?.has(name)) return fail("Sebagian berkas belum ada di Storage. Unggah ulang.");
  }

  const { data: last } = await supabase
    .from("project_images")
    .select("sort_order")
    .eq("project_id", projectId)
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();
  const base = (last?.sort_order ?? -1) + 1;

  const { data, error } = await supabase
    .from("project_images")
    .insert(
      items.map((item, i) => ({
        project_id: projectId,
        storage_path: item.storage_path,
        kind: item.kind,
        sort_order: base + i,
      })),
    )
    .select("*");
  if (error) return fail(mapDbError(error));

  const rows = (data ?? []) as ProjectImage[];
  const lastCover = [...rows].reverse().find((r) => r.kind === "cover");
  if (lastCover) await demoteOtherCovers(supabase, projectId, lastCover.id);

  publicChanged();
  return ok(rows);
}

export async function updateProjectImage(imageId: string, input: unknown): Promise<ActionResult> {
  const id = uuidSchema.safeParse(imageId);
  if (!id.success) return fail("ID gambar tidak valid.");
  const parsed = imageUpdateSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0].message);

  const supabase = await requireAdmin();
  if (!supabase) return fail(NOT_AUTHORIZED);

  const { data: row } = await supabase
    .from("project_images")
    .select("project_id")
    .eq("id", id.data)
    .maybeSingle();
  if (!row) return fail("Gambar tidak ditemukan.");

  const { error } = await supabase.from("project_images").update(parsed.data).eq("id", id.data);
  if (error) return fail(mapDbError(error));
  if (parsed.data.kind === "cover") await demoteOtherCovers(supabase, row.project_id as string, id.data);

  publicChanged();
  return ok();
}

export async function deleteProjectImage(imageId: string): Promise<ActionResult> {
  const id = uuidSchema.safeParse(imageId);
  if (!id.success) return fail("ID gambar tidak valid.");

  const supabase = await requireAdmin();
  if (!supabase) return fail(NOT_AUTHORIZED);

  const { data: row } = await supabase
    .from("project_images")
    .select("storage_path")
    .eq("id", id.data)
    .maybeSingle();
  if (!row) return fail("Gambar tidak ditemukan.");

  // Baris dihapus dulu. Jika berkas gagal dihapus, berkas tersebut menjadi yatim dan
  // dibersihkan oleh fitur pembersihan Storage.
  const { error } = await supabase.from("project_images").delete().eq("id", id.data);
  if (error) return fail(mapDbError(error));

  // Kegagalan penghapusan berkas tidak membatalkan operasi: baris sudah hilang dan
  // berkas tersisa akan terdeteksi sebagai yatim oleh fitur pembersihan.
  await supabase.storage.from(BUCKET).remove([row.storage_path as string]);
  publicChanged();
  return ok();
}

export async function reorderProjectImages(projectId: string, ids: string[]): Promise<ActionResult> {
  const pid = uuidSchema.safeParse(projectId);
  if (!pid.success) return fail("ID proyek tidak valid.");
  const parsed = z.array(uuidSchema).min(1).max(100).safeParse(ids);
  if (!parsed.success) return fail("Daftar urutan tidak valid.");

  const supabase = await requireAdmin();
  if (!supabase) return fail(NOT_AUTHORIZED);

  const results = await Promise.all(
    parsed.data.map((id, index) =>
      supabase
        .from("project_images")
        .update({ sort_order: index })
        .eq("id", id)
        .eq("project_id", pid.data),
    ),
  );
  const failed = results.find((r) => r.error);
  if (failed?.error) return fail(mapDbError(failed.error));
  publicChanged();
  return ok();
}

