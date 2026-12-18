-- =========================================================
-- GHONI LABIB portfolio: skema awal + RLS
-- =========================================================

-- ---------- Admin (satu akun) ----------
create table public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

-- Hanya satu baris admin yang diizinkan.
create or replace function public.enforce_single_admin()
returns trigger language plpgsql as $$
begin
  if exists (select 1 from public.admins) then
    raise exception 'Hanya satu akun administrator yang diizinkan.';
  end if;
  return new;
end;
$$;

create trigger admins_single_row
before insert on public.admins
for each row execute function public.enforce_single_admin();

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.admins a where a.user_id = auth.uid());
$$;

revoke execute on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------- Kategori & subkategori ----------
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 80),
  name text not null check (char_length(name) between 1 and 80),
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table public.subcategories (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories(id) on delete cascade,
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 80),
  name text not null check (char_length(name) between 1 and 80),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  unique (category_id, slug)
);

-- ---------- Proyek ----------
create table public.projects (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) between 1 and 120),
  title text not null check (char_length(title) between 1 and 160),
  client text check (client is null or char_length(client) <= 160),
  category_id uuid references public.categories(id) on delete set null,
  subcategory_id uuid references public.subcategories(id) on delete set null,
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  is_featured boolean not null default false,
  featured_order integer,
  sort_order integer not null default 0,
  summary text check (summary is null or char_length(summary) <= 400),
  background text,
  challenge text,
  goal text,
  process text,
  concepts text,
  result text,
  software text[] not null default '{}',
  cover_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index projects_public_idx on public.projects (status, sort_order);
create index projects_featured_idx on public.projects (is_featured, featured_order) where is_featured;

create trigger projects_set_updated_at
before update on public.projects
for each row execute function public.set_updated_at();

create table public.project_images (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  storage_path text not null check (char_length(storage_path) between 1 and 500),
  kind text not null default 'process' check (kind in ('cover', 'concept', 'mockup', 'process', 'result')),
  caption text check (caption is null or char_length(caption) <= 300),
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index project_images_project_idx on public.project_images (project_id, sort_order);

-- ---------- Pengaturan situs (homepage, about, kontak, sosial, SEO, layanan) ----------
create table public.site_settings (
  key text primary key check (key in ('home', 'about', 'contact', 'socials', 'seo', 'services')),
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create trigger site_settings_set_updated_at
before update on public.site_settings
for each row execute function public.set_updated_at();

-- ---------- Analitik kunjungan (tanpa IP, tanpa data pribadi) ----------
create table public.visitor_events (
  id bigint generated always as identity primary key,
  path text not null check (char_length(path) between 1 and 200 and path like '/%'),
  created_at timestamptz not null default now()
);

create index visitor_events_created_idx on public.visitor_events (created_at);

-- =========================================================
-- Row Level Security
-- =========================================================
alter table public.admins enable row level security;
alter table public.categories enable row level security;
alter table public.subcategories enable row level security;
alter table public.projects enable row level security;
alter table public.project_images enable row level security;
alter table public.site_settings enable row level security;
alter table public.visitor_events enable row level security;

-- admins: admin hanya bisa melihat barisnya sendiri; penulisan hanya lewat SQL/dashboard
create policy "admins_self_read" on public.admins
  for select to authenticated using (user_id = auth.uid());

-- categories
create policy "categories_public_read" on public.categories
  for select to anon, authenticated using (true);
create policy "categories_admin_all" on public.categories
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- subcategories
create policy "subcategories_public_read" on public.subcategories
  for select to anon, authenticated using (true);
create policy "subcategories_admin_all" on public.subcategories
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- projects: publik hanya melihat yang published
create policy "projects_public_read" on public.projects
  for select to anon, authenticated using (status = 'published');
create policy "projects_admin_all" on public.projects
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- project_images: publik hanya melihat gambar proyek yang published
create policy "project_images_public_read" on public.project_images
  for select to anon, authenticated using (
    exists (select 1 from public.projects p where p.id = project_images.project_id and p.status = 'published')
  );
create policy "project_images_admin_all" on public.project_images
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- site_settings
create policy "site_settings_public_read" on public.site_settings
  for select to anon, authenticated using (true);
create policy "site_settings_admin_all" on public.site_settings
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- visitor_events: pengunjung anonim boleh mencatat path, hanya admin yang bisa membaca
create policy "visitor_events_anon_insert" on public.visitor_events
  for insert to anon, authenticated with check (
    char_length(path) between 1 and 200 and path like '/%' and path not like '/admin%'
  );
create policy "visitor_events_admin_read" on public.visitor_events
  for select to authenticated using (public.is_admin());

-- =========================================================
-- Storage: bucket publik untuk gambar, penulisan hanya admin
-- =========================================================
insert into storage.buckets (id, name, public)
values ('portfolio', 'portfolio', true)
on conflict (id) do nothing;

create policy "portfolio_public_read" on storage.objects
  for select to anon, authenticated using (bucket_id = 'portfolio');
create policy "portfolio_admin_insert" on storage.objects
  for insert to authenticated with check (bucket_id = 'portfolio' and public.is_admin());
create policy "portfolio_admin_update" on storage.objects
  for update to authenticated using (bucket_id = 'portfolio' and public.is_admin())
  with check (bucket_id = 'portfolio' and public.is_admin());
create policy "portfolio_admin_delete" on storage.objects
  for delete to authenticated using (bucket_id = 'portfolio' and public.is_admin());

-- =========================================================
-- Data awal: kategori dari spesifikasi + baris pengaturan kosong
-- =========================================================
insert into public.categories (slug, name, sort_order) values
  ('branding-logo', 'Branding & Logo', 1),
  ('poster-editorial', 'Poster & Editorial', 2),
  ('packaging', 'Packaging', 3),
  ('social-media', 'Social Media', 4),
  ('banner-percetakan', 'Banner & Percetakan', 5)
on conflict (slug) do nothing;

insert into public.site_settings (key, value) values
  ('home', '{}'::jsonb),
  ('about', '{}'::jsonb),
  ('contact', '{}'::jsonb),
  ('socials', '{}'::jsonb),
  ('seo', '{}'::jsonb),
  ('services', '[]'::jsonb)
on conflict (key) do nothing;

-- =========================================================
-- Membuat akun admin (lakukan sekali setelah akun dibuat di Supabase Auth):
--   1. Authentication > Users > Add user (email + password), lalu matikan public signup
--      di Authentication > Providers > Email.
--   2. insert into public.admins (user_id)
--      select id from auth.users where email = 'email-admin@contoh.com';
-- =========================================================
