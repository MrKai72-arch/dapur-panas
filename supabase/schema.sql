-- =====================================================================
-- Sistem Order Sarapan Mak : schema database (Supabase / PostgreSQL)
-- Cara guna: Supabase Dashboard > SQL Editor > New query > tampal > Run
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. TABLE
-- ---------------------------------------------------------------------

-- Senarai semua menu mak
create table public.menu_items (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  description text,
  price       numeric(8,2) not null check (price >= 0),
  image_url   text,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now()
);

-- Satu open order (contoh: "Sarapan Sabtu 14 Dis")
create table public.order_sessions (
  id           uuid primary key default gen_random_uuid(),
  title        text not null,
  order_date   date not null,
  closes_at    timestamptz not null,
  status       text not null default 'closed' check (status in ('open', 'closed')),
  delivery_fee numeric(8,2) not null default 0 check (delivery_fee >= 0),
  created_at   timestamptz not null default now()
);

-- Menu yang dijual dalam satu sesi + had kuantiti
create table public.session_items (
  id           uuid primary key default gen_random_uuid(),
  session_id   uuid not null references public.order_sessions(id) on delete cascade,
  menu_item_id uuid not null references public.menu_items(id),
  price        numeric(8,2) not null check (price >= 0),  -- harga disalin, supaya order lama tak berubah
  max_qty      int check (max_qty is null or max_qty > 0), -- null = tiada had
  unique (session_id, menu_item_id)
);

-- Satu order customer
create table public.orders (
  id             uuid primary key default gen_random_uuid(),
  session_id     uuid not null references public.order_sessions(id) on delete cascade,
  order_no       text not null,                       -- contoh A001
  customer_name  text not null,
  phone          text not null,
  address        text,
  fulfillment    text not null check (fulfillment in ('pickup', 'delivery')),
  payment_method text not null check (payment_method in ('duitnow', 'cash')),
  receipt_path   text,                                -- path fail resit dalam Storage
  is_paid        boolean not null default false,
  is_collected   boolean not null default false,
  total          numeric(8,2) not null default 0,
  notes          text,
  created_at     timestamptz not null default now(),
  unique (session_id, order_no)
);

-- Item dalam setiap order
create table public.order_items (
  id              uuid primary key default gen_random_uuid(),
  order_id        uuid not null references public.orders(id) on delete cascade,
  session_item_id uuid not null references public.session_items(id),
  qty             int not null check (qty between 1 and 20),
  unit_price      numeric(8,2) not null
);

create index on public.orders (session_id);
create index on public.order_items (order_id);
create index on public.order_items (session_item_id);

-- Siapa admin (mak, dan awak)
create table public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);

-- ---------------------------------------------------------------------
-- 2. FUNGSI BANTUAN
-- ---------------------------------------------------------------------

create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

-- Menu sesi yang sedang dibuka, dengan baki stok (untuk halaman customer)
create or replace function public.get_open_menu()
returns table (
  session_id      uuid,
  session_title   text,
  closes_at       timestamptz,
  delivery_fee    numeric,
  session_item_id uuid,
  name            text,
  description     text,
  image_url       text,
  price           numeric,
  max_qty         int,
  remaining       int
)
language sql stable security definer set search_path = public
as $$
  select s.id, s.title, s.closes_at, s.delivery_fee,
         si.id, m.name, m.description, m.image_url, si.price, si.max_qty,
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

-- Senarai masak untuk satu sesi (untuk dashboard mak)
create or replace function public.get_cooking_list(p_session_id uuid)
returns table (name text, total_qty bigint)
language sql stable security definer set search_path = public
as $$
  select m.name, coalesce(sum(oi.qty), 0)
  from session_items si
  join menu_items m on m.id = si.menu_item_id
  left join order_items oi on oi.session_item_id = si.id
  where si.session_id = p_session_id and public.is_admin()
  group by m.name
  order by m.name;
$$;

-- ---------------------------------------------------------------------
-- 3. HANTAR ORDER (semak stok + masa tutup dalam satu transaksi)
-- p_items contoh: '[{"session_item_id":"...","qty":2}]'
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
  v_session  order_sessions%rowtype;
  v_item     record;
  v_si       session_items%rowtype;
  v_name     text;
  v_sold     int;
  v_order_id uuid;
  v_no       text;
  v_total    numeric := 0;
begin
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

  -- Had spam: maksimum 3 order bagi satu nombor dalam satu sesi
  if (select count(*) from orders o where o.session_id = p_session_id and o.phone = p_phone) >= 3 then
    raise exception 'Nombor ini sudah membuat 3 order untuk sesi ini.';
  end if;

  -- Nombor order: A001, A002, ...
  select 'A' || lpad((count(*) + 1)::text, 3, '0') into v_no
  from orders o where o.session_id = p_session_id;

  insert into orders (session_id, order_no, customer_name, phone, address,
                      fulfillment, payment_method, notes)
  values (p_session_id, v_no, trim(p_name), p_phone, p_address,
          p_fulfillment, p_payment_method, p_notes)
  returning id into v_order_id;

  -- Semak baki setiap item dan simpan
  for v_item in
    select * from jsonb_to_recordset(p_items) as x(session_item_id uuid, qty int)
  loop
    select * into v_si from session_items
    where id = v_item.session_item_id and session_id = p_session_id
    for update;
    if not found then raise exception 'Menu tidak sah untuk sesi ini.'; end if;

    if v_si.max_qty is not null then
      select coalesce(sum(oi.qty), 0) into v_sold from order_items oi
      where oi.session_item_id = v_si.id;
      if v_sold + v_item.qty > v_si.max_qty then
        select m.name into v_name from menu_items m where m.id = v_si.menu_item_id;
        raise exception 'Maaf, % tinggal % sahaja.', v_name, v_si.max_qty - v_sold;
      end if;
    end if;

    insert into order_items (order_id, session_item_id, qty, unit_price)
    values (v_order_id, v_si.id, v_item.qty, v_si.price);

    v_total := v_total + v_item.qty * v_si.price;
  end loop;

  if p_fulfillment = 'delivery' then
    v_total := v_total + v_session.delivery_fee;
  end if;

  update orders set total = v_total where id = v_order_id;

  return query select v_order_id, v_no, v_total;
end;
$$;

-- Simpan path resit selepas customer upload (order_id ialah UUID, susah diteka)
create or replace function public.attach_receipt(p_order_id uuid, p_path text)
returns void
language sql security definer set search_path = public
as $$
  update orders set receipt_path = p_path
  where id = p_order_id and receipt_path is null;
$$;

revoke execute on function public.get_cooking_list(uuid) from public, anon;
grant  execute on function public.get_open_menu()        to anon, authenticated;
grant  execute on function public.place_order(uuid, text, text, text, text, text, text, jsonb) to anon, authenticated;
grant  execute on function public.attach_receipt(uuid, text) to anon, authenticated;
grant  execute on function public.get_cooking_list(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- 4. ROW LEVEL SECURITY
-- Orang awam: baca menu aktif & sesi yang dibuka sahaja.
-- Order hanya masuk melalui place_order(). Hanya admin boleh baca order.
-- ---------------------------------------------------------------------

alter table public.menu_items     enable row level security;
alter table public.order_sessions enable row level security;
alter table public.session_items  enable row level security;
alter table public.orders         enable row level security;
alter table public.order_items    enable row level security;
alter table public.admins         enable row level security;

create policy "public baca menu aktif" on public.menu_items
  for select using (is_active or public.is_admin());
create policy "admin urus menu" on public.menu_items
  for all using (public.is_admin()) with check (public.is_admin());

create policy "public baca sesi dibuka" on public.order_sessions
  for select using (status = 'open' or public.is_admin());
create policy "admin urus sesi" on public.order_sessions
  for all using (public.is_admin()) with check (public.is_admin());

create policy "public baca item sesi dibuka" on public.session_items
  for select using (
    public.is_admin() or exists (
      select 1 from public.order_sessions s
      where s.id = session_id and s.status = 'open'
    )
  );
create policy "admin urus item sesi" on public.session_items
  for all using (public.is_admin()) with check (public.is_admin());

create policy "admin urus order" on public.orders
  for all using (public.is_admin()) with check (public.is_admin());
create policy "admin urus item order" on public.order_items
  for all using (public.is_admin()) with check (public.is_admin());

create policy "admin lihat senarai admin" on public.admins
  for select using (public.is_admin());

-- ---------------------------------------------------------------------
-- 5. STORAGE: bucket resit (peribadi) dan gambar menu (awam)
-- ---------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('receipts',   'receipts',   false, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('menu-images','menu-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- Sesiapa boleh upload resit, tapi hanya admin boleh lihat
create policy "public upload resit" on storage.objects
  for insert to anon, authenticated with check (bucket_id = 'receipts');
create policy "admin lihat resit" on storage.objects
  for select using (bucket_id = 'receipts' and public.is_admin());

-- Gambar menu: awam boleh lihat, admin sahaja boleh urus
create policy "admin urus gambar menu" on storage.objects
  for all using (bucket_id = 'menu-images' and public.is_admin())
  with check (bucket_id = 'menu-images' and public.is_admin());

-- ---------------------------------------------------------------------
-- 6. DATA CONTOH (boleh padam / tukar ikut menu sebenar mak)
-- ---------------------------------------------------------------------

insert into public.menu_items (name, description, price) values
  ('Nasi Lemak Ayam',  'Nasi lemak, ayam goreng, sambal, telur, timun', 8.00),
  ('Nasi Lemak Biasa', 'Nasi lemak, sambal, telur, ikan bilis',          3.50),
  ('Mee Goreng',       'Mee goreng mamak dengan telur',                   5.00),
  ('Kuih Muih (3 biji)', 'Campuran kuih pilihan hari itu',                2.50);

-- ============================================================
-- Table privileges for the Data API
-- (needed because "Grant API access to new tables automatically"
--  was turned off when the project was created; RLS still applies)
-- ============================================================
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on
  public.menu_items, public.order_sessions, public.session_items,
  public.orders, public.order_items
  to authenticated;
grant select on public.admins to authenticated;