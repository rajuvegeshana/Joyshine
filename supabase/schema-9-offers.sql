-- ============================================================
-- JOYSHINE — 9. Discount codes
-- Safe to run more than once. Changes no existing code.
--
-- The offers table was made by hand and never written down here.
-- This records it, and adds the missing claim_offer(), which counts
-- a use when an order goes through. Without it, codes still work but
-- "Max uses" in the panel has no effect.
-- ============================================================

create table if not exists public.offers (
  code       text primary key,
  label      text,
  kind       text not null default 'percent' check (kind in ('percent', 'amount')),
  value      numeric(10,2) not null default 0,
  min_spend  numeric(10,2) not null default 0,
  max_uses   int,
  uses       int not null default 0,
  starts_at  timestamptz,
  ends_at    timestamptz,
  active     boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.offers enable row level security;

-- Visitors cannot change a code, so counting a use goes through this
-- one function. It can only add 1, and only to a code that is live.
create or replace function public.claim_offer(p_code text)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.offers
     set uses = uses + 1
   where code = upper(trim(p_code))
     and active
     and (starts_at is null or starts_at <= now())
     and (ends_at   is null or ends_at   >= now())
     and (max_uses  is null or uses < max_uses);
$$;

revoke all on function public.claim_offer(text) from public;
grant execute on function public.claim_offer(text) to anon, authenticated;
