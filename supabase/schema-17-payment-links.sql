-- ===========================================================
-- 17. PAYMENT LINKS
-- For work agreed on WhatsApp. The owner approves a design with the
-- customer there, makes a link in the panel (Requests), and sends it.
-- The customer signs in, adds an address and pays on the website.
--
-- Run it once in Supabase, SQL Editor. Running it again is harmless.
-- Then deploy the `pay` function.
-- ===========================================================

create table if not exists public.pay_links (
  code         text primary key check (code ~ '^[A-Za-z0-9]{20,40}$'),   -- long enough that nobody guesses one
  request_id   uuid references public.requests (id) on delete set null,
  product_id   text not null default '',
  title        text not null check (length(title) between 2 and 120),
  note         text not null default '' check (length(note) <= 500),
  picture      text not null default '' check (picture = '' or picture ~ '^https://'),
  price        int  not null check (price between 1 and 500000),         -- in rupees, before shipping
  delivered    boolean not null default false,                           -- true: the price already covers delivery
  grams        int  not null default 500 check (grams between 1 and 50000),
  customer     jsonb not null default '{}'::jsonb,                       -- name and phone, for the owner only
  expires_at   timestamptz not null default now() + interval '14 days',
  cancelled_at timestamptz,
  paid_ref     text,                                                     -- the order it became
  created_at   timestamptz not null default now()
);
create index if not exists pay_links_created_idx on public.pay_links (created_at desc);

-- No browser but the owner's can list or read these. A customer's page
-- asks the `pay` function for one link, by its whole code.
alter table public.pay_links enable row level security;
revoke all on public.pay_links from anon, authenticated;
grant select, insert, update on public.pay_links to authenticated;
grant select on public.pay_links to service_role;
drop policy if exists "owner only" on public.pay_links;
create policy "owner only" on public.pay_links
  for all to authenticated using (public.is_owner()) with check (public.is_owner());

-- ---------- a payment that came from a link -----------------
alter table public.checkouts add column if not exists link text;
create index if not exists checkouts_link_idx on public.checkouts (link) where link is not null;

-- The same function as in schema-10, with one step added: the link is
-- marked paid in the same moment as the order is made, so it cannot be
-- paid a second time.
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
    if c.link is not null then
      update public.pay_links set paid_ref = c.ref where code = c.link and paid_ref is null;
    end if;
    if coalesce(c.totals->>'code', '') <> '' and to_regprocedure('public.claim_offer(text)') is not null then
      perform public.claim_offer(c.totals->>'code');
    end if;
  end if;
  return c.ref;
end $$;
revoke all on function public.settle_checkout(text, text) from public, anon, authenticated;
grant execute on function public.settle_checkout(text, text) to service_role;

notify pgrst, 'reload schema';

-- This should say 0: nothing is open to a visitor.
select count(*) as open_to_visitors from information_schema.role_table_grants
 where table_schema = 'public' and table_name = 'pay_links' and grantee = 'anon';
