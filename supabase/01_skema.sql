-- Bumi Manise: skema toko online
-- Prinsip keamanan:
--   * Pengunjung hanya bisa MEMBACA produk aktif dan info toko.
--   * Pesanan dibuat lewat fungsi create_order (harga dihitung di server).
--   * Data pelanggan hanya bisa dibaca oleh admin.

create schema if not exists private;

-- ---------- Tabel ----------
create table public.products (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name        text not null check (char_length(name) between 2 and 120),
  category    text not null check (category in ('fashion','daur-ulang','kerajinan','alami','rempah')),
  price       integer not null check (price >= 0),
  description text not null default '',
  material    text not null default '',
  care        text not null default '',
  sizes       text[] not null default '{}',
  stock       integer not null default 0 check (stock >= 0),
  image_url   text,
  art         text not null default 'tote',
  tone        text not null default 'daun',
  active      boolean not null default true,
  featured    boolean not null default false,
  created_at  timestamptz not null default now()
);

create table public.orders (
  id            uuid primary key default gen_random_uuid(),
  code          text not null unique,
  customer_name text not null,
  phone         text not null,
  address       text not null,
  city          text not null,
  postal_code   text not null default '',
  note          text not null default '',
  subtotal      integer not null check (subtotal >= 0),
  shipping      integer check (shipping >= 0),
  status        text not null default 'baru' check (status in ('baru','dibayar','dikirim','selesai','batal')),
  tracking_no   text not null default '',
  stock_taken   boolean not null default false,
  created_at    timestamptz not null default now()
);
create index orders_created_idx on public.orders (created_at desc);
create index orders_phone_idx on public.orders (phone, created_at desc);

create table public.order_items (
  id         bigint generated always as identity primary key,
  order_id   uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  name       text not null,
  size       text not null default '',
  price      integer not null,
  qty        integer not null check (qty > 0)
);
create index order_items_order_idx on public.order_items (order_id);
create index order_items_product_idx on public.order_items (product_id);

create table public.store_settings (
  id           integer primary key default 1 check (id = 1),
  whatsapp     text not null default '',
  payment_info text not null default '',
  announcement text not null default '',
  address      text not null default '',
  instagram    text not null default '',
  hero_image   text
);
insert into public.store_settings (id) values (1);

create table private.admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table private.admins enable row level security;

-- ---------- Siapa admin? ----------
create function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.admins where user_id = (select auth.uid()));
$$;
revoke all on function private.is_admin() from public;
grant usage on schema private to authenticated;
grant execute on function private.is_admin() to authenticated;

create function public.am_i_admin() returns boolean
language sql stable security invoker set search_path = '' as $$
  select private.is_admin();
$$;
revoke all on function public.am_i_admin() from public, anon;
grant execute on function public.am_i_admin() to authenticated;

-- ---------- Hak akses ----------
revoke all on public.products, public.orders, public.order_items, public.store_settings from anon, authenticated;
grant select on public.products, public.store_settings to anon, authenticated;
grant insert, update, delete on public.products to authenticated;
grant update on public.store_settings to authenticated;
grant select on public.orders, public.order_items to authenticated;
grant update (status, shipping, tracking_no) on public.orders to authenticated;

alter table public.products       enable row level security;
alter table public.orders         enable row level security;
alter table public.order_items    enable row level security;
alter table public.store_settings enable row level security;

create policy "pengunjung melihat produk aktif" on public.products for select to anon using (active);
create policy "login melihat produk"  on public.products for select to authenticated using (active or (select private.is_admin()));
create policy "admin tambah produk"   on public.products for insert to authenticated with check ((select private.is_admin()));
create policy "admin ubah produk"     on public.products for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "admin hapus produk"    on public.products for delete to authenticated using ((select private.is_admin()));
create policy "info toko publik"      on public.store_settings for select to anon, authenticated using (true);
create policy "admin ubah info toko"  on public.store_settings for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "admin lihat pesanan"   on public.orders for select to authenticated using ((select private.is_admin()));
create policy "admin ubah pesanan"    on public.orders for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "admin lihat isi pesanan" on public.order_items for select to authenticated using ((select private.is_admin()));

-- ---------- Nomor HP: 0812... / 812... / +62 812... menjadi 62812... ----------
create function private.clean_phone(p text) returns text
language sql immutable set search_path = '' as $$
  select regexp_replace(regexp_replace(regexp_replace(coalesce(p,''), '\D', '', 'g'), '^0', '62'), '^8', '628');
$$;

-- ---------- Membuat pesanan ----------
create function public.create_order(customer jsonb, items jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_name  text := btrim(coalesce(customer->>'name',''));
  v_phone text := private.clean_phone(customer->>'phone');
  v_addr  text := btrim(coalesce(customer->>'address',''));
  v_city  text := btrim(coalesce(customer->>'city',''));
  v_id    uuid;
  v_code  text;
  v_sum   bigint := 0;
  v_qty   integer;
  v_size  text;
  it      jsonb;
  p       public.products%rowtype;
begin
  if char_length(v_name) not between 2 and 100 then raise exception 'Nama penerima belum benar.'; end if;
  if v_phone !~ '^\d{9,15}$' then raise exception 'Nomor WhatsApp belum benar.'; end if;
  if char_length(v_addr) not between 8 and 500 then raise exception 'Tulis alamat lengkap, minimal 8 huruf.'; end if;
  if char_length(v_city) not between 2 and 100 then raise exception 'Isi kota atau kabupaten.'; end if;
  if jsonb_typeof(items) is distinct from 'array' or jsonb_array_length(items) not between 1 and 30 then
    raise exception 'Keranjang kosong atau terlalu banyak jenis produk.';
  end if;
  if (select count(*) from public.orders o where o.phone = v_phone and o.created_at > now() - interval '1 hour') >= 5 then
    raise exception 'Terlalu banyak pesanan dari nomor ini. Coba lagi satu jam lagi.';
  end if;

  v_code := 'BM-' || upper(substr(replace(gen_random_uuid()::text,'-',''), 1, 10));
  insert into public.orders (code, customer_name, phone, address, city, postal_code, note, subtotal)
  values (v_code, v_name, v_phone, v_addr, v_city,
          left(coalesce(customer->>'postal_code',''), 10), left(coalesce(customer->>'note',''), 500), 0)
  returning id into v_id;

  for it in select * from jsonb_array_elements(items) loop
    if coalesce(it->>'qty','') !~ '^\d{1,2}$' or (it->>'qty')::int < 1 then raise exception 'Jumlah produk tidak benar.'; end if;
    v_qty  := (it->>'qty')::int;
    v_size := coalesce(it->>'size','');
    select * into p from public.products where id = (it->>'product_id')::uuid and active;
    if not found then raise exception 'Ada produk yang sudah tidak dijual. Hapus dari keranjang lalu coba lagi.'; end if;
    if cardinality(p.sizes) > 0 and not (v_size = any (p.sizes)) then raise exception 'Pilih ukuran untuk %.', p.name; end if;
    if cardinality(p.sizes) = 0 then v_size := ''; end if;
    insert into public.order_items (order_id, product_id, name, size, price, qty)
    values (v_id, p.id, p.name, v_size, p.price, v_qty);
    if (select sum(oi.qty) from public.order_items oi where oi.order_id = v_id and oi.product_id = p.id) > p.stock then
      raise exception 'Stok % tinggal %.', p.name, p.stock;
    end if;
    v_sum := v_sum + p.price::bigint * v_qty;
  end loop;

  if v_sum > 2000000000 then raise exception 'Nilai pesanan terlalu besar.'; end if;
  update public.orders set subtotal = v_sum where id = v_id;
  return jsonb_build_object('code', v_code, 'subtotal', v_sum);
end $$;
revoke all on function public.create_order(jsonb, jsonb) from public;
grant execute on function public.create_order(jsonb, jsonb) to anon, authenticated;

-- ---------- Cek pesanan (butuh kode DAN nomor WhatsApp) ----------
create function public.track_order(p_code text, p_phone text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'code', o.code, 'status', o.status, 'subtotal', o.subtotal, 'shipping', o.shipping,
    'tracking_no', o.tracking_no, 'created_at', o.created_at,
    'items', (select jsonb_agg(jsonb_build_object('name', i.name, 'size', i.size, 'qty', i.qty, 'price', i.price) order by i.id)
              from public.order_items i where i.order_id = o.id))
  from public.orders o
  where o.code = upper(btrim(p_code)) and o.phone = private.clean_phone(p_phone);
$$;
revoke all on function public.track_order(text, text) from public;
grant execute on function public.track_order(text, text) to anon, authenticated;

-- ---------- Stok berkurang saat admin menandai "dibayar", kembali saat "batal" ----------
create function private.sync_stock() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  new.stock_taken := old.stock_taken;
  if new.status in ('dibayar','dikirim','selesai') and not old.stock_taken then
    for r in select product_id, max(name) as name, sum(qty)::int as qty from public.order_items
             where order_id = new.id and product_id is not null group by product_id order by product_id loop
      update public.products set stock = stock - r.qty where id = r.product_id and stock >= r.qty;
      if not found then raise exception 'Stok % tidak cukup untuk pesanan ini.', r.name; end if;
    end loop;
    new.stock_taken := true;
  elsif new.status in ('baru','batal') and old.stock_taken then
    update public.products p set stock = p.stock + x.qty
    from (select product_id, sum(qty)::int as qty from public.order_items where order_id = new.id group by product_id) x
    where p.id = x.product_id;
    new.stock_taken := false;
  end if;
  return new;
end $$;
revoke all on function private.sync_stock() from public;
create trigger orders_sync_stock before update on public.orders
for each row execute function private.sync_stock();

-- ---------- Penyimpanan foto produk ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('produk', 'produk', true, 5242880, array['image/webp','image/jpeg','image/png']);
create policy "admin lihat foto"  on storage.objects for select to authenticated using (bucket_id = 'produk' and (select private.is_admin()));
create policy "admin unggah foto" on storage.objects for insert to authenticated with check (bucket_id = 'produk' and (select private.is_admin()));
create policy "admin ubah foto"   on storage.objects for update to authenticated using (bucket_id = 'produk' and (select private.is_admin()));
create policy "admin hapus foto"  on storage.objects for delete to authenticated using (bucket_id = 'produk' and (select private.is_admin()));
