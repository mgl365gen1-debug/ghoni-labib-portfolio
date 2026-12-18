-- Tes batas laju kunjungan (migrasi 0004). Dijalankan di dalam transaksi dan di-rollback.
\pset pager off
begin;
delete from public.visitor_events where created_at > now() - interval '1 minute';
insert into public.visitor_events (path) select '/portfolio' from generate_series(1, 600);
\echo '--- T1: insert ke-601 dalam semenit harus DITOLAK (53400)'
insert into public.visitor_events (path) values ('/contact');
rollback;
\echo '--- T2: anon tetap bisa mencatat satu kunjungan normal'
begin;
set role anon;
insert into public.visitor_events (path) values ('/portfolio');
reset role;
select 'T2 ok: insert anon berhasil' as hasil;
rollback;
