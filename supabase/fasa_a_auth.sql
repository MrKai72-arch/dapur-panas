-- =====================================================================
-- FASA A: Login customer
-- Jalankan SEKALI di Supabase SQL Editor.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. PROFIL CUSTOMER (nama & telefon disimpan sekali, guna semula)
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id         uuid primary key references auth.users(id) on delete cascade,
  full_name  text not null default '',
  phone      text not null default '',
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "lihat profil sendiri atau admin" on public.profiles;
create policy "lihat profil sendiri atau admin" on public.profiles
  for select using (id = auth.uid() or public.is_admin());

drop policy if exists "kemas kini profil sendiri" on public.profiles;
create policy "kemas kini profil sendiri" on public.profiles
  for update using (id = auth.uid()) with check (id = auth.uid());

-- Customer hanya boleh ubah nama & telefon sendiri
grant select on public.profiles to authenticated;
grant update (full_name, phone) on public.profiles to authenticated;

-- Cipta profil secara automatik bila akaun baru didaftarkan
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, phone)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    coalesce(new.raw_user_meta_data->>'phone', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Profil untuk akaun yang sudah wujud (contohnya akaun admin)
insert into public.profiles (id)
select id from auth.users
on conflict (id) do nothing;

-- ---------------------------------------------------------------------
-- 2. ORDER DIKAITKAN DENGAN AKAUN
-- ---------------------------------------------------------------------
alter table public.orders
  add column if not exists user_id uuid references auth.users(id) on delete set null;

create index if not exists orders_user_id_idx on public.orders (user_id);

-- Customer boleh lihat order sendiri (untuk halaman "Order saya")
drop policy if exists "customer lihat order sendiri" on public.orders;
create policy "customer lihat order sendiri" on public.orders
  for select using (user_id = auth.uid());

drop policy if exists "customer lihat item order sendiri" on public.order_items;
create policy "customer lihat item order sendiri" on public.order_items
  for select using (
    exists (select 1 from public.orders o
            where o.id = order_id and o.user_id = auth.uid())
  );

-- Customer perlu baca nama menu untuk sejarah order
drop policy if exists "customer lihat item sesi order sendiri" on public.session_items;
create policy "customer lihat item sesi order sendiri" on public.session_items
  for select using (
    exists (select 1 from public.order_items oi
            join public.orders o on o.id = oi.order_id
            where oi.session_item_id = session_items.id and o.user_id = auth.uid())
  );

drop policy if exists "customer lihat sesi order sendiri" on public.order_sessions;
create policy "customer lihat sesi order sendiri" on public.order_sessions
  for select using (
    exists (select 1 from public.orders o
            where o.session_id = order_sessions.id and o.user_id = auth.uid())
  );

-- ---------------------------------------------------------------------
-- 3. place_order: WAJIB LOG MASUK
-- (nama parameter & susunan sama macam dulu, supaya kod lain tak rosak)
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
  v_uid      uuid := auth.uid();
  v_session  order_sessions%rowtype;
  v_item     record;
  v_si       session_items%rowtype;
  v_name     text;
  v_sold     int;
  v_order_id uuid;
  v_no       text;
  v_total    numeric := 0;
begin
  if v_uid is null then
    raise exception 'Sila log masuk dahulu.';
  end if;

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

  -- Simpan nama & telefon terkini dalam profil (untuk isi automatik lain kali)
  update profiles set full_name = trim(p_name), phone = p_phone where id = v_uid;

  return query select v_order_id, v_no, v_total;
end;
$$;

-- ---------------------------------------------------------------------
-- 4. attach_receipt: hanya pemilik order
-- ---------------------------------------------------------------------
create or replace function public.attach_receipt(p_order_id uuid, p_path text)
returns void
language sql security definer set search_path = public
as $$
  update orders set receipt_path = p_path
  where id = p_order_id and user_id = auth.uid() and receipt_path is null;
$$;

-- Orang yang tidak log masuk tidak boleh order atau upload resit lagi
revoke execute on function public.place_order(uuid, text, text, text, text, text, text, jsonb) from public, anon;
revoke execute on function public.attach_receipt(uuid, text) from public, anon;
grant  execute on function public.place_order(uuid, text, text, text, text, text, text, jsonb) to authenticated;
grant  execute on function public.attach_receipt(uuid, text) to authenticated;

-- ---------------------------------------------------------------------
-- 5. STORAGE: hanya pemilik order boleh upload resit ke folder order itu
-- ---------------------------------------------------------------------
drop policy if exists "public upload resit" on storage.objects;
drop policy if exists "customer upload resit order sendiri" on storage.objects;
create policy "customer upload resit order sendiri" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'receipts'
    and exists (
      select 1 from public.orders o
      where o.id::text = (storage.foldername(name))[1]
        and o.user_id = auth.uid()
    )
  );
