\pset pager off
\echo '--- U1 anon: baca project_drafts (harus 0 baris, bukan bocor)'
set role anon; select count(*) as anon_drafts from public.project_drafts; reset role;
\echo '--- U2 anon: baca setting_drafts (harus 0)'
set role anon; select count(*) as anon_setting_drafts from public.setting_drafts; reset role;
\echo '--- U3 admin: buat draft lalu baca (harus 1)'
select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111',false);
set role authenticated;
insert into public.project_drafts (project_id, data) select id, '{"title":"Baru"}' from public.projects where slug='pub-1';
select count(*) as admin_drafts from public.project_drafts; reset role;
\echo '--- U4 user biasa: baca draft (harus 0)'
select set_config('request.jwt.claim.sub','22222222-2222-2222-2222-222222222222',false);
set role authenticated; select count(*) as user_drafts from public.project_drafts; reset role;
\echo '--- U5 draft harus objek json (array ditolak)'
select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111',false);
set role authenticated; insert into public.project_drafts (project_id, data) select id, '[1]' from public.projects where slug='dr-1'; reset role;
\echo '--- U6 anon: admin_visits_daily (harus DITOLAK)'
set role anon; select * from public.admin_visits_daily(7); reset role;
\echo '--- U7 user biasa: admin_visits_daily (harus DITOLAK: is_admin false)'
select set_config('request.jwt.claim.sub','22222222-2222-2222-2222-222222222222',false);
set role authenticated; select * from public.admin_visits_daily(7); reset role;
\echo '--- U8 admin: admin_visits_daily(7) -> 7 baris, total = kunjungan anon sebelumnya'
select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111',false);
set role authenticated; select count(*) as days, sum(visits) as total from public.admin_visits_daily(7); reset role;
\echo '--- U9 admin: admin_top_paths'
set role authenticated; select * from public.admin_top_paths(30, 5); reset role;
\echo '--- U10 path gambar di luar projects/ (harus DITOLAK)'
insert into public.projects (slug,title) values ('img-p','Gambar') on conflict do nothing;
insert into public.project_images (project_id, storage_path, kind) select id,'site/x.jpg','cover' from public.projects where slug='img-p';
\echo '--- U11 path projects/ (harus BERHASIL)'
insert into public.project_images (project_id, storage_path, kind) select id,'projects/abc/cover/x.jpg','cover' from public.projects where slug='img-p';
\echo '--- U12 storage: admin upload di luar projects/ (harus DITOLAK)'
select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111',false);
set role authenticated; insert into storage.objects (bucket_id,name) values ('portfolio','site/logo.png'); reset role;
\echo '--- U13 bucket: batas ukuran dan mime'
select file_size_limit, allowed_mime_types from storage.buckets where id='portfolio';
\echo '--- U14 anon: baca proyek publik kolom lengkap, draft tidak ikut'
set role anon; select slug, status from public.projects order by slug; reset role;
