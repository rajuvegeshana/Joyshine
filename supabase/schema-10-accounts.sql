-- ===========================================================
-- JOYSHINE — 10. Customer accounts, tracking and safe payments
-- Paste into the Supabase SQL Editor and Run. Safe to re-run.
--
-- RUN THIS BEFORE TURNING ON SIGN-UPS. Every earlier file treats
-- "signed in" as "the owner", which was true while the owner was
-- the only person who could sign in. Once customers can, that same
-- rule would let any of them read every address and change prices.
--
-- The rules below are RESTRICTIVE: Postgres applies them on top of
-- the older ones, never instead of them. So running an earlier file
-- again cannot quietly open the shop back up.
-- ===========================================================

-- ---------- who the owner is --------------------------------
-- Filled once, when the table is first made, from the accounts that
-- exist at that moment. It must never be refilled on a later run:
-- by then the list of accounts includes customers.
do $$
begin
  if to_regclass('public.owners') is null then
    create table public.owners (
      user_id uuid primary key references auth.users(id) on delete cascade
    );
    insert into public.owners select id from auth.users;
    if not found then
      raise exception 'No account exists yet. Create your own sign-in first, then run this again.';
    end if;
  end if;
end $$;

alter table public.owners enable row level security;   -- and no policy: nobody reads it
revoke all on public.owners from anon, authenticated;

create or replace function public.is_owner()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.owners where user_id = (select auth.uid()));
$$;
revoke all on function public.is_owner() from public;
grant execute on function public.is_owner() to anon, authenticated, service_role;

-- ---------- what an order now carries -----------------------
alter table public.orders add column if not exists user_id      uuid references auth.users(id) on delete set null;
alter table public.orders add column if not exists paid_at      timestamptz;   -- set only after Razorpay confirms
alter table public.orders add column if not exists courier      text;
alter table public.orders add column if not exists tracking_no  text;
alter table public.orders add column if not exists tracking_url text;
alter table public.orders add column if not exists history      jsonb not null default '[]'::jsonb;
create index if not exists orders_user_idx on public.orders (user_id, created_at desc);

-- The dates a customer sees come from here, not from the browser.
create or replace function public.order_history()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.history = jsonb_build_array(jsonb_build_object('status', new.status, 'at', now()));
  elsif new.status is distinct from old.status then
    new.history = old.history || jsonb_build_object('status', new.status, 'at', now());
  end if;
  return new;
end $$;
drop trigger if exists orders_history on public.orders;
create trigger orders_history before insert or update on public.orders
  for each row execute function public.order_history();

-- ---------- only the owner changes the shop -----------------
do $$
declare t text;
begin
  foreach t in array array['settings','categories','products','posts','offers','filaments',
                           'bills','expenses','requests','reviews','visits','orders'] loop
    continue when to_regclass('public.' || t) is null;
    execute format('drop policy if exists "owner only: update" on public.%I', t);
    execute format('create policy "owner only: update" on public.%I as restrictive for update to authenticated using (public.is_owner()) with check (public.is_owner())', t);
    execute format('drop policy if exists "owner only: delete" on public.%I', t);
    execute format('create policy "owner only: delete" on public.%I as restrictive for delete to authenticated using (public.is_owner())', t);
  end loop;

  foreach t in array array['settings','categories','products','posts','offers','filaments','bills','expenses'] loop
    continue when to_regclass('public.' || t) is null;
    execute format('drop policy if exists "owner only: insert" on public.%I', t);
    execute format('create policy "owner only: insert" on public.%I as restrictive for insert to authenticated with check (public.is_owner())', t);
  end loop;

  foreach t in array array['filaments','bills','expenses','requests','visits'] loop
    continue when to_regclass('public.' || t) is null;
    execute format('drop policy if exists "owner only: read" on public.%I', t);
    execute format('create policy "owner only: read" on public.%I as restrictive for select to authenticated using (public.is_owner())', t);
  end loop;
end $$;

drop policy if exists "drafts are the owner's" on public.posts;
create policy "drafts are the owner's" on public.posts
  as restrictive for select to authenticated using (published or public.is_owner());

drop policy if exists "unpublished reviews are the owner's" on public.reviews;
create policy "unpublished reviews are the owner's" on public.reviews
  as restrictive for select to authenticated using (published or public.is_owner());
drop policy if exists "nobody publishes their own review" on public.reviews;
create policy "nobody publishes their own review" on public.reviews
  as restrictive for insert
  with check (public.is_owner() or not (published or pinned or verified));

-- ---------- a customer sees their own orders ----------------
drop policy if exists "your own orders" on public.orders;
create policy "your own orders" on public.orders
  as restrictive for select to authenticated
  using (public.is_owner() or user_id = (select auth.uid()));

-- A browser may record an unpaid order and nothing grander: it
-- cannot call itself paid, or put itself on someone else's account.
drop policy if exists "an order starts at the beginning" on public.orders;
create policy "an order starts at the beginning" on public.orders
  as restrictive for insert
  with check (public.is_owner() or (
    channel in ('whatsapp', 'website') and status = 'new'
    and payment_id is null and paid_at is null
    and courier is null and tracking_no is null and tracking_url is null
    and (user_id is null or user_id = (select auth.uid()))));

-- ---------- files --------------------------------------------
drop policy if exists "owner only: upload" on storage.objects;
create policy "owner only: upload" on storage.objects
  as restrictive for insert to authenticated
  with check (bucket_id = 'customer-uploads' or public.is_owner());
drop policy if exists "owner only: replace" on storage.objects;
create policy "owner only: replace" on storage.objects
  as restrictive for update to authenticated using (public.is_owner());
drop policy if exists "owner only: remove" on storage.objects;
create policy "owner only: remove" on storage.objects
  as restrictive for delete to authenticated using (public.is_owner());
drop policy if exists "receipts stay with the owner" on storage.objects;
create policy "receipts stay with the owner" on storage.objects
  as restrictive for select to authenticated
  using (bucket_id <> 'receipts' or public.is_owner());

-- This view ran with its maker's rights, which skips every rule above.
do $$
begin
  if to_regclass('public.filament_left') is not null then
    alter view public.filament_left set (security_invoker = true);
  end if;
end $$;

-- ---------- Razorpay checkouts ------------------------------
-- A checkout is opened before anyone has paid, and many are never
-- finished. They wait here, out of the owner's way, and become an
-- order only once the payment is confirmed. No browser can read or
-- write this table: only the `pay` function can.
create table if not exists public.checkouts (
  rzp_order  text primary key,
  ref        text unique not null,
  user_id    uuid,
  amount     int  not null,                    -- in paise, as sent to Razorpay
  items      jsonb not null,
  totals     jsonb not null,
  customer   jsonb not null,
  settled_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.checkouts enable row level security;
revoke all on public.checkouts from anon, authenticated;
grant select, insert on public.checkouts to service_role;

-- Razorpay can report one payment twice (the customer's browser and
-- the webhook). The row lock makes the second report do nothing.
create or replace function public.settle_checkout(p_order text, p_payment text)
returns text language plpgsql security definer set search_path = '' as $$
declare c public.checkouts;
begin
  select * into c from public.checkouts where rzp_order = p_order for update;
  if not found then return null; end if;
  if c.settled_at is null then
    insert into public.orders (ref, channel, payment_id, paid_at, user_id, items, totals, customer)
    values (c.ref, 'razorpay', p_payment, now(),
            (select id from auth.users where id = c.user_id),   -- the account may have gone since
            c.items, c.totals, c.customer);
    update public.checkouts set settled_at = now() where rzp_order = p_order;
    if coalesce(c.totals->>'code', '') <> '' and to_regprocedure('public.claim_offer(text)') is not null then
      perform public.claim_offer(c.totals->>'code');
    end if;
  end if;
  return c.ref;
end $$;
revoke all on function public.settle_checkout(text, text) from public, anon, authenticated;
grant execute on function public.settle_checkout(text, text) to service_role;

-- Read this list: it should hold your sign-in and nobody else's.
select u.email as owner from public.owners o join auth.users u on u.id = o.user_id;
