import Link from "next/link";
import { CONTENT_TITLES } from "@/components/admin/ContentEditor";
import { SETTING_KEYS } from "@/lib/admin/schemas";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function ContentIndexPage() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return <p>Supabase belum dikonfigurasi.</p>;

  const { data } = await supabase.from("setting_drafts").select("key");
  const pending = new Set((data ?? []).map((d) => d.key as string));

  return (
    <div className="admin-page">
      <header className="admin-head">
        <p className="eyebrow">Content Management</p>
        <h1>Konten situs</h1>
        <p className="muted">Setiap perubahan disimpan sebagai draft otomatis. Tampil di situs setelah Anda mempublikasikannya.</p>
      </header>
      <section className="admin-panel">
        <ul className="plain-rows">
          {SETTING_KEYS.map((key) => (
            <li key={key}>
              <div className="project-row">
                <div className="project-row-main">
                  <Link href={`/admin/content/${key}`} className="project-row-title">
                    {CONTENT_TITLES[key]}
                  </Link>
                  <div className="project-row-meta">
                    {pending.has(key) ? (
                      <span className="badge badge-pending">Ada perubahan belum dipublikasikan</span>
                    ) : (
                      <span className="badge badge-published">Sudah dipublikasikan</span>
                    )}
                  </div>
                </div>
                <Link href={`/admin/content/${key}`} className="btn btn-ghost">
                  Ubah
                </Link>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
