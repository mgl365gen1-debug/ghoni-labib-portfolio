import type { AdminClient } from "./guard";

export interface SiteOverview {
  published: number;
  draft: number;
  archived: number;
  featured: number;
  categories: number;
  images: number;
  projectsWithPendingChanges: number;
  settingsWithPendingChanges: number;
  whatsappConfigured: boolean;
  lastUpdated: string | null;
  error: string | null;
}

// Semua angka berasal dari database; tidak ada nilai contoh.
export async function getOverview(supabase: AdminClient): Promise<SiteOverview> {
  const [projects, featured, categories, images, projectDrafts, settingDrafts, contact, lastProject] =
    await Promise.all([
      supabase.from("projects").select("status"),
      supabase.from("projects").select("id", { count: "exact", head: true }).eq("is_featured", true),
      supabase.from("categories").select("id", { count: "exact", head: true }),
      supabase.from("project_images").select("id", { count: "exact", head: true }),
      supabase.from("project_drafts").select("project_id", { count: "exact", head: true }),
      supabase.from("setting_drafts").select("key", { count: "exact", head: true }),
      supabase.from("site_settings").select("value").eq("key", "contact").maybeSingle(),
      supabase.from("projects").select("updated_at").order("updated_at", { ascending: false }).limit(1).maybeSingle(),
    ]);

  const error = projects.error ? "Ringkasan proyek belum dapat dimuat." : null;
  const counts = { published: 0, draft: 0, archived: 0 };
  for (const row of (projects.data ?? []) as { status: keyof typeof counts }[]) {
    counts[row.status] += 1;
  }

  const whatsapp = (contact.data?.value as { whatsapp?: string } | null)?.whatsapp ?? "";

  return {
    ...counts,
    featured: featured.count ?? 0,
    categories: categories.count ?? 0,
    images: images.count ?? 0,
    projectsWithPendingChanges: projectDrafts.count ?? 0,
    settingsWithPendingChanges: settingDrafts.count ?? 0,
    whatsappConfigured: /^\d{8,15}$/.test(whatsapp),
    lastUpdated: (lastProject.data?.updated_at as string | undefined) ?? null,
    error,
  };
}
