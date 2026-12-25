-- Bukti bayar selalu bisa dikirim, rekening toko tersusun rapi, catatan uang masuk, dan banyak foto per produk.

alter table public.products
  add column images text[] not null default '{}' check (cardinality(images) <= 8);

alter table public.store_settings
  add column payment_accounts jsonb not null default '[]' check (jsonb_typeof(payment_accounts) = 'array');

alter table public.orders
  add column pay_method   text not null default '',
  add column proof_amount integer check (proof_amount >= 0), -- tagihan saat bukti dikirim
  add column paid_amount  integer check (paid_amount >= 0),  -- uang yang disetujui admin
  add column paid_at      timestamptz;
grant update (paid_amount) on public.orders to authenticated;

-- Status "dicek" tanpa bukti membuat pembeli tersangkut, jadi dikembalikan ke menunggu pembayaran.
update public.orders set status = 'baru' where status = 'dicek' and proof_path is null;

create or replace function private.can_upload_proof(p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_name ~ '^BM-[0-9A-F]{10}/[0-9a-f-]{36}\.jpg$'
    and exists (select 1 from public.orders o where o.code = split_part(p_name, '/', 1) and o.status in ('baru','dicek'))
    and (select count(*) from storage.objects f where f.bucket_id = 'bukti' and f.name like split_part(p_name, '/', 1) || '/%') < 10;
$$;

drop function public.submit_proof(text, text, text);
create function public.submit_proof(p_code text, p_phone text, p_path text, p_method text default '') returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if split_part(p_path, '/', 1) <> p_code
     or not exists (select 1 from storage.objects f where f.bucket_id = 'bukti' and f.name = p_path) then
    raise exception 'Bukti bayar belum terkirim. Coba unggah lagi.';
  end if;
  update public.orders set status = 'dicek', proof_path = p_path, proof_at = now(), payment_note = '',
    proof_amount = subtotal + coalesce(shipping, 0), pay_method = left(btrim(coalesce(p_method, '')), 60)
  where code = p_code and phone = private.clean_phone(p_phone) and status in ('baru','dicek');
  if not found then raise exception 'Pesanan ini tidak sedang menunggu pembayaran.'; end if;
  return true;
end $$;
revoke all on function public.submit_proof(text, text, text, text) from public;
grant execute on function public.submit_proof(text, text, text, text) to anon, authenticated;

create or replace function public.track_order(p_code text, p_phone text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'code', o.code, 'status', o.status, 'subtotal', o.subtotal, 'shipping', o.shipping,
    'tracking_no', o.tracking_no, 'created_at', o.created_at, 'proof_at', o.proof_at, 'payment_note', o.payment_note,
    'proof_amount', o.proof_amount, 'paid_amount', o.paid_amount, 'pay_method', o.pay_method,
    'items', (select jsonb_agg(jsonb_build_object('name', i.name, 'size', i.size, 'qty', i.qty, 'price', i.price) order by i.id)
              from public.order_items i where i.order_id = o.id))
  from public.orders o
  where o.code = upper(btrim(p_code)) and o.phone = private.clean_phone(p_phone);
$$;

create or replace function private.sync_stock() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  new.stock_taken := old.stock_taken;
  if new.status = 'dicek' and new.proof_path is null then
    raise exception 'Pembeli belum mengirim bukti bayar untuk pesanan ini.';
  end if;
  if new.status in ('dibayar','dikirim','selesai') and not old.stock_taken then
    for r in select product_id, max(name) as name, sum(qty)::int as qty from public.order_items
             where order_id = new.id and product_id is not null group by product_id order by product_id loop
      update public.products set stock = stock - r.qty where id = r.product_id and stock >= r.qty;
      if not found then raise exception 'Stok % tidak cukup untuk pesanan ini.', r.name; end if;
    end loop;
    new.stock_taken := true;
    new.paid_at := coalesce(old.paid_at, now());
    new.paid_amount := coalesce(new.paid_amount, case when old.status = 'dicek' then new.proof_amount end, new.subtotal + coalesce(new.shipping, 0));
  elsif new.status in ('baru','dicek','batal') and old.stock_taken then
    update public.products p set stock = p.stock + x.qty
    from (select product_id, sum(qty)::int as qty from public.order_items where order_id = new.id group by product_id) x
    where p.id = x.product_id;
    new.stock_taken := false;
  end if;
  -- Dibatalkan setelah dibayar: catatan uangnya disimpan supaya jelas berapa yang harus dikembalikan.
  if new.status in ('baru','dicek') then new.paid_at := null; new.paid_amount := null; end if;
  return new;
end $$;
