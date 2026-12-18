import { notFound } from "next/navigation";
import { ContentEditor, type ProjectOption } from "@/components/admin/ContentEditor";
import { isSettingKey } from "@/lib/admin/schemas";
import { requireAdmin } from "@/lib/admin/guard";
import { getSettings } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function ContentEditorPage({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  if (!isSettingKey(key)) notFound();

  const supabase = await requireAdmin();
  if (!supabase) return <p>Sesi admin tidak valid.</p>;

  // Nilai yang sudah dipublikasikan (dengan default untuk kolom yang belum diisi).
  const settings = await getSettings();
  const [draftRes, projectsRes] = await Promise.all([
    supabase.from("setting_drafts").select("value").eq("key", key).maybeSingle(),
    key === "home"
      ? supabase.from("projects").select("id, title").eq("status", "published").order("sort_order", { ascending: true })
      : Promise.resolve({ data: [] as { id: string; title: string }[] }),
  ]);

  const projectOptions: ProjectOption[] = (projectsRes.data ?? []).map((p) => ({ id: p.id as string, title: p.title as string }));

  return (
    <ContentEditor
      settingKey={key}
      published={settings[key]}
      initialDraft={(draftRes.data?.value as typeof settings[typeof key]) ?? null}
      projectOptions={projectOptions}
    />
  );
}
