import Link from "next/link";
import { AnalyticsChart } from "@/components/admin/AnalyticsChart";
import { getAnalytics } from "@/lib/admin/analytics";
import { requireAdmin } from "@/lib/admin/guard";
import { getOverview } from "@/lib/admin/overview";
import { StatusBadge, type ProjectStatus } from "@/components/admin/StatusBadge";

export const dynamic = "force-dynamic";

const QUICK_ACTIONS = [
  { href: "/admin/projects/new", label: "Proyek baru", hint: "Mulai dari draft kosong" },
  { href: "/admin/projects", label: "Kelola proyek", hint: "Status, urutan, dan gambar" },
  { href: "/admin/featured", label: "Atur featured", hint: "Proyek di beranda" },
  { href: "/admin/content/home", label: "Edit homepage", hint: "Judul dan teks pembuka" },
  { href: "/admin/categories", label: "Kategori", hint: "Kategori dan subkategori" },
  { href: "/admin/backup", label: "Backup database", hint: "Unduh salinan JSON" },
];

function formatDate(iso: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" });
}

export default async function DashboardPage() {
  const supabase = await requireAdmin();
  if (!supabase) return <p>Sesi tidak valid.</p>;

  const [overview, analytics, recentRes] = await Promise.all([
    getOverview(supabase),
    getAnalytics(supabase),
    supabase
      .from("projects")
      .select("id, slug, title, status, updated_at")
      .order("updated_at", { ascending: false })
      .limit(5),
  ]);
  const recent = (recentRes.data ?? []) as { id: string; title: string; status: ProjectStatus; updated_at: string }[];

  return (
    <div className="admin-page">
      <header className="admin-head">
        <p className="eyebrow">Dashboard</p>
        <h1>Ringkasan</h1>
      </header>

      <section className="admin-panel" aria-labelledby="quick-title">
        <h2 id="quick-title">Quick Actions</h2>
        <div className="quick-grid">
          {QUICK_ACTIONS.map((a) => (
            <Link key={a.href} href={a.href} className="quick-card">
              <strong>{a.label}</strong>
              <span className="muted">{a.hint}</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="stat-grid" aria-label="Ringkasan proyek">
        <Stat label="Total proyek" value={overview.error ? "—" : String(overview.published + overview.draft + overview.archived)} />
        <Stat label="Published" value={overview.error ? "—" : String(overview.published)} />
        <Stat label="Draft" value={overview.error ? "—" : String(overview.draft)} />
        <Stat label="Featured" value={overview.error ? "—" : String(overview.featured)} />
        <Stat label="Kunjungan 7 hari" value={analytics.data ? String(analytics.data.total7) : "—"} />
        <Stat label="Kunjungan 30 hari" value={analytics.data ? String(analytics.data.total30) : "—"} />
      </section>

      <section className="admin-panel" aria-labelledby="analytics-title">
        <h2 id="analytics-title">Basic Analytics</h2>
        {analytics.error && <p className="notice notice-error" role="alert">{analytics.error}</p>}
        {analytics.data && (
          <div className="analytics-grid">
            <AnalyticsChart data={analytics.data.daily} />
            <div>
              <h3 className="h3">Halaman teratas (30 hari)</h3>
              {analytics.data.topPaths.length === 0 ? (
                <p className="muted">Belum ada kunjungan tercatat.</p>
              ) : (
                <ul className="plain-list">
                  {analytics.data.topPaths.map((p) => (
                    <li key={p.path}>
                      <span>{p.path}</span>
                      <strong>{p.visits}</strong>
                    </li>
                  ))}
                </ul>
              )}
              <p className="field-hint">Dihitung dari kunjungan halaman publik. Pengunjung dengan Do Not Track tidak tercatat.</p>
            </div>
          </div>
        )}
      </section>

      <div className="dashboard-columns">
        <section className="admin-panel" aria-labelledby="recent-title">
          <h2 id="recent-title">Recent Projects</h2>
          {recent.length === 0 ? (
            <p className="muted">Belum ada proyek.</p>
          ) : (
            <ul className="plain-rows">
              {recent.map((p) => (
                <li key={p.id}>
                  <div className="project-row">
                    <div className="project-row-main">
                      <Link href={`/admin/projects/${p.id}`} className="project-row-title">{p.title}</Link>
                      <div className="project-row-meta">
                        <StatusBadge status={p.status} />
                        <span className="muted">Diubah {formatDate(p.updated_at)}</span>
                      </div>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="admin-panel" aria-labelledby="overview-title">
          <h2 id="overview-title">Website Overview</h2>
          {overview.error ? (
            <p className="notice notice-error" role="alert">{overview.error}</p>
          ) : (
            <ul className="plain-list">
              <li><span>Proyek diarsipkan</span><strong>{overview.archived}</strong></li>
              <li><span>Kategori</span><strong>{overview.categories}</strong></li>
              <li><span>Gambar tersimpan</span><strong>{overview.images}</strong></li>
              <li><span>Proyek dengan draft</span><strong>{overview.projectsWithPendingChanges}</strong></li>
              <li><span>Konten dengan draft</span><strong>{overview.settingsWithPendingChanges}</strong></li>
              <li><span>Nomor WhatsApp</span><strong>{overview.whatsappConfigured ? "Terpasang" : "Belum diatur"}</strong></li>
              <li><span>Perubahan proyek terakhir</span><strong>{formatDate(overview.lastUpdated)}</strong></li>
            </ul>
          )}
          <div className="cta-row">
            <Link className="btn btn-ghost" href="/" target="_blank">Beranda</Link>
            <Link className="btn btn-ghost" href="/portfolio" target="_blank">Portfolio</Link>
            <Link className="btn btn-ghost" href="/contact" target="_blank">Contact</Link>
          </div>
        </section>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="stat">
      <span className="muted">{label}</span>
      <span className="stat-value">{value}</span>
    </div>
  );
}
