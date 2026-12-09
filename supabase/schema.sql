-- Ayhan Çirkin – Ziyaretçi istatistikleri
-- Supabase > SQL Editor'e yapıştırıp "Run" deyin.

-- 1) Olay tablosu
create table if not exists public.events (
  id          bigint generated always as identity primary key,
  created_at  timestamptz not null default now(),
  type        text not null check (type in ('pageview', 'click')),
  page        text not null check (char_length(page) <= 100),
  target      text check (target in ('call', 'whatsapp', 'pdf')),
  visitor_id  text not null check (char_length(visitor_id) between 8 and 64),
  device      text check (device in ('mobile', 'desktop')),
  referrer    text check (char_length(referrer) <= 100)
);

create index if not exists events_created_at_idx on public.events (created_at);

-- 2) Güvenlik: ziyaretçiler sadece ekleyebilir, kimse doğrudan okuyamaz
alter table public.events enable row level security;

revoke all on public.events from anon, authenticated;
grant insert on public.events to anon, authenticated;

drop policy if exists "events_insert_only" on public.events;
create policy "events_insert_only" on public.events
  for insert to anon, authenticated
  with check (true);

-- 3) Panel istatistikleri (sadece giriş yapmış kullanıcı çağırabilir)
-- p_days: 1 = bugün, 7 = son 7 gün, 30 = son 30 gün, 0 = tümü
create or replace function public.get_stats(p_days int default 7)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_since  timestamptz;
  v_result json;
begin
  if auth.uid() is null then
    raise exception 'yetkisiz';
  end if;

  if p_days is null or p_days <= 0 then
    v_since := '-infinity';
  else
    v_since := (date_trunc('day', now() at time zone 'Europe/Istanbul')
                - (p_days - 1) * interval '1 day') at time zone 'Europe/Istanbul';
  end if;

  with e as (
    select * from public.events where created_at >= v_since
  )
  select json_build_object(
    'visitors',  (select count(distinct visitor_id) from e where type = 'pageview'),
    'pageviews', (select count(*) from e where type = 'pageview'),
    'pages', (select coalesce(json_object_agg(page, c), '{}'::json)
              from (select page, count(*) c from e where type = 'pageview' group by page) s),
    'clicks', (select coalesce(json_object_agg(target, c), '{}'::json)
               from (select target, count(*) c from e where type = 'click' group by target) s),
    'devices', (select coalesce(json_object_agg(device, c), '{}'::json)
                from (select coalesce(device, 'desktop') device, count(distinct visitor_id) c
                      from e where type = 'pageview' group by 1) s),
    'referrers', (select coalesce(json_agg(json_build_object('source', ref, 'count', c) order by c desc), '[]'::json)
                  from (select coalesce(nullif(referrer, ''), 'Doğrudan') ref, count(distinct visitor_id) c
                        from e where type = 'pageview' group by 1 order by 2 desc limit 10) s),
    'daily', (select coalesce(json_agg(json_build_object('day', d, 'visitors', v, 'pageviews', p) order by d), '[]'::json)
              from (select (created_at at time zone 'Europe/Istanbul')::date d,
                           count(distinct visitor_id) filter (where type = 'pageview') v,
                           count(*) filter (where type = 'pageview') p
                    from e group by 1) s)
  ) into v_result;

  return v_result;
end;
$$;

revoke execute on function public.get_stats(int) from public, anon;
grant execute on function public.get_stats(int) to authenticated;
