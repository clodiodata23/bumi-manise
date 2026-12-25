-- Daftar akun yang pernah masuk, dan blokir akun yang iseng. Hanya admin yang bisa memakainya.

create table private.blocked_buyers (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  blocked_at timestamptz not null default now()
);
alter table private.blocked_buyers enable row level security;

create function public.list_customers() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Khusus pengelola toko.'; end if;
  return (
    select coalesce(jsonb_agg(to_jsonb(c) order by c.last_seen desc nulls last), '[]') from (
      select u.id, coalesce(u.email, '') as email,
        left(coalesce(u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name', ''), 100) as name,
        u.created_at as joined, u.last_sign_in_at as last_seen,
        exists (select 1 from private.admins a where a.user_id = u.id) as admin,
        exists (select 1 from private.blocked_buyers b where b.user_id = u.id) as blocked,
        (select count(*) from public.orders o where o.user_id = u.id) as orders,
        (select count(*) from public.orders o where o.user_id = u.id and o.status = 'batal') as cancelled,
        (select coalesce(sum(o.paid_amount), 0) from public.orders o where o.user_id = u.id and o.status <> 'batal') as spent,
        (select o.phone from public.orders o where o.user_id = u.id order by o.created_at desc limit 1) as phone
      from auth.users u order by u.last_sign_in_at desc nulls last limit 500
    ) c);
end $$;
revoke all on function public.list_customers() from public, anon;
grant execute on function public.list_customers() to authenticated;

create function public.set_buyer_block(p_user uuid, p_block boolean) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Khusus pengelola toko.'; end if;
  if exists (select 1 from private.admins a where a.user_id = p_user) then raise exception 'Akun pengelola tidak bisa diblokir.'; end if;
  if p_block then insert into private.blocked_buyers (user_id) values (p_user) on conflict do nothing;
  else delete from private.blocked_buyers where user_id = p_user; end if;
  return true;
end $$;
revoke all on function public.set_buyer_block(uuid, boolean) from public, anon;
grant execute on function public.set_buyer_block(uuid, boolean) to authenticated;

create function private.refuse_blocked() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from private.blocked_buyers b where b.user_id = new.user_id) then
    raise exception 'Akun ini tidak bisa memesan lagi. Hubungi penjual kalau ini keliru.';
  end if;
  return new;
end $$;
revoke all on function private.refuse_blocked() from public;
create trigger orders_refuse_blocked before insert on public.orders
for each row execute function private.refuse_blocked();
