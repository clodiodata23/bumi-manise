-- Memesan bisa diwajibkan masuk dengan Google. Melihat produk tetap bebas.
-- Kewajibannya dinyalakan admin dari menu Info toko, setelah Google dipasang di Supabase.

alter table public.store_settings add column require_login boolean not null default false;
alter table public.orders
  add column user_id     uuid references auth.users(id) on delete set null,
  add column buyer_email text not null default '';
create index orders_user_idx on public.orders (user_id, created_at desc);

create or replace function public.create_order(customer jsonb, items jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_name  text := btrim(coalesce(customer->>'name',''));
  v_phone text := private.clean_phone(customer->>'phone');
  v_addr  text := btrim(coalesce(customer->>'address',''));
  v_city  text := btrim(coalesce(customer->>'city',''));
  v_zone  text := btrim(coalesce(customer->>'zone',''));
  v_ship  integer;
  v_user  uuid := (select auth.uid());
  v_email text := '';
  v_need  boolean;
  v_id    uuid;
  v_code  text;
  v_sum   bigint := 0;
  v_qty   integer;
  v_size  text;
  it      jsonb;
  p       public.products%rowtype;
begin
  select s.require_login into v_need from public.store_settings s;
  if v_user is not null then
    if exists (select 1 from auth.identities i where i.user_id = v_user and i.provider = 'google') or private.is_admin() then
      select coalesce(u.email, '') into v_email from auth.users u where u.id = v_user;
    else v_user := null; end if;
  end if;
  if v_need and v_user is null then raise exception 'Masuk dengan Google dulu untuk memesan.'; end if;
  if v_user is not null and not private.is_admin() and
     (select count(*) from public.orders o where o.user_id = v_user and o.status = 'baru') >= 3 then
    raise exception 'Anda masih punya 3 pesanan yang belum dibayar. Bayar dulu, atau minta penjual membatalkannya.';
  end if;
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
  if v_zone <> '' then
    select (z->>'price')::int into v_ship
    from public.store_settings s, jsonb_array_elements(s.shipping_zones) z where z->>'name' = v_zone limit 1;
    if v_ship is null then raise exception 'Tarif kirim berubah. Pilih lagi wilayah pengiriman.'; end if;
  end if;

  v_code := 'BM-' || upper(substr(replace(gen_random_uuid()::text,'-',''), 1, 10));
  insert into public.orders (code, customer_name, phone, address, city, postal_code, note, subtotal, shipping, zone, user_id, buyer_email)
  values (v_code, v_name, v_phone, v_addr, v_city,
          left(coalesce(customer->>'postal_code',''), 10), left(coalesce(customer->>'note',''), 500), 0, v_ship, v_zone, v_user, v_email)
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
  return jsonb_build_object('code', v_code, 'subtotal', v_sum, 'shipping', v_ship);
end $$;

-- Pesanan milik akun yang sedang masuk, supaya muncul juga di perangkat lain.
create function public.my_orders() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('code', o.code, 'phone', o.phone, 'total', o.subtotal + coalesce(o.shipping, 0), 'created_at', o.created_at,
    'items', (select jsonb_agg(jsonb_build_object('id', i.product_id, 'name', i.name, 'size', i.size, 'qty', i.qty) order by i.id) from public.order_items i where i.order_id = o.id))
    order by o.created_at desc), '[]')
  from (select * from public.orders where user_id = (select auth.uid()) order by created_at desc limit 20) o;
$$;
revoke all on function public.my_orders() from public, anon;
grant execute on function public.my_orders() to authenticated;
