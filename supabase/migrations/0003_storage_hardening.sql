-- =========================================================
-- 0003: Pengerasan Storage
-- Berkas gambar proyek yang belum published tidak boleh bisa di-list oleh anon.
-- Gambar tetap bisa diakses lewat URL publik bucket (tidak melewati policy select).
-- =========================================================

drop policy if exists "portfolio_public_read" on storage.objects;

create policy "portfolio_admin_select" on storage.objects
  for select to authenticated using (bucket_id = 'portfolio' and public.is_admin());
