-- Pembayaran QRIS dengan bukti bayar.
-- Bukti disimpan di tempat tertutup: pembeli hanya bisa mengirim, hanya admin yang bisa melihat.

alter table public.orders
  add column proof_path   text,
  add column proof_at     timestamptz,
  add column payment_note text not null default '',
  add column zone         text not null default '';
alter table public.orders drop constraint orders_status_check;
alter table public.orders add constraint orders_status_check
  check (status in ('baru','dicek','dibayar','dikirim','selesai','batal'));
grant update (payment_note) on public.orders to authenticated;

alter table public.store_settings
  add column qris_image     text,
  add column shipping_zones jsonb not null default '[]' check (jsonb_typeof(shipping_zones) = 'array');

-- Pesanan: ongkos kirim diambil dari daftar tarif toko, bukan dari kiriman pembeli.
create or replace function public.create_order(customer jsonb, items jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_name  text := btrim(coalesce(customer->>'name',''));
  v_phone text := private.clean_phone(customer->>'phone');
  v_addr  text := btrim(coalesce(customer->>'address',''));
  v_city  text := btrim(coalesce(customer->>'city',''));
  v_zone  text := btrim(coalesce(customer->>'zone',''));
  v_ship  integer;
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
  if v_zone <> '' then
    select (z->>'price')::int into v_ship
    from public.store_settings s, jsonb_array_elements(s.shipping_zones) z where z->>'name' = v_zone limit 1;
    if v_ship is null then raise exception 'Tarif kirim berubah. Pilih lagi wilayah pengiriman.'; end if;
  end if;

  v_code := 'BM-' || upper(substr(replace(gen_random_uuid()::text,'-',''), 1, 10));
  insert into public.orders (code, customer_name, phone, address, city, postal_code, note, subtotal, shipping, zone)
  values (v_code, v_name, v_phone, v_addr, v_city,
          left(coalesce(customer->>'postal_code',''), 10), left(coalesce(customer->>'note',''), 500), 0, v_ship, v_zone)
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

create or replace function public.track_order(p_code text, p_phone text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'code', o.code, 'status', o.status, 'subtotal', o.subtotal, 'shipping', o.shipping,
    'tracking_no', o.tracking_no, 'created_at', o.created_at, 'proof_at', o.proof_at, 'payment_note', o.payment_note,
    'items', (select jsonb_agg(jsonb_build_object('name', i.name, 'size', i.size, 'qty', i.qty, 'price', i.price) order by i.id)
              from public.order_items i where i.order_id = o.id))
  from public.orders o
  where o.code = upper(btrim(p_code)) and o.phone = private.clean_phone(p_phone);
$$;

-- Bukti bayar hanya diterima untuk pesanan yang memang menunggu pembayaran, paling banyak 5 foto.
create function private.can_upload_proof(p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_name ~ '^BM-[0-9A-F]{10}/[0-9a-f-]{36}\.jpg$'
    and exists (select 1 from public.orders o where o.code = split_part(p_name, '/', 1) and o.status in ('baru','dicek') and o.shipping is not null)
    and (select count(*) from storage.objects f where f.bucket_id = 'bukti' and f.name like split_part(p_name, '/', 1) || '/%') < 5;
$$;
revoke all on function private.can_upload_proof(text) from public;
grant usage on schema private to anon;
grant execute on function private.can_upload_proof(text) to anon, authenticated;

create function public.submit_proof(p_code text, p_phone text, p_path text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if split_part(p_path, '/', 1) <> p_code
     or not exists (select 1 from storage.objects f where f.bucket_id = 'bukti' and f.name = p_path) then
    raise exception 'Bukti bayar belum terkirim. Coba unggah lagi.';
  end if;
  update public.orders set status = 'dicek', proof_path = p_path, proof_at = now(), payment_note = ''
  where code = p_code and phone = private.clean_phone(p_phone) and status in ('baru','dicek') and shipping is not null;
  if not found then raise exception 'Pesanan ini tidak sedang menunggu pembayaran.'; end if;
  return true;
end $$;
revoke all on function public.submit_proof(text, text, text) from public;
grant execute on function public.submit_proof(text, text, text) to anon, authenticated;

create or replace function private.sync_stock() returns trigger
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
  elsif new.status in ('baru','dicek','batal') and old.stock_taken then
    update public.products p set stock = p.stock + x.qty
    from (select product_id, sum(qty)::int as qty from public.order_items where order_id = new.id group by product_id) x
    where p.id = x.product_id;
    new.stock_taken := false;
  end if;
  return new;
end $$;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('bukti', 'bukti', false, 5242880, array['image/jpeg']);
create policy "pembeli kirim bukti" on storage.objects for insert to anon, authenticated with check (bucket_id = 'bukti' and private.can_upload_proof(name));
create policy "admin lihat bukti"   on storage.objects for select to authenticated using (bucket_id = 'bukti' and (select private.is_admin()));
create policy "admin hapus bukti"   on storage.objects for delete to authenticated using (bucket_id = 'bukti' and (select private.is_admin()));
