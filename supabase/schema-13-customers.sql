-- ===========================================================
-- JOYSHINE — 13. A customer's name and saved addresses
-- Paste into the Supabase SQL Editor and Run. Safe to re-run.
-- Needs schema-10-accounts.sql first.
--
-- One row per customer, and only that customer can reach it. Not
-- even the owner's sign-in reads it from the browser: an order
-- already carries the address it goes to, so the shop never needs
-- to look at the addresses somebody has merely saved.
-- ===========================================================

create table if not exists public.customers (
  -- deleting the account takes the addresses with it
  user_id    uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  name       text  not null default '',
  addresses  jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

-- The page allows two addresses, but a page can be edited by whoever
-- is looking at it. These limits are the ones that hold, and they stop
-- one account from filling the free plan's space.
alter table public.customers drop constraint if exists customers_name_size;
alter table public.customers add  constraint customers_name_size check (char_length(name) <= 80);
alter table public.customers drop constraint if exists customers_two_addresses;
alter table public.customers add  constraint customers_two_addresses check (
  case when jsonb_typeof(addresses) = 'array'
       then jsonb_array_length(addresses) <= 2 and char_length(addresses::text) <= 4000
       else false end);

create or replace function public.customers_touch()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end $$;
drop trigger if exists customers_touch on public.customers;
create trigger customers_touch before insert or update on public.customers
  for each row execute function public.customers_touch();

-- ---------- who may reach a row -----------------------------
alter table public.customers enable row level security;
revoke all on public.customers from anon, authenticated;
grant select, insert, update, delete on public.customers to authenticated;

drop policy if exists "your own details" on public.customers;
create policy "your own details" on public.customers
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
