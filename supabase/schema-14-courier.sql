-- ===========================================================
-- JOYSHINE — 14. Courier booking, live tracking, WhatsApp sign-in
-- Paste into the Supabase SQL Editor and Run. Safe to re-run.
-- Needs schema-10-accounts.sql first.
--
-- Nothing here switches anything on. Booking works once the `ship`
-- function has its Shiprocket secrets, and WhatsApp sign-in once the
-- `wa` function has its Meta secrets.
-- ===========================================================

-- ---------- what the customer sees --------------------------
alter table public.orders add column if not exists journey jsonb not null default '[]'::jsonb;  -- courier updates, oldest first
alter table public.orders add column if not exists eta     date;

-- schema-10 already limits what a browser may put in a new order. These
-- columns came later, so they get a rule of their own.
drop policy if exists "the courier writes the journey" on public.orders;
create policy "the courier writes the journey" on public.orders
  as restrictive for insert
  with check (public.is_owner() or (journey = '[]'::jsonb and eta is null));

-- ---------- what only the owner sees ------------------------
-- Kept off the orders table because a customer can read every column
-- of their own order, and what the courier charged is not theirs to see.
create table if not exists public.shipments (
  order_id    uuid primary key references public.orders(id) on delete cascade,
  state       text not null default 'ready' check (state in ('ready', 'booking', 'booked')),
  sr_order    bigint,
  sr_shipment bigint,
  awb         text unique,
  courier     text,
  cost        numeric,
  box         jsonb,
  label_url   text,
  pickup      text,
  note        text,                       -- the last thing that went wrong, for the owner
  checked_at  timestamptz,
  updated_at  timestamptz not null default now()
);
alter table public.shipments enable row level security;
revoke all on public.shipments from anon, authenticated;
grant select on public.shipments to authenticated;
grant select, insert, update on public.shipments to service_role;
drop policy if exists "owner reads shipments" on public.shipments;
create policy "owner reads shipments" on public.shipments
  for select to authenticated using (public.is_owner());

-- the functions check for themselves that the person pressing is the owner
grant select on public.owners to service_role;
grant select, update on public.orders to service_role;

-- Shiprocket's sign-in lasts ten days. It is kept so that the function
-- does not sign in on every press. Nobody but the function can read it.
create table if not exists public.server_tokens (
  name    text primary key,
  token   text not null,
  until   timestamptz not null
);
alter table public.server_tokens enable row level security;
revoke all on public.server_tokens from anon, authenticated;
grant select, insert, update, delete on public.server_tokens to service_role;

-- Two presses, or two open panels, must not book twice. Only one caller
-- can move a row to 'booking'. A row left there by a crash frees itself.
create or replace function public.claim_shipment(p_order uuid, p_box jsonb)
returns public.shipments language plpgsql security definer set search_path = '' as $$
declare s public.shipments;
begin
  insert into public.shipments (order_id) values (p_order) on conflict do nothing;
  update public.shipments set state = 'booking', box = p_box, note = null, updated_at = now()
   where order_id = p_order
     and (state = 'ready' or (state = 'booking' and updated_at < now() - interval '3 minutes'))
  returning * into s;
  return s;                                -- all empty when somebody else has it
end $$;

-- One courier update. Shiprocket may send the same one twice, and may
-- send them out of order, so each is stored once and sorted by its own
-- time. An order only ever moves forward, and a cancelled one stays put.
create or replace function public.courier_update(
  p_awb text, p_ref text, p_event jsonb, p_eta date, p_shipped boolean, p_delivered boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
declare o public.orders; j jsonb;
begin
  select * into o from public.orders
   where tracking_no = p_awb or (ref = p_ref and tracking_no is null)
   order by (tracking_no = p_awb) desc nulls last limit 1 for update;
  if not found then return false; end if;

  j := o.journey;
  if p_event is not null and not exists (
       select 1 from jsonb_array_elements(j) e
        where e->>'code' = p_event->>'code' and e->>'at' = p_event->>'at') then
    select coalesce(jsonb_agg(e order by e->>'at'), '[]'::jsonb) into j
      from (select e from jsonb_array_elements(j || jsonb_build_array(p_event)) e
             order by e->>'at' desc limit 40) x;
  end if;

  update public.orders set
    journey = j,
    eta = coalesce(p_eta, eta),
    tracking_no = coalesce(tracking_no, p_awb),
    status = case when status in ('cancelled', 'delivered') then status
                  when p_delivered then 'delivered'
                  when p_shipped then 'shipped'
                  else status end
   where id = o.id;
  return true;
end $$;

-- True once per half hour for a parcel still on its way, so customers
-- refreshing the page cannot turn into a flood of calls to the courier.
create or replace function public.due_for_check(p_ref text)
returns text language sql security definer set search_path = '' as $$
  update public.shipments s set checked_at = now()
    from public.orders o
   where o.id = s.order_id and o.ref = p_ref and s.state = 'booked'
     and o.status not in ('delivered', 'cancelled')
     and (s.checked_at is null or s.checked_at < now() - interval '30 minutes')
  returning s.awb;
$$;

revoke all on function public.claim_shipment(uuid, jsonb) from public, anon, authenticated;
revoke all on function public.courier_update(text, text, jsonb, date, boolean, boolean) from public, anon, authenticated;
revoke all on function public.due_for_check(text) from public, anon, authenticated;
grant execute on function public.claim_shipment(uuid, jsonb) to service_role;
grant execute on function public.courier_update(text, text, jsonb, date, boolean, boolean) to service_role;
grant execute on function public.due_for_check(text) to service_role;

-- ---------- tracking without an account ---------------------
-- Needs the order number AND the phone number it was ordered with. A
-- wrong pair and an unknown order get the same empty answer. It gives
-- back no name, address or phone, because a parcel label shows both the
-- order number and the phone to anyone who handles it.
create or replace function public.track_order(p_ref text, p_phone text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
      'ref', o.ref, 'created_at', o.created_at, 'status', o.status, 'channel', o.channel,
      'paid_at', o.paid_at, 'courier', o.courier, 'tracking_no', o.tracking_no,
      'tracking_url', o.tracking_url, 'history', o.history, 'journey', o.journey, 'eta', o.eta,
      'pickup', o.customer->>'mode' = 'Pickup',
      'items', (select coalesce(jsonb_agg(jsonb_build_object('name', i->>'name', 'qty', i->'qty',
                         'variant', i->>'variant', 'total', i->'total')), '[]'::jsonb)
                  from jsonb_array_elements(o.items) i),
      'totals', jsonb_build_object('ship', o.totals->'ship', 'grand', o.totals->'grand'))
    from public.orders o
   where o.ref = upper(trim(p_ref))
     and length(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g')) >= 10
     and right(regexp_replace(o.customer->>'phone', '\D', '', 'g'), 10)
       = right(regexp_replace(p_phone, '\D', '', 'g'), 10)
   limit 1;
$$;
revoke all on function public.track_order(text, text) from public;
grant execute on function public.track_order(text, text) to anon, authenticated;

-- ---------- signing in with WhatsApp ------------------------
-- Which account belongs to which WhatsApp user. `uid` is the id Meta
-- gives a person for this shop: a phone number may be hidden from us.
create table if not exists public.wa_users (
  uid        text primary key,
  user_id    uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
-- One attempt. The browser that began it holds a secret, the message it
-- sends carries `word`, and the reply carries a code to type back. All
-- three have to meet, so a forwarded message signs nobody else in.
create table if not exists public.wa_logins (
  id         uuid primary key default gen_random_uuid(),
  word       text unique not null,
  secret     text not null,               -- hashed
  pin        text,                        -- hashed
  uid        text,
  phone      text,
  name       text,
  ip         text,                        -- hashed, only to slow down abuse
  tries      int not null default 0,
  used       boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists wa_logins_ip_idx on public.wa_logins (ip, created_at);
alter table public.wa_users enable row level security;
alter table public.wa_logins enable row level security;
revoke all on public.wa_users, public.wa_logins from anon, authenticated;
grant select, insert, delete on public.wa_users to service_role;
grant select, insert, update, delete on public.wa_logins to service_role;

create or replace function public.wa_begin(p_word text, p_secret text, p_ip text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare i uuid;
begin
  delete from public.wa_logins where created_at < now() - interval '1 day';
  if (select count(*) from public.wa_logins where ip = p_ip and created_at > now() - interval '10 minutes') >= 10
     or (select count(*) from public.wa_logins where created_at > now() - interval '1 minute') >= 60 then
    return null;
  end if;
  insert into public.wa_logins (word, secret, ip) values (p_word, p_secret, p_ip) returning id into i;
  return i;
end $$;

-- A message has arrived. True means a code should be sent, which
-- happens once per attempt and at most five times an hour per person.
create or replace function public.wa_heard(p_word text, p_uid text, p_phone text, p_name text, p_pin text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.wa_logins where uid = p_uid and created_at > now() - interval '1 hour') >= 5 then
    return false;
  end if;
  update public.wa_logins set uid = p_uid, phone = p_phone, name = left(p_name, 80), pin = p_pin
   where word = p_word and uid is null and not used and created_at > now() - interval '10 minutes';
  return found;
end $$;

-- The code typed back. Every try is counted before it is judged, so
-- guessing at speed does not get more than five.
create or replace function public.wa_check(p_id uuid, p_secret text, p_pin text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare w public.wa_logins;
begin
  update public.wa_logins set tries = tries + 1
   where id = p_id and secret = p_secret and not used and created_at > now() - interval '15 minutes'
  returning * into w;
  if not found then return jsonb_build_object('error', 'gone'); end if;
  if w.tries > 5 then return jsonb_build_object('error', 'tries'); end if;
  if w.uid is null then
    update public.wa_logins set tries = tries - 1 where id = p_id;
    return jsonb_build_object('error', 'waiting');
  end if;
  if w.pin <> p_pin then return jsonb_build_object('error', 'wrong'); end if;
  update public.wa_logins set used = true where id = p_id;
  return jsonb_build_object('uid', w.uid, 'phone', w.phone, 'name', w.name);
end $$;

revoke all on function public.wa_begin(text, text, text) from public, anon, authenticated;
revoke all on function public.wa_heard(text, text, text, text, text) from public, anon, authenticated;
revoke all on function public.wa_check(uuid, text, text) from public, anon, authenticated;
grant execute on function public.wa_begin(text, text, text) to service_role;
grant execute on function public.wa_heard(text, text, text, text, text) to service_role;
grant execute on function public.wa_check(uuid, text, text) to service_role;
