#!/bin/bash
# Membersihkan data uji sebelum setiap run E2E agar hasilnya deterministik.
# Hanya menyentuh data uji (judul/slug/kategori berawalan "Uji" atau "Konten Uji" dan seed).
set -e
su postgres -c "psql -h /tmp -d ghoni_api -q" <<'SQL'
delete from public.projects where slug like 'audit-%' or slug in ('poster-festival','draf-rahasia') or title like 'Poster Uji E2E%' or title like 'Konten Uji%' or title = 'Debug Upload' or slug like 'poster-uji-e2e%' or slug like 'konten-uji%' or slug like 'debug-upload%';
delete from public.categories where slug like 'uji-kategori-e2e%' or slug like 'konten-uji%';
delete from public.subcategories where slug like 'sub-uji%';
delete from public.setting_drafts;
update public.site_settings set value='{}'::jsonb where key in ('home','about','contact','socials','seo');
update public.site_settings set value='[]'::jsonb where key='services';
delete from storage.objects where bucket_id='portfolio';
SQL
rm -rf /tmp/storage/portfolio/projects
echo "reset ok"
