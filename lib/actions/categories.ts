"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { mapDbError } from "@/lib/admin/errors";
import { requireAdmin } from "@/lib/admin/guard";
import { fail, NOT_AUTHORIZED, ok, type ActionResult } from "@/lib/admin/result";
import { UUID_RE } from "@/lib/admin/schemas";
import { slugify } from "@/lib/slug";

const uuidSchema = z.string().regex(UUID_RE, "ID tidak valid.");
const nameSchema = z.string().trim().min(1, "Nama wajib diisi.").max(80, "Nama maksimal 80 karakter.");

function publicChanged() {
  revalidatePath("/", "layout");
}

function slugOrFail(name: string): string | null {
  const slug = slugify(name);
  return slug ? slug : null;
}

async function nextSortOrder(
  supabase: NonNullable<Awaited<ReturnType<typeof requireAdmin>>>,
  table: "categories" | "subcategories",
  filter?: { column: string; value: string },
): Promise<number> {
  let query = supabase.from(table).select("sort_order").order("sort_order", { ascending: false }).limit(1);
  if (filter) query = query.eq(filter.column, filter.value);
  const { data } = await query.maybeSingle();
  return (data?.sort_order ?? -1) + 1;
}

// ---------- Kategori ----------

export async function createCategory(name: string): Promise<ActionResult<{ id: string }>> {
  const parsed = nameSchema.safeParse(name);
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const slug = slugOrFail(parsed.data);
  if (!slug) return fail("Nama harus mengandung huruf atau angka.");

  const supabase = await requireAdmin();
  if (!supabase) return fail(NOT_AUTHORIZED);

  const sort_order = await nextSortOrder(supabase, "categories");
  const { data, error } = await supabase
    .from("categories")
    .insert({ name: parsed.data, slug, sort_order })
    .select("id")
    .single();
  if (error) return fail(mapDbError(error));
  publicChanged();
  return ok({ id: data.id as string });
}

export async function renameCategory(id: string, name: string): Promise<ActionResult> {
  const cid = uuidSchema.safeParse(id);
  if (!cid.success) return fail("ID tidak valid.");
  const parsed = nameSchema.safeParse(name);
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const slug = slugOrFail(parsed.data);
  if (!slug) return fail("Nama harus mengandung huruf atau angka.");

  const supabase = await requireAdmin();
  if (!supabase) return fail(NOT_AUTHORIZED);

  const { error } = await supabase.from("categories").update({ name: parsed.data, slug }).eq("id", cid.data);
  if (error) return fail(mapDbError(error));
  publicChanged();
  return ok();
}

export async function deleteCategory(id: string): Promise<ActionResult> {
  const cid = uuidSchema.safeParse(id);
  if (!cid.success) return fail("ID tidak valid.");

  const supabase = await requireAdmin();
  if (!supabase) return fail(NOT_AUTHORIZED);

  // Proyek di kategori ini tetap ada; category_id di-set null oleh foreign key.
  const { error } = await supabase.from("categories").delete().eq("id", cid.data);
  if (error) return fail(mapDbError(error));
  publicChanged();
  return ok();
}

export async function reorderCategories(ids: string[]): Promise<ActionResult> {
  const parsed = z.array(uuidSchema).min(1).max(200).safeParse(ids);
  if (!parsed.success) return fail("Daftar urutan tidak valid.");

  const supabase = await requireAdmin();
  if (!supabase) return fail(NOT_AUTHORIZED);

  const results = await Promise.all(
    parsed.data.map((id, index) => supabase.from("categories").update({ sort_order: index }).eq("id", id)),
  );
  const failed = results.find((r) => r.error);
  if (failed?.error) return fail(mapDbError(failed.error));
  publicChanged();
  return ok();
}

// ---------- Subkategori ----------

export async function createSubcategory(categoryId: string, name: string): Promise<ActionResult<{ id: string }>> {
  const cid = uuidSchema.safeParse(categoryId);
  if (!cid.success) return fail("ID kategori tidak valid.");
  const parsed = nameSchema.safeParse(name);
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const slug = slugOrFail(parsed.data);
  if (!slug) return fail("Nama harus mengandung huruf atau angka.");

  const supabase = await requireAdmin();
  if (!supabase) return fail(NOT_AUTHORIZED);

  const sort_order = await nextSortOrder(supabase, "subcategories", { column: "category_id", value: cid.data });
  const { data, error } = await supabase
    .from("subcategories")
    .insert({ category_id: cid.data, name: parsed.data, slug, sort_order })
    .select("id")
    .single();
  if (error) return fail(mapDbError(error));
  publicChanged();
  return ok({ id: data.id as string });
}

export async function renameSubcategory(id: string, name: string): Promise<ActionResult> {
  const sid = uuidSchema.safeParse(id);
  if (!sid.success) return fail("ID tidak valid.");
  const parsed = nameSchema.safeParse(name);
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const slug = slugOrFail(parsed.data);
  if (!slug) return fail("Nama harus mengandung huruf atau angka.");

  const supabase = await requireAdmin();
  if (!supabase) return fail(NOT_AUTHORIZED);

  const { error } = await supabase.from("subcategories").update({ name: parsed.data, slug }).eq("id", sid.data);
  if (error) return fail(mapDbError(error));
  publicChanged();
  return ok();
}

export async function deleteSubcategory(id: string): Promise<ActionResult> {
  const sid = uuidSchema.safeParse(id);
  if (!sid.success) return fail("ID tidak valid.");

  const supabase = await requireAdmin();
  if (!supabase) return fail(NOT_AUTHORIZED);

  const { error } = await supabase.from("subcategories").delete().eq("id", sid.data);
  if (error) return fail(mapDbError(error));
  publicChanged();
  return ok();
}

export async function reorderSubcategories(categoryId: string, ids: string[]): Promise<ActionResult> {
  const cid = uuidSchema.safeParse(categoryId);
  if (!cid.success) return fail("ID kategori tidak valid.");
  const parsed = z.array(uuidSchema).min(1).max(200).safeParse(ids);
  if (!parsed.success) return fail("Daftar urutan tidak valid.");

  const supabase = await requireAdmin();
  if (!supabase) return fail(NOT_AUTHORIZED);

  const results = await Promise.all(
    parsed.data.map((id, index) =>
      supabase
        .from("subcategories")
        .update({ sort_order: index })
        .eq("id", id)
        .eq("category_id", cid.data),
    ),
  );
  const failed = results.find((r) => r.error);
  if (failed?.error) return fail(mapDbError(failed.error));
  publicChanged();
  return ok();
}
