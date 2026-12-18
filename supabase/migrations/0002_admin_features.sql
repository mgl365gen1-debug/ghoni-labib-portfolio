-- =========================================================
-- 0002: Draft + Publish, batas upload storage, statistik admin
-- Dijalankan setelah 0001_init.sql.
-- =========================================================

-- ---------- Draft terpisah (tidak pernah terbaca publik) ----------
-- Draft disimpan di tabel terpisah agar RLS per baris dapat memblokir
-- publik dari membaca perubahan yang belum dipublikasikan.
create table public.project_drafts (
  project_id uuid primary key references public.projects(id) on delete cascade,
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  updated_at timestamptz not null default now()
);

create table public.setting_drafts (
  key text primary key references public.site_settings(key) on delete cascade,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

create trigger project_drafts_set_updated_at
before update on public.project_drafts
for each row execute function public.set_updated_at();

create trigger setting_drafts_set_updated_at
before update on public.setting_drafts
for each row execute function public.set_updated_at();

alter table public.project_drafts enable row level security;
alter table public.setting_drafts enable row level security;

create policy "project_drafts_admin_all" on public.project_drafts
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "setting_drafts_admin_all" on public.setting_drafts
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------- Batasi path gambar proyek ----------
alter table public.project_images
  add constraint project_images_path_prefix check (storage_path like 'projects/%');

-- ---------- Batas upload pada bucket ----------
update storage.buckets
set file_size_limit = 10485760,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
where id = 'portfolio';

-- Tulis objek hanya di folder projects/ dan hanya oleh admin
drop policy if exists "portfolio_admin_insert" on storage.objects;
drop policy if exists "portfolio_admin_update" on storage.objects;
create policy "portfolio_admin_insert" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'portfolio' and name like 'projects/%' and public.is_admin()
  );
create policy "portfolio_admin_update" on storage.objects
  for update to authenticated using (bucket_id = 'portfolio' and public.is_admin())
  with check (bucket_id = 'portfolio' and name like 'projects/%' and public.is_admin());

-- ---------- Statistik kunjungan untuk admin ----------
-- Agregasi dilakukan di database (tidak menarik seluruh baris ke aplikasi).
create or replace function public.admin_visits_daily(p_days int default 30)
returns table (day date, visits bigint)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_today date := (now() at time zone 'Asia/Jakarta')::date;
begin
  if not public.is_admin() then
    raise exception 'Akses ditolak.' using errcode = '42501';
  end if;
  if p_days < 1 or p_days > 365 then
    raise exception 'Rentang hari tidak valid.';
  end if;

  return query
  select d.day::date, coalesce(c.visits, 0)::bigint
  from generate_series(v_today - (p_days - 1), v_today, interval '1 day') as d(day)
  left join (
    select (e.created_at at time zone 'Asia/Jakarta')::date as visit_day, count(*) as visits
    from public.visitor_events e
    where e.created_at >= now() - make_interval(days => p_days)
    group by 1
  ) c on c.visit_day = d.day::date
  order by d.day;
end;
$$;

create or replace function public.admin_top_paths(p_days int default 30, p_limit int default 10)
returns table (path text, visits bigint)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Akses ditolak.' using errcode = '42501';
  end if;
  return query
  select e.path, count(*)::bigint
  from public.visitor_events e
  where e.created_at >= now() - make_interval(days => p_days)
  group by e.path
  order by count(*) desc, e.path
  limit p_limit;
end;
$$;

revoke execute on function public.admin_visits_daily(int) from public, anon;
revoke execute on function public.admin_top_paths(int, int) from public, anon;
grant execute on function public.admin_visits_daily(int) to authenticated;
grant execute on function public.admin_top_paths(int, int) to authenticated;
