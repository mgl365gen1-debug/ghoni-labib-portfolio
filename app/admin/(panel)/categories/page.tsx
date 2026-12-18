import { CategoryManager, type CategoryNode } from "@/components/admin/CategoryManager";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function CategoriesPage() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return <p>Supabase belum dikonfigurasi.</p>;

  const [categoriesRes, projectsRes] = await Promise.all([
    supabase
      .from("categories")
      .select("id, name, sort_order, subcategories(id, name, sort_order)")
      .order("sort_order", { ascending: true }),
    supabase.from("projects").select("category_id, subcategory_id"),
  ]);

  // Jumlah proyek dihitung dari data nyata; tidak ada angka contoh.
  const byCategory = new Map<string, number>();
  const bySub = new Map<string, number>();
  for (const p of projectsRes.data ?? []) {
    if (p.category_id) byCategory.set(p.category_id as string, (byCategory.get(p.category_id as string) ?? 0) + 1);
    if (p.subcategory_id) bySub.set(p.subcategory_id as string, (bySub.get(p.subcategory_id as string) ?? 0) + 1);
  }

  const categories: CategoryNode[] = (categoriesRes.data ?? []).map((c) => ({
    id: c.id as string,
    name: c.name as string,
    projectCount: byCategory.get(c.id as string) ?? 0,
    subcategories: ((c.subcategories ?? []) as { id: string; name: string; sort_order: number }[])
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((s) => ({ id: s.id, name: s.name, projectCount: bySub.get(s.id) ?? 0 })),
  }));

  return (
    <div className="admin-page">
      <header className="admin-head">
        <p className="eyebrow">Kategori</p>
        <h1>Kategori dan subkategori</h1>
      </header>
      {categoriesRes.error ? (
        <p className="notice notice-error" role="alert">Kategori belum dapat dimuat.</p>
      ) : (
        <CategoryManager categories={categories} />
      )}
    </div>
  );
}
