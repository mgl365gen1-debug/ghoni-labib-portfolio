"use server";

import { revalidatePath } from "next/cache";
import { mapDbError } from "@/lib/admin/errors";
import { requireAdmin } from "@/lib/admin/guard";
import { fail, NOT_AUTHORIZED, ok, type ActionResult } from "@/lib/admin/result";
import { isSettingKey, parseSetting } from "@/lib/admin/schemas";

export async function saveSettingDraft(key: string, value: unknown): Promise<ActionResult> {
  const parsed = parseSetting(key, value);
  if (!parsed.ok) return fail(parsed.error);

  const supabase = await requireAdmin();
  if (!supabase) return fail(NOT_AUTHORIZED);

  const { error } = await supabase
    .from("setting_drafts")
    .upsert({ key, value: parsed.data }, { onConflict: "key" });
  if (error) return fail(mapDbError(error));
  return ok();
}

export async function publishSetting(key: string, value: unknown): Promise<ActionResult> {
  const parsed = parseSetting(key, value);
  if (!parsed.ok) return fail(parsed.error);

  const supabase = await requireAdmin();
  if (!supabase) return fail(NOT_AUTHORIZED);

  const { error } = await supabase
    .from("site_settings")
    .update({ value: parsed.data })
    .eq("key", key);
  if (error) return fail(mapDbError(error));

  await supabase.from("setting_drafts").delete().eq("key", key);
  revalidatePath("/", "layout");
  return ok();
}

export async function discardSettingDraft(key: string): Promise<ActionResult> {
  if (!isSettingKey(key)) return fail("Kunci pengaturan tidak dikenal.");

  const supabase = await requireAdmin();
  if (!supabase) return fail(NOT_AUTHORIZED);

  const { error } = await supabase.from("setting_drafts").delete().eq("key", key);
  if (error) return fail(mapDbError(error));
  return ok();
}
