\set ON_ERROR_STOP 0
\pset pager off
-- setup: admin dan pengguna biasa
insert into auth.users (id, email) values ('11111111-1111-1111-1111-111111111111','admin@t.com'), ('22222222-2222-2222-2222-222222222222','user@t.com') on conflict do nothing;
insert into public.admins (user_id) values ('11111111-1111-1111-1111-111111111111') on conflict do nothing;
insert into public.projects (slug,title,status) values ('pub-1','Publik','published'),('dr-1','Draf','draft');

\echo '--- T1 anon: baca proyek (harus hanya published)'
set role anon; select count(*) as visible_projects from public.projects; reset role;
\echo '--- T2 anon: insert proyek (harus DITOLAK)'
set role anon; insert into public.projects (slug,title) values ('x','x'); reset role;
\echo '--- T3 user biasa: insert proyek (harus DITOLAK)'
select set_config('request.jwt.claim.sub','22222222-2222-2222-2222-222222222222',false);
set role authenticated; insert into public.projects (slug,title) values ('y','y'); reset role;
\echo '--- T4 admin: lihat semua proyek (harus 2)'
select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111',false);
set role authenticated; select count(*) as admin_sees from public.projects; reset role;
\echo '--- T5 admin: insert proyek (harus BERHASIL)'
set role authenticated; insert into public.projects (slug,title) values ('z','z'); reset role;
\echo '--- T6 anon: insert visitor (BERHASIL), lalu baca (DITOLAK = 0 baris)'
set role anon; insert into public.visitor_events (path) values ('/portfolio'); select count(*) as anon_reads from public.visitor_events; reset role;
\echo '--- T7 user biasa: is_admin()'
select set_config('request.jwt.claim.sub','22222222-2222-2222-2222-222222222222',false);
set role authenticated; select public.is_admin() as user_is_admin; reset role;
\echo '--- T8 trigger satu admin: tambah admin kedua (harus DITOLAK)'
insert into public.admins (user_id) values ('22222222-2222-2222-2222-222222222222');
\echo '--- T9 anon: tulis site_settings (DITOLAK)'
set role anon; update public.site_settings set value='{"x":1}' where key='home'; reset role;
\echo '--- T10 storage: admin upload objek (BERHASIL)'
insert into storage.buckets (id,name,public) values ('portfolio','portfolio',true) on conflict do nothing;
select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111',false);
set role authenticated; insert into storage.objects (bucket_id,name) values ('portfolio','projects/a/b.jpg'); reset role;
\echo '--- T11 storage: user biasa upload (DITOLAK)'
select set_config('request.jwt.claim.sub','22222222-2222-2222-2222-222222222222',false);
set role authenticated; insert into storage.objects (bucket_id,name) values ('portfolio','projects/a/c.jpg'); reset role;
