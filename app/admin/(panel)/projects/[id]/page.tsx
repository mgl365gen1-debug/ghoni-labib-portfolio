import { notFound } from "next/navigation";
import { ProjectEditor, type TaxonomyOption } from "@/components/admin/ProjectEditor";
import type { ProjectStatus } from "@/components/admin/StatusBadge";
import { formFromDraft, type ProjectRow } from "@/lib/admin/project-state";
import { UUID_RE } from "@/lib/admin/schemas";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { ProjectImage } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function EditProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID_RE.test(id)) notFound();

  const supabase = await createSupabaseServerClient();
  if (!supabase) return <p>Supabase belum dikonfigurasi.</p>;

  const [projectRes, draftRes, imagesRes, categoriesRes] = await Promise.all([
    supabase.from("projects").select("*").eq("id", id).maybeSingle(),
    supabase.from("project_drafts").select("data").eq("project_id", id).maybeSingle(),
    supabase.from("project_images").select("*").eq("project_id", id).order("sort_order", { ascending: true }),
    supabase
      .from("categories")
      .select("id, name, sort_order, subcategories(id, name, sort_order)")
      .order("sort_order", { ascending: true }),
  ]);

  const project = projectRes.data as ProjectRow | null;
  if (!project) notFound();

  const categories: TaxonomyOption[] = (categoriesRes.data ?? []).map((c) => ({
    id: c.id as string,
    name: c.name as string,
    subcategories: ((c.subcategories ?? []) as { id: string; name: string; sort_order: number }[])
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((s) => ({ id: s.id, name: s.name })),
  }));

  const draftData = (draftRes.data?.data ?? null) as Parameters<typeof formFromDraft>[1];

  return (
    <ProjectEditor
      projectId={project.id}
      initial={formFromDraft(project, draftData)}
      initialStatus={project.status as ProjectStatus}
      initialPending={draftRes.data !== null}
      images={(imagesRes.data ?? []) as ProjectImage[]}
      categories={categories}
    />
  );
}
