-- =====================================================================
-- FASA B: Sistem point
--   * 1 point untuk setiap RM1 makanan (caj hantar tidak dikira)
--   * Point diberi bila admin tanda order "Dah bayar"
--   * Point tiada tarikh luput
--   * Admin pilih sesi mana yang boleh tebus point, dan harga point setiap menu
-- Jalankan SEKALI di Supabase SQL Editor (selepas fasa_a_auth.sql).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. TETAPAN TEBUS POINT PADA SESI & MENU SESI
-- ---------------------------------------------------------------------
alter table public.order_sessions
  add column if not exists allow_redeem boolean not null default false;

alter table public.session_items
  add column if not exists points_cost int
  check (points_cost is null or points_cost > 0);      -- null = tak boleh tebus

-- Baris order yang ditebus dengan point
alter table public.order_items
  add column if not exists points_used int not null default 0;

-- ---------------------------------------------------------------------
-- 2. BUKU POINT (setiap tambah / tolak direkod)
-- ---------------------------------------------------------------------
create table if not exists public.point_ledger (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  delta      int  not null,                    -- + dapat, - guna
  reason     text not null check (reason in ('earn', 'redeem', 'adjust')),
  order_id   uuid references public.orders(id) on delete set null,
  note       text,
  created_at timestamptz not null default now()
);

create index if not exists point_ledger_user_idx on public.point_ledger (user_id);
-- Satu order hanya boleh beri point sekali, dan tolak point sekali
create unique index if not exists point_ledger_order_reason_idx
  on public.point_ledger (order_id, reason) where order_id is not null;

alter table public.point_ledger enable row level security;

drop policy if exists "lihat point sendiri atau admin" on public.point_ledger;
create policy "lihat point sendiri atau admin" on public.point_ledger
  for select using (user_id = auth.uid() or public.is_admin());

-- Baca sahaja. Tambah/tolak point hanya melalui fungsi di bawah.
grant select on public.point_ledger to authenticated;

-- Baki point customer yang sedang log masuk
create or replace function public.get_my_points()
returns int
language sql stable security definer set search_path = public
as $$
  select coalesce(sum(delta), 0)::int from point_ledger where user_id = auth.uid();
$$;

revoke execute on function public.get_my_points() from public, anon;
grant  execute on function public.get_my_points() to authenticated;

-- ---------------------------------------------------------------------
-- 3. BERI POINT BILA ORDER DITANDA "DAH BAYAR"
-- (kalau admin batalkan "Dah bayar", point itu ditarik balik)
-- ---------------------------------------------------------------------
create or replace function public.award_points()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  v_pts int;
begin
  if new.user_id is null then
    return new;
  end if;

  if new.is_paid and not old.is_paid then
    -- Hanya makanan yang dibayar dengan duit (baris tebus point bernilai RM0)
    select floor(coalesce(sum(qty * unit_price), 0))::int into v_pts
    from order_items where order_id = new.id;

    if v_pts > 0 then
      insert into point_ledger (user_id, delta, reason, order_id)
      values (new.user_id, v_pts, 'earn', new.id)
      on conflict (order_id, reason) where order_id is not null do nothing;
    end if;

  elsif old.is_paid and not new.is_paid then
    delete from point_ledger where order_id = new.id and reason = 'earn';
  end if;

  return new;
end;
$$;

drop trigger if exists orders_award_points on public.orders;
create trigger orders_award_points
  after update of is_paid on public.orders
  for each row execute function public.award_points();

-- Point untuk order yang SUDAH dibayar sebelum sistem point wujud
insert into public.point_ledger (user_id, delta, reason, order_id)
select o.user_id,
       floor(sum(oi.qty * oi.unit_price))::int,
       'earn',
       o.id
from public.orders o
join public.order_items oi on oi.order_id = o.id
where o.is_paid and o.user_id is not null
group by o.id, o.user_id
having floor(sum(oi.qty * oi.unit_price)) > 0
on conflict (order_id, reason) where order_id is not null do nothing;

-- ---------------------------------------------------------------------
-- 4. MENU DIBUKA: tambah maklumat tebus point
-- (jenis data berubah, jadi fungsi lama perlu dibuang dahulu)
-- ---------------------------------------------------------------------
drop function if exists public.get_open_menu();

create function public.get_open_menu()
returns table (
  session_id      uuid,
  session_title   text,
  closes_at       timestamptz,
  delivery_fee    numeric,
  allow_redeem    boolean,
  session_item_id uuid,
  name            text,
  description     text,
  image_url       text,
  price           numeric,
  points_cost     int,
  max_qty         int,
  remaining       int
)
language sql stable security definer set search_path = public
as $$
  select s.id, s.title, s.closes_at, s.delivery_fee, s.allow_redeem,
         si.id, m.name, m.description, m.image_url, si.price,
         case when s.allow_redeem then si.points_cost else null end,
         si.max_qty,
         case when si.max_qty is null then null
              else si.max_qty - coalesce((select sum(oi.qty) from order_items oi
                                          where oi.session_item_id = si.id), 0)::int
         end
  from order_sessions s
  join session_items si on si.session_id = s.id
  join menu_items m     on m.id = si.menu_item_id
  where s.status = 'open' and s.closes_at > now()
  order by m.name;
$$;

grant execute on function public.get_open_menu() to anon, authenticated;

-- ---------------------------------------------------------------------
-- 5. place_order: sokong tebus point
-- p_items contoh:
--   '[{"session_item_id":"...","qty":2},
--     {"session_item_id":"...","qty":1,"redeem":true}]'
-- ---------------------------------------------------------------------
create or replace function public.place_order(
  p_session_id     uuid,
  p_name           text,
  p_phone          text,
  p_address        text,
  p_fulfillment    text,
  p_payment_method text,
  p_notes          text,
  p_items          jsonb
)
returns table (order_id uuid, order_no text, total numeric)
language plpgsql security definer set search_path = public
as $$
declare
  v_uid         uuid := auth.uid();
  v_session     order_sessions%rowtype;
  v_item        record;
  v_si          session_items%rowtype;
  v_name        text;
  v_sold        int;
  v_order_id    uuid;
  v_no          text;
  v_total       numeric := 0;
  v_points_need int := 0;
  v_balance     int;
begin
  if v_uid is null then
    raise exception 'Sila log masuk dahulu.';
  end if;

  -- Kunci profil supaya point tidak boleh digunakan dua kali serentak
  perform 1 from profiles where id = v_uid for update;

  -- Kunci sesi supaya order serentak diproses satu-satu
  select * into v_session from order_sessions where id = p_session_id for update;
  if not found then raise exception 'Sesi order tidak dijumpai.'; end if;
  if v_session.status <> 'open' or v_session.closes_at <= now() then
    raise exception 'Maaf, order untuk sesi ini sudah ditutup.';
  end if;

  -- Validasi input asas
  if coalesce(trim(p_name), '') = '' then raise exception 'Sila isi nama.'; end if;
  if p_phone !~ '^(\+?6?01)[0-9]{8,9}$' then raise exception 'Nombor telefon tidak sah.'; end if;
  if p_fulfillment = 'delivery' and coalesce(trim(p_address), '') = '' then
    raise exception 'Sila isi alamat untuk penghantaran.';
  end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Sila pilih sekurang-kurangnya satu menu.';
  end if;

  -- Had spam: maksimum 3 order bagi satu akaun dalam satu sesi
  if (select count(*) from orders o
      where o.session_id = p_session_id and o.user_id = v_uid) >= 3 then
    raise exception 'Akaun ini sudah membuat 3 order untuk sesi ini.';
  end if;

  -- Nombor order: A001, A002, ...
  select 'A' || lpad((count(*) + 1)::text, 3, '0') into v_no
  from orders o where o.session_id = p_session_id;

  insert into orders (session_id, order_no, customer_name, phone, address,
                      fulfillment, payment_method, notes, user_id)
  values (p_session_id, v_no, trim(p_name), p_phone, p_address,
          p_fulfillment, p_payment_method, p_notes, v_uid)
  returning id into v_order_id;

  -- Semak baki setiap item dan simpan
  for v_item in
    select * from jsonb_to_recordset(p_items)
      as x(session_item_id uuid, qty int, redeem boolean)
  loop
    if v_item.qty is null or v_item.qty < 1 then
      raise exception 'Kuantiti tidak sah.';
    end if;

    select * into v_si from session_items
    where id = v_item.session_item_id and session_id = p_session_id
    for update;
    if not found then raise exception 'Menu tidak sah untuk sesi ini.'; end if;

    select m.name into v_name from menu_items m where m.id = v_si.menu_item_id;

    if v_si.max_qty is not null then
      select coalesce(sum(oi.qty), 0) into v_sold from order_items oi
      where oi.session_item_id = v_si.id;
      if v_sold + v_item.qty > v_si.max_qty then
        raise exception 'Maaf, % tinggal % sahaja.', v_name, v_si.max_qty - v_sold;
      end if;
    end if;

    if coalesce(v_item.redeem, false) then
      if not v_session.allow_redeem or v_si.points_cost is null then
        raise exception '% tidak boleh ditebus dengan point untuk sesi ini.', v_name;
      end if;
      insert into order_items (order_id, session_item_id, qty, unit_price, points_used)
      values (v_order_id, v_si.id, v_item.qty, 0, v_item.qty * v_si.points_cost);
      v_points_need := v_points_need + v_item.qty * v_si.points_cost;
    else
      insert into order_items (order_id, session_item_id, qty, unit_price)
      values (v_order_id, v_si.id, v_item.qty, v_si.price);
      v_total := v_total + v_item.qty * v_si.price;
    end if;
  end loop;

  -- Tolak point (kalau ada menu yang ditebus)
  if v_points_need > 0 then
    select coalesce(sum(delta), 0) into v_balance from point_ledger where user_id = v_uid;
    if v_balance < v_points_need then
      raise exception 'Point tidak mencukupi. Perlu % point, baki anda % point.',
        v_points_need, v_balance;
    end if;
    insert into point_ledger (user_id, delta, reason, order_id)
    values (v_uid, -v_points_need, 'redeem', v_order_id);
  end if;

  if p_fulfillment = 'delivery' then
    v_total := v_total + v_session.delivery_fee;
  end if;

  -- Order yang RM0 (semua ditebus dengan point, ambil sendiri) terus dikira "dah bayar"
  update orders
  set total = v_total,
      is_paid = (v_total = 0)
  where id = v_order_id;

  -- Simpan nama & telefon terkini dalam profil
  update profiles set full_name = trim(p_name), phone = p_phone where id = v_uid;

  return query select v_order_id, v_no, v_total;
end;
$$;

revoke execute on function public.place_order(uuid, text, text, text, text, text, text, jsonb) from public, anon;
grant  execute on function public.place_order(uuid, text, text, text, text, text, text, jsonb) to authenticated;

-- ---------------------------------------------------------------------
-- 6. ADMIN: senarai pelanggan & laraskan point
-- ---------------------------------------------------------------------
create or replace function public.admin_list_customers()
returns table (
  user_id    uuid,
  full_name  text,
  phone      text,
  email      text,
  points      int,
  order_count int,
  joined_at   timestamptz
)
language plpgsql stable security definer set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Hanya admin.';
  end if;

  return query
  select p.id, p.full_name, p.phone, u.email::text,
         coalesce((select sum(l.delta) from point_ledger l where l.user_id = p.id), 0)::int,
         (select count(*) from orders o where o.user_id = p.id)::int,
         p.created_at
  from profiles p
  join auth.users u on u.id = p.id
  where not exists (select 1 from admins a where a.user_id = p.id)
  order by p.created_at desc;
end;
$$;

create or replace function public.admin_adjust_points(p_user uuid, p_delta int, p_note text)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Hanya admin.';
  end if;
  if p_delta = 0 then
    raise exception 'Jumlah point tidak boleh 0.';
  end if;
  if coalesce(trim(p_note), '') = '' then
    raise exception 'Sila isi sebab pelarasan.';
  end if;

  insert into point_ledger (user_id, delta, reason, note)
  values (p_user, p_delta, 'adjust', trim(p_note));
end;
$$;

revoke execute on function public.admin_list_customers() from public, anon;
revoke execute on function public.admin_adjust_points(uuid, int, text) from public, anon;
grant  execute on function public.admin_list_customers() to authenticated;
grant  execute on function public.admin_adjust_points(uuid, int, text) to authenticated;
