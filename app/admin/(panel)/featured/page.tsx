import { FeaturedManager, type FeaturedItem } from "@/components/admin/FeaturedManager";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function FeaturedPage() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return <p>Supabase belum dikonfigurasi.</p>;

  const { data, error } = await supabase
    .from("projects")
    .select("id, title, is_featured, featured_order, sort_order, category:categories(name)")
    .eq("status", "published")
    .order("sort_order", { ascending: true });

  const toItem = (p: Record<string, unknown>): FeaturedItem => {
    const category = Array.isArray(p.category) ? p.category[0] : p.category;
    return {
      id: p.id as string,
      title: p.title as string,
      categoryName: (category as { name?: string } | null)?.name ?? null,
    };
  };

  const rows = (data ?? []) as Record<string, unknown>[];
  const featured = rows
    .filter((p) => p.is_featured)
    .sort((a, b) => ((a.featured_order as number) ?? 0) - ((b.featured_order as number) ?? 0))
    .map(toItem);
  const available = rows.filter((p) => !p.is_featured).map(toItem);

  return (
    <div className="admin-page">
      <header className="admin-head">
        <p className="eyebrow">Featured Projects</p>
        <h1>Featured</h1>
        <p className="muted">Pilih proyek published yang tampil di beranda, lalu atur urutannya.</p>
      </header>
      {error ? (
        <p className="notice notice-error" role="alert">Data featured belum dapat dimuat.</p>
      ) : (
        <FeaturedManager featured={featured} available={available} />
      )}
    </div>
  );
}
