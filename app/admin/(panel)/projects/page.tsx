import Link from "next/link";
import { ProjectsTable, type ProjectListRow } from "@/components/admin/ProjectsTable";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const STATUSES = ["all", "draft", "published", "archived"] as const;
type Filter = (typeof STATUSES)[number];

const TABS: { value: Filter; label: string }[] = [
  { value: "all", label: "Semua" },
  { value: "draft", label: "Draft" },
  { value: "published", label: "Published" },
  { value: "archived", label: "Archived" },
];

export default async function ProjectsPage({ searchParams }: { searchParams: Promise<{ status?: string; q?: string }> }) {
  const sp = await searchParams;
  const status: Filter = (STATUSES as readonly string[]).includes(sp.status ?? "") ? (sp.status as Filter) : "all";
  // Karakter wildcard dibuang agar pencarian tidak bisa dimanipulasi.
  const q = (sp.q ?? "").replace(/[%_,()*\\]/g, "").trim().slice(0, 80);

  const supabase = await createSupabaseServerClient();
  if (!supabase) return <p>Supabase belum dikonfigurasi.</p>;

  let query = supabase
    .from("projects")
    .select("id, title, slug, status, is_featured, sort_order, category:categories(name), project_drafts(project_id)")
    .order("sort_order", { ascending: true });
  if (status !== "all") query = query.eq("status", status);
  if (q) query = query.ilike("title", `%${q}%`);

  const { data, error } = await query;
  const rows: ProjectListRow[] = (data ?? []).map((p) => {
    const category = Array.isArray(p.category) ? p.category[0] : p.category;
    const draft = p.project_drafts as unknown;
    return {
      id: p.id as string,
      title: p.title as string,
      slug: p.slug as string,
      status: p.status as ProjectListRow["status"],
      is_featured: Boolean(p.is_featured),
      categoryName: (category as { name?: string } | null)?.name ?? null,
      hasDraft: Array.isArray(draft) ? draft.length > 0 : Boolean(draft),
    };
  });

  // Urutan manual hanya bisa diubah saat daftar lengkap ditampilkan.
  const manualOrder = status === "all" && q === "";

  return (
    <div className="admin-page">
      <header className="admin-head admin-head-row">
        <div>
          <p className="eyebrow">Project Management</p>
          <h1>Proyek</h1>
        </div>
        <Link href="/admin/projects/new" className="btn btn-primary">
          Proyek baru
        </Link>
      </header>

      <div className="toolbar">
        <nav className="tabs" aria-label="Filter status">
          {TABS.map((t) => (
            <Link
              key={t.value}
              href={t.value === "all" ? `/admin/projects${q ? `?q=${encodeURIComponent(q)}` : ""}` : `/admin/projects?status=${t.value}${q ? `&q=${encodeURIComponent(q)}` : ""}`}
              className="tab"
              aria-current={status === t.value ? "page" : undefined}
            >
              {t.label}
            </Link>
          ))}
        </nav>
        <form className="search" role="search">
          {status !== "all" && <input type="hidden" name="status" value={status} />}
          <label htmlFor="q" className="sr-only">
            Cari judul
          </label>
          <input id="q" name="q" defaultValue={q} placeholder="Cari judul…" maxLength={80} />
          <button type="submit" className="btn btn-ghost">
            Cari
          </button>
        </form>
      </div>

      {!manualOrder && (
        <p className="muted notice-inline">Urutan manual hanya tersedia di tampilan Semua tanpa pencarian.</p>
      )}

      {error ? (
        <p className="notice notice-error" role="alert">
          Daftar proyek belum dapat dimuat.
        </p>
      ) : rows.length === 0 ? (
        <section className="admin-panel">
          <p className="muted">
            {q || status !== "all" ? "Tidak ada proyek yang cocok dengan filter ini." : "Belum ada proyek. Buat proyek pertama Anda."}
          </p>
        </section>
      ) : (
        <section className="admin-panel">
          <ProjectsTable rows={rows} manualOrder={manualOrder} />
        </section>
      )}
    </div>
  );
}
