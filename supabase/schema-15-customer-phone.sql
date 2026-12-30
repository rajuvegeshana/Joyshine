-- ===========================================================
-- JOYSHINE — 15. A customer's own mobile number
-- Paste into the Supabase SQL Editor and Run. Safe to re-run.
-- Needs schema-13-customers.sql first. Run it before publishing the
-- pages that ask for the number: they read this column.
--
-- Optional, and never checked by a code, so it must not be used to
-- decide who somebody is. It only fills in the order form.
-- Who may reach it is decided by the rule in schema-13.
-- ===========================================================

alter table public.customers add column if not exists phone text not null default '';
alter table public.customers drop constraint if exists customers_phone_size;
alter table public.customers add  constraint customers_phone_size check (phone ~ '^[0-9+() -]{0,16}$');
