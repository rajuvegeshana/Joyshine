-- ===========================================================
-- An email to the owner for every new order.
--
-- A website order has no WhatsApp message behind it, so without
-- this the owner only finds out by opening the panel. The database
-- sends it, not the shop's page, because a customer can close the
-- page the moment they have ordered.
--
-- The Resend key is NOT in this file and must never be. It lives in
-- Supabase → Integrations → Vault, under the name resend_orders.
-- Until it is there, orders are saved as usual and no email goes.
--
-- Run after schema-11. Safe to run again.
-- ===========================================================
create extension if not exists pg_net;

begin;
create or replace function public.tell_owner_of_order()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  key   text;
  c     jsonb := coalesce(new.customer, '{}'::jsonb);
  t     jsonb := coalesce(new.totals, '{}'::jsonb);
  lines text;
  body  text;
begin
  -- Anybody can place an order, and these share Resend's daily limit
  -- with customers' sign-in codes. A flood must not use it all up.
  if (select count(*) from public.orders where created_at > now() - interval '1 hour') > 15
     or (select count(*) from public.orders where created_at > now() - interval '1 day') > 50 then
    return null;
  end if;

  select decrypted_secret into key from vault.decrypted_secrets where name = 'resend_orders' limit 1;
  if coalesce(key, '') = '' then return null; end if;

  select string_agg(format('%s x %s%s%s - Rs %s', left(i->>'name', 120), left(i->>'qty', 6),
           case when coalesce(i->>'variant', '') <> '' then ' (' || left(i->>'variant', 120) || ')' else '' end,
           case when coalesce(i->>'note', '') <> '' then ' [' || left(i->>'note', 200) || ']' else '' end,
           left(i->>'total', 12)), E'\n')
    into lines
    from (select value as i from jsonb_array_elements(
            case when jsonb_typeof(new.items) = 'array' then new.items else '[]'::jsonb end) limit 40) x;

  -- plain text, so nothing a customer types can become a link or a picture
  body := concat_ws(E'\n',
    case when new.paid_at is not null then 'PAID through Razorpay.'
         else 'NOT PAID YET. Check the prices, then contact the customer to confirm.' end,
    '',
    coalesce(lines, 'No items listed'),
    'Total: Rs ' || left(coalesce(t->>'grand', '?'), 12),
    '',
    'Name: '   || left(coalesce(c->>'name', '-'), 120),
    'Mobile: ' || left(coalesce(c->>'phone', '-'), 30),
    'Email: '  || nullif(left(c->>'email', 254), ''),
    case when c->>'mode' = 'Pickup' then 'Customer will collect'
         else 'Deliver to: ' || left(concat_ws(', ', nullif(c->>'address', ''), nullif(c->>'landmark', ''),
              nullif(c->>'city', ''), nullif(c->>'pin', ''), nullif(c->>'state', '')), 600) end,
    'Notes: '  || nullif(left(c->>'notes', 600), ''),
    '',
    'Ordered on: ' || new.channel,
    'Open the panel: https://joyshine.in/admin.html');

  perform net.http_post(
    url     := 'https://api.resend.com/emails',
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || key),
    body    := jsonb_build_object(
      'from', 'Joyshine orders <noreply@joyshine.in>',
      'to', jsonb_build_array('joyshine.3d@gmail.com'),
      'subject', 'New order ' || left(regexp_replace(coalesce(new.ref, ''), '[^A-Za-z0-9-]', '', 'g'), 20),
      'text', body));
  return null;
exception when others then
  -- losing an email is bad; losing the order because of an email is worse
  raise warning 'order alert not sent: %', sqlerrm;
  return null;
end $$;
revoke all on function public.tell_owner_of_order() from public, anon, authenticated;

drop trigger if exists tell_owner_of_order on public.orders;
create trigger tell_owner_of_order after insert on public.orders
  for each row execute function public.tell_owner_of_order();
commit;
