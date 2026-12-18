// Daftar tabel yang diekspor ke backup. Setiap tabel memakai kolom urutan yang unik
// agar paginasi stabil (tidak ada baris terlewat atau terduplikasi).
export const BACKUP_TABLES = [
  { table: "categories", orderBy: "id", description: "Kategori portfolio (nama dan urutan)." },
  { table: "subcategories", orderBy: "id", description: "Subkategori yang berada di bawah kategori." },
  { table: "projects", orderBy: "id", description: "Proyek: judul, slug, status, kategori, konten case study, dan featured." },
  { table: "project_images", orderBy: "id", description: "Metadata gambar proyek: path di Storage, jenis, keterangan, dan urutan. Berkas gambarnya sendiri tidak ikut." },
  { table: "project_drafts", orderBy: "project_id", description: "Perubahan proyek yang belum dipublikasikan." },
  { table: "site_settings", orderBy: "key", description: "Konten situs yang sudah dipublikasikan: Homepage, About, Contact, Media Sosial, SEO, dan Services." },
  { table: "setting_drafts", orderBy: "key", description: "Perubahan konten situs yang belum dipublikasikan." },
  { table: "visitor_events", orderBy: "id", description: "Catatan kunjungan halaman publik: path dan waktu saja. Tidak menyimpan IP atau data pribadi." },
] as const;

// Yang sengaja tidak diekspor, beserta alasannya.
export const BACKUP_EXCLUDED = [
  { name: "admins", reason: "Daftar akun admin (user_id). Akun dikelola oleh Supabase Auth dan tidak disalin ke berkas backup." },
  { name: "Berkas gambar di Storage", reason: "Berkas biner tidak masuk JSON. Path-nya tersimpan di project_images; unduh bucket 'portfolio' dari dashboard Supabase bila perlu." },
  { name: "Kata sandi dan token sesi", reason: "Tidak pernah disimpan di tabel aplikasi; dikelola Supabase Auth." },
] as const;

export const BACKUP_TABLE_NAMES = BACKUP_TABLES.map((t) => t.table);
export const BACKUP_EXCLUDED_TABLES = ["admins"] as const;
