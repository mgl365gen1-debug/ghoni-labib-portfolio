-- =========================================================
-- 0004: Batas laju pencatatan kunjungan
-- Endpoint pencatatan dapat diakses anonim, jadi insert dibatasi di database:
-- maksimal 600 baris per menit untuk seluruh situs. Pengunjung normal jauh di bawah batas ini.
-- =========================================================

create or replace function public.visitor_events_throttle()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (select count(*) from public.visitor_events where created_at > now() - interval '1 minute') >= 600 then
    raise exception 'Batas pencatatan kunjungan tercapai. Coba lagi sebentar.' using errcode = '53400';
  end if;
  return new;
end;
$$;

create trigger visitor_events_throttle
before insert on public.visitor_events
for each row execute function public.visitor_events_throttle();
