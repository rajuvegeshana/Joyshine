-- ===========================================================
-- Orders placed on the website itself.
--
-- schema-10 let a browser record one kind of order, 'whatsapp'.
-- This adds 'website' and keeps every other limit as it was: a
-- browser still cannot call an order paid, give it a status or
-- tracking, or put it on someone else's account.
--
-- Run after schema-10. Safe to run again.
-- ===========================================================
begin;
drop policy if exists "an order starts at the beginning" on public.orders;
create policy "an order starts at the beginning" on public.orders
  as restrictive for insert
  with check (public.is_owner() or (
    channel in ('whatsapp', 'website') and status = 'new'
    and payment_id is null and paid_at is null
    and courier is null and tracking_no is null and tracking_url is null
    and (user_id is null or user_id = (select auth.uid()))));
commit;
