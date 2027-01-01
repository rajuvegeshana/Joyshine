-- ===========================================================
-- The books and the backup, kept without the owner.
--
--   a paid order     writes its own bill; cancelling it cancels the bill
--   a booked parcel  puts what the courier charged into Money out
--   a parcel that    is still waiting after two days: the owner is emailed
--   every Sunday     a copy of the shop's records is kept, the last eight
--
-- Run after schema-7, 10, 14, 17 and 18. Safe to run again. To stop it all:
--   select cron.unschedule('joyshine-waiting');
--   select cron.unschedule('joyshine-backup');
--   drop trigger order_bill on public.orders;
--   drop trigger parcel_cost on public.shipments;
-- ===========================================================
begin;

-- ---------- a paid order is a bill --------------------------
-- No link back to the order with a rule on it: a record of money must
-- outlive the order it came from.
create unique index if not exists bills_one_per_order on public.bills (order_id) where order_id is not null;

create or replace function public.bill_for(o public.orders)
returns void language sql security definer set search_path = '' as $$
  insert into public.bills (ref, billed_on, customer, phone, items, subtotal, discount, shipping, total, paid_via, status, order_id, notes)
  select o.ref, (o.paid_at at time zone 'Asia/Kolkata')::date, o.customer->>'name', o.customer->>'phone',
         l.items, l.gross,
         -- whatever came off, by code or by quantity, so that the bill adds up to what was paid
         greatest(l.gross + t.ship - t.grand, 0), t.ship, t.grand,
         case when o.channel = 'razorpay' then 'Razorpay' else '' end, 'paid', o.id,
         case when o.payment_id is not null then 'Payment ' || o.payment_id end
    from (select coalesce((o.totals->>'ship')::numeric, 0) as ship, coalesce((o.totals->>'grand')::numeric, 0) as grand) t,
         (select coalesce(jsonb_agg(jsonb_build_object('id', i->>'id', 'qty', (i->>'qty')::numeric, 'price', coalesce((i->>'unit')::numeric, 0),
                   'name', concat_ws(', ', i->>'name', nullif(i->>'variant', ''))) order by n), '[]'::jsonb) as items,
                 coalesce(sum((i->>'qty')::numeric * coalesce((i->>'unit')::numeric, 0)), 0) as gross
            from jsonb_array_elements(o.items) with ordinality x(i, n)) l
  on conflict do nothing;
$$;
revoke all on function public.bill_for(public.orders) from public, anon, authenticated, service_role;

create or replace function public.order_bill()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  -- only at the moment it is paid, so a bill the owner deletes stays deleted
  if new.paid_at is not null and new.status <> 'cancelled' and (tg_op = 'INSERT' or old.paid_at is null) then
    perform public.bill_for(new);
  elsif tg_op = 'UPDATE' and new.status is distinct from old.status then
    if new.status = 'cancelled' then
      update public.bills set status = 'cancelled' where order_id = new.id;
    elsif old.status = 'cancelled' and new.paid_at is not null then
      update public.bills set status = 'paid' where order_id = new.id;
    end if;
  end if;
  return null;
exception when others then
  -- a missing bill can be written by hand; a lost payment cannot
  raise warning 'bill not written: %', sqlerrm;
  return null;
end $$;
revoke all on function public.order_bill() from public, anon, authenticated;
drop trigger if exists order_bill on public.orders;
create trigger order_bill after insert or update of paid_at, status on public.orders
  for each row execute function public.order_bill();

-- Orders paid before this file existed. Only the first run does this, so
-- running it again cannot bring back a bill that was deleted.
do $$
begin
  if not exists (select 1 from information_schema.columns
                  where table_schema = 'public' and table_name = 'expenses' and column_name = 'order_id') then
    perform public.bill_for(o) from public.orders o where o.paid_at is not null and o.status <> 'cancelled';
  end if;
end $$;

-- ---------- what the courier charged ------------------------
alter table public.expenses add column if not exists order_id uuid;   -- set only by the trigger below
create unique index if not exists expenses_one_per_parcel on public.expenses (order_id) where order_id is not null;

create or replace function public.parcel_cost()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.state = 'booked' and new.cost > 0 and coalesce(new.courier, '') not ilike '%practice%'
     and (tg_op = 'INSERT' or old.state <> 'booked' or new.cost is distinct from old.cost) then
    insert into public.expenses (spent_on, category, vendor, amount, note, order_id)
    select (now() at time zone 'Asia/Kolkata')::date, 'postage', new.courier, new.cost,
           concat_ws(' · ', o.ref, new.awb), new.order_id
      from public.orders o where o.id = new.order_id
    on conflict (order_id) where order_id is not null
      do update set spent_on = excluded.spent_on, vendor = excluded.vendor, amount = excluded.amount, note = excluded.note;
  elsif tg_op = 'UPDATE' and old.state = 'booked' and new.state <> 'booked' then
    -- a booking is only undone before the rider has the parcel
    delete from public.expenses where order_id = new.order_id;
  end if;
  return null;
exception when others then
  raise warning 'courier cost not recorded: %', sqlerrm;
  return null;
end $$;
revoke all on function public.parcel_cost() from public, anon, authenticated;
drop trigger if exists parcel_cost on public.shipments;
create trigger parcel_cost after insert or update of state, cost on public.shipments
  for each row execute function public.parcel_cost();

-- ---------- booked, and nobody came -------------------------
-- The note puts it in the panel's notifications as well, which still
-- works if the email does not.
create or replace function public.still_waiting()
returns int language plpgsql security definer set search_path = '' as $$
declare r record; days int; n int := 0;
begin
  update public.shipments s set note = null from public.orders o
   where o.id = s.order_id and s.note like 'Not collected%' and o.status not in ('new', 'printing', 'packed');

  for r in
    select s.order_id, s.awb, s.updated_at, o.ref, o.customer
      from public.shipments s join public.orders o on o.id = s.order_id
     where s.state = 'booked' and o.status in ('new', 'printing', 'packed')
       and coalesce(s.courier, '') not ilike '%practice%'
       and s.updated_at between now() - interval '60 days' and now() - interval '2 days'
  loop
    days := floor(extract(epoch from now() - r.updated_at) / 86400);
    update public.shipments set note = 'Not collected yet. Shadowfax has had this booking for ' || days || ' days. Ask them to send a rider.'
     where order_id = r.order_id;
    -- again every second day for as long as it waits
    if public.mail_once(r.ref || ' waiting ' || r.awb || ' ' || days / 2, 'joyshine.3d@gmail.com', 'Not collected yet: ' || r.ref,
         concat_ws(E'\n', 'Shadowfax has had this booking for ' || days || ' days, and has not told us that a rider collected it.', '',
           'Order: ' || r.ref, 'Tracking number: ' || r.awb, 'Customer: ' || left(r.customer->>'name', 120), '',
           'If you still have the parcel, ask Shadowfax to send a rider.',
           'If it has gone, change the order to shipped in the panel, and check the tracking number with Shadowfax.', '',
           'Open the panel: https://joyshine.in/admin.html')) then n := n + 1; end if;
  end loop;
  return n;
end $$;
revoke all on function public.still_waiting() from public, anon, authenticated, service_role;

-- ---------- a copy of the records ---------------------------
-- This is for a mistake: something deleted or overwritten. It sits in the
-- same database, so it does not help if the whole project is lost. That is
-- what the download in the panel is for.
-- Left out on purpose: sign-ins, tokens, unfinished checkouts, visits, and
-- the addresses customers save, which must go when they delete an account.
create table if not exists public.backups (
  id            bigint generated always as identity primary key,
  made_at       timestamptz not null default now(),
  kind          text not null default 'weekly' check (kind in ('weekly', 'by hand')),
  counts        jsonb not null,
  data          jsonb not null,
  downloaded_at timestamptz
);
alter table public.backups enable row level security;
revoke all on public.backups from public, anon, authenticated, service_role;
grant select on public.backups to authenticated;
grant update (downloaded_at) on public.backups to authenticated;
drop policy if exists "owner reads backups" on public.backups;
create policy "owner reads backups" on public.backups for select to authenticated using (public.is_owner());
drop policy if exists "owner marks a download" on public.backups;
create policy "owner marks a download" on public.backups for update to authenticated using (public.is_owner()) with check (public.is_owner());

-- in this order, because the later ones point at the earlier ones
create or replace function public.backup_tables()
returns text[] language sql immutable set search_path = '' as $$
  select array['settings','categories','products','posts','offers','filaments','bills','expenses','requests','reviews','orders','shipments','pay_links'];
$$;
revoke all on function public.backup_tables() from public, anon, authenticated;

create or replace function public.make_backup(p_kind text default 'weekly')
returns bigint language plpgsql security definer set search_path = '' as $$
declare t text; part jsonb; whole jsonb := '{}'; counted jsonb := '{}'; made bigint;
begin
  foreach t in array public.backup_tables() loop
    continue when to_regclass('public.' || t) is null;
    execute format('select coalesce(jsonb_agg(to_jsonb(x)), ''[]''::jsonb) from public.%I x', t) into part;
    whole := whole || jsonb_build_object(t, part);
    counted := counted || jsonb_build_object(t, jsonb_array_length(part));
  end loop;
  insert into public.backups (kind, counts, data) values (p_kind, counted, whole) returning id into made;
  -- counted apart, so pressing the button cannot push out the weekly ones
  delete from public.backups where kind = p_kind and id not in
    (select id from public.backups where kind = p_kind order by made_at desc, id desc limit case when p_kind = 'weekly' then 8 else 3 end);
  return made;
end $$;
revoke all on function public.make_backup(text) from public, anon, authenticated, service_role;

create or replace function public.back_up_now()
returns bigint language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_owner() then raise exception 'Only the owner can do this.' using errcode = '42501'; end if;
  return public.make_backup('by hand');
end $$;
revoke all on function public.back_up_now() from public, anon, service_role;
grant execute on function public.back_up_now() to authenticated;

-- Puts back rows that are missing and leaves the ones that exist alone.
-- Only for the SQL editor:   select public.put_back(12, 'products');
-- Triggers are held off, or every order put back would email the owner.
create or replace function public.put_back(p_backup bigint, p_table text)
returns int language plpgsql security definer set search_path = '' as $$
declare part jsonb; n int;
begin
  if not p_table = any (public.backup_tables()) then raise exception 'There is no backup of %', p_table; end if;
  select data->p_table into part from public.backups where id = p_backup;
  if part is null then raise exception 'Backup % does not have %', p_backup, p_table; end if;
  if p_table = 'orders' then   -- the customer's account may have gone since
    select coalesce(jsonb_agg(case when exists (select 1 from auth.users u where u.id::text = o->>'user_id') then o
                              else o || '{"user_id":null}' end), '[]'::jsonb) into part from jsonb_array_elements(part) o;
  end if;
  execute format('alter table public.%I disable trigger user', p_table);
  execute format('insert into public.%1$I select * from jsonb_populate_recordset(null::public.%1$I, $1) on conflict do nothing', p_table) using part;
  get diagnostics n = row_count;
  execute format('alter table public.%I enable trigger user', p_table);
  return n;
end $$;
revoke all on function public.put_back(bigint, text) from public, anon, authenticated, service_role;
commit;

-- by day in India, and half an hour after the hourly look, so its news is in
select cron.schedule('joyshine-waiting', '37 4-14 * * *', 'select public.still_waiting()');
-- Sunday, 2:47 in the morning in India
select cron.schedule('joyshine-backup', '17 21 * * 6', 'select public.make_backup()');
-- and one now, so there is never a week without
select public.make_backup() as first_backup;
notify pgrst, 'reload schema';
