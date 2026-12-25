-- Admin bisa menolak pesanan dengan alasan yang dilihat pembeli, dan menghapus pesanan.
-- Yang bisa dihapus hanya pesanan yang belum dibayar atau sudah dibatalkan, supaya stok dan catatan uang tidak kacau.

alter table public.orders add column cancel_reason text not null default '' check (char_length(cancel_reason) <= 300);
grant update (cancel_reason) on public.orders to authenticated;
grant delete on public.orders to authenticated;
create policy "admin hapus pesanan" on public.orders for delete to authenticated
  using ((select private.is_admin()) and status in ('baru', 'batal'));

create or replace function public.track_order(p_code text, p_phone text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'code', o.code, 'status', o.status, 'subtotal', o.subtotal, 'shipping', o.shipping,
    'tracking_no', o.tracking_no, 'created_at', o.created_at, 'proof_at', o.proof_at, 'payment_note', o.payment_note,
    'proof_amount', o.proof_amount, 'paid_amount', o.paid_amount, 'pay_method', o.pay_method, 'cancel_reason', o.cancel_reason,
    'items', (select jsonb_agg(jsonb_build_object('name', i.name, 'size', i.size, 'qty', i.qty, 'price', i.price) order by i.id)
              from public.order_items i where i.order_id = o.id))
  from public.orders o
  where o.code = upper(btrim(p_code)) and o.phone = private.clean_phone(p_phone);
$$;
