-- Jadual kecil untuk keep-alive: setiap ping akan KEMAS KINI satu baris
-- (tulisan sebenar ke database, supaya Supabase kira sebagai aktiviti)
create table if not exists public.keep_alive (
  id        int primary key,
  pinged_at timestamptz not null default now()
);
alter table public.keep_alive enable row level security;
insert into public.keep_alive (id) values (1) on conflict do nothing;

create or replace function public.keep_alive()
returns timestamptz
language sql
security definer
set search_path = public
as $$
  update public.keep_alive set pinged_at = now() where id = 1
  returning pinged_at;
$$;

revoke all on function public.keep_alive() from public;
grant execute on function public.keep_alive() to anon, authenticated;
