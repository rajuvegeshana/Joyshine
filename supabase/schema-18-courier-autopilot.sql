-- ===========================================================
-- The courier, looked after without the owner.
--
--   every hour    parcels on their way are looked up again, because
--                 Shadowfax says its own updates can go missing
--   the customer  is emailed once when it ships, once when it arrives
--   the owner     is emailed when a delivery goes wrong, a parcel turns
--                 back, or the wallet is empty
--
-- Uses the Resend key already in the Vault as resend_orders. Without it
-- nothing is emailed and everything else still works.
--
-- Run after schema-12 and schema-14, and after deploying `shadowfax`.
-- Safe to run again. To stop it all:
--   select cron.unschedule('joyshine-parcels');
--   drop trigger courier_mail on public.orders;
--   drop trigger courier_trouble_mail on public.shipments;
-- ===========================================================
create extension if not exists pg_net;
create extension if not exists pg_cron;

begin;
-- ---------- one email, once ---------------------------------
-- The same news reaches us twice, pushed and looked up. The key is what
-- makes it one email. Nobody but the database can read or write this.
create table if not exists public.mail_log (
  key text primary key,
  at  timestamptz not null default now()
);
alter table public.mail_log enable row level security;
revoke all on public.mail_log from public, anon, authenticated;

create or replace function public.mail_once(p_key text, p_to text, p_subject text, p_body text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  key text;
  own constant text := 'joyshine.3d@gmail.com';
begin
  select decrypted_secret into key from vault.decrypted_secrets where name = 'resend_orders' limit 1;
  if coalesce(key, '') = '' then return false; end if;

  -- Resend's daily limit is shared with sign-in codes. The owner's
  -- alerts keep some room after customers' emails have used theirs.
  if (select count(*) from public.mail_log where at > now() - interval '1 day')
     >= (case when p_to = own then 60 else 40 end) then return false; end if;

  insert into public.mail_log (key) values (p_key) on conflict do nothing;
  if not found then return false; end if;

  perform net.http_post(
    url     := 'https://api.resend.com/emails',
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || key),
    body    := jsonb_build_object('from', 'Joyshine orders <noreply@joyshine.in>', 'reply_to', own,
                 'to', jsonb_build_array(p_to), 'subject', p_subject, 'text', p_body));
  return true;
end $$;
revoke all on function public.mail_once(text, text, text, text) from public, anon, authenticated, service_role;

-- ---------- when an order moves -----------------------------
create or replace function public.courier_mail()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  own  constant text := 'joyshine.3d@gmail.com';
  ref  text := left(regexp_replace(coalesce(new.ref, ''), '[^A-Za-z0-9-]', '', 'g'), 20);
  mail text;
  cash text;
  e    jsonb;
  code text;
  what text;
begin
  if ref = '' or coalesce(new.courier, '') ilike '%practice%' then return null; end if;

  if new.status is distinct from old.status and new.status in ('shipped', 'delivered')
     and coalesce(new.customer->>'mode', '') <> 'Pickup' then
    mail := lower(trim(coalesce(new.customer->>'email', '')));
    if mail = '' and new.user_id is not null then
      select lower(u.email) into mail from auth.users u where u.id = new.user_id;
    end if;
    -- one plain address, and not the stand-in given to WhatsApp accounts
    if length(mail) <= 254 and mail ~ '^[^@[:space:],;<>"]+@[^@[:space:],;<>"]+\.[a-z]{2,}$' and mail not like '%@wa.joyshine.in' then
      if new.status = 'shipped' then
        if new.channel = 'cod' and new.paid_at is null then
          cash := 'Please keep Rs ' || left(new.totals->>'grand', 12) || ' ready for the courier.';
        end if;
        perform public.mail_once(ref || ' shipped', mail, 'Your Joyshine order ' || ref || ' is on its way',
          concat_ws(E'\n', 'Hello,', '', 'Your order ' || ref || ' is on its way'
              || coalesce(' with ' || nullif(left(new.courier, 60), ''), '') || '.',
            'Tracking number: ' || nullif(left(new.tracking_no, 40), ''), cash, '',
            'See where it is: https://joyshine.in/#/track',
            'You will need the order number and the mobile number you ordered with.', '',
            'Reply to this email if you need help.', 'Joyshine'));
      else
        perform public.mail_once(ref || ' delivered', mail, 'Your Joyshine order ' || ref || ' has been delivered',
          concat_ws(E'\n', 'Hello,', '', 'Your order ' || ref || ' is marked as delivered.', '',
            'If it has not reached you, or something is wrong with it, reply to this email.', 'Joyshine'));
      end if;
    end if;
  end if;

  if new.journey is distinct from old.journey then
    for e in select x from jsonb_array_elements(new.journey) x
              where not exists (select 1 from jsonb_array_elements(coalesce(old.journey, '[]'::jsonb)) y
                                 where y->>'code' = x->>'code' and y->>'at' = x->>'at')
    loop
      code := e->>'code';
      what := case
        when code = 'nc'  then 'The courier could not reach the customer. Call them and ask them to answer the courier.'
        when code = 'na'  then 'The courier did not try to deliver today. It is usually tried again.'
        when code = 'cid' then 'The delivery was moved to another day.'
        when code = 'on_hold' then 'The parcel is on hold. Ask Shadowfax why.'
        when code = 'lost' then 'Shadowfax has marked this parcel as lost. Contact them, and tell the customer.'
        when code in ('rts', 'rts_in_process', 'rto') then 'The parcel is coming back to you. Call the customer before you send it again.'
        when code in ('rts_d', 'rto_d') then 'The parcel has been returned to you.'
      end;
      -- old news found late is not worth an alarm
      continue when what is null or (e->>'at')::timestamptz < now() - interval '3 days';
      perform public.mail_once(
        -- turning back is one piece of news; a failed attempt is new each day
        ref || ' ' || case when code in ('rts', 'rts_in_process', 'rto') then 'back' when code in ('rts_d', 'rto_d') then 'returned'
                           else code || ' ' || ((e->>'at')::timestamptz at time zone 'Asia/Kolkata')::date end,
        own, 'Delivery problem: ' || ref,
        concat_ws(E'\n', what, '', 'Order: ' || ref, 'Tracking number: ' || left(new.tracking_no, 40),
          'Customer: ' || left(new.customer->>'name', 120), 'Mobile: ' || left(new.customer->>'phone', 30), '',
          'Open the panel: https://joyshine.in/admin.html'));
    end loop;
  end if;
  return null;
exception when others then
  -- an email must never stop an order from moving
  raise warning 'courier email not sent: %', sqlerrm;
  return null;
end $$;
revoke all on function public.courier_mail() from public, anon, authenticated;
drop trigger if exists courier_mail on public.orders;
create trigger courier_mail after update of status, journey on public.orders
  for each row execute function public.courier_mail();

-- ---------- when a booking goes wrong -----------------------
create or replace function public.courier_trouble_mail()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  own  constant text := 'joyshine.3d@gmail.com';
  day  text := (now() at time zone 'Asia/Kolkata')::date::text;
  ref  text;
begin
  if new.note is null or new.note is not distinct from old.note then return null; end if;
  select left(regexp_replace(coalesce(o.ref, ''), '[^A-Za-z0-9-]', '', 'g'), 20) into ref from public.orders o where o.id = new.order_id;
  if new.note ~* 'wallet|balance' then
    perform public.mail_once('wallet ' || day, own, 'Add money to your Shadowfax wallet',
      concat_ws(E'\n', 'Order ' || ref || ' could not be booked, because the Shadowfax wallet does not have enough money.', '',
        'Shadowfax said: ' || left(new.note, 300), '', 'Add money at https://shadowfax360.in/ and book it again.'));
  elsif new.note like 'Shadowfax cancelled%' then
    perform public.mail_once(ref || ' cancelled ' || day, own, 'Courier booking cancelled: ' || ref,
      concat_ws(E'\n', 'Shadowfax cancelled the booking for order ' || ref || '.',
        'If you cancelled it yourself, ignore this. If not, book it again in the panel.', '', 'https://joyshine.in/admin.html'));
  end if;
  return null;
exception when others then
  raise warning 'courier email not sent: %', sqlerrm;
  return null;
end $$;
revoke all on function public.courier_trouble_mail() from public, anon, authenticated;
drop trigger if exists courier_trouble_mail on public.shipments;
create trigger courier_trouble_mail after update of note on public.shipments
  for each row execute function public.courier_trouble_mail();

-- ---------- the hourly look ---------------------------------
-- Hands out parcels that are due and marks them in the same step. The
-- function that asks can be called by anyone, so this is what stops a
-- stranger from making us call Shadowfax more than once an hour. The
-- ones looked at longest ago go first, so a full round misses nobody.
create or replace function public.due_parcels()
returns jsonb language sql security definer set search_path = '' as $$
  with due as (
    select s.order_id from public.shipments s join public.orders o on o.id = s.order_id
     where s.state = 'booked' and s.awb is not null and o.status not in ('delivered', 'cancelled')
       and (s.checked_at is null or s.checked_at < now() - interval '50 minutes')
       and s.updated_at > now() - interval '60 days'
       and not o.journey @> '[{"code":"rts_d"}]' and not o.journey @> '[{"code":"rto_d"}]'
     order by s.checked_at nulls first limit 20 for update of s skip locked),
  took as (update public.shipments s set checked_at = now() from due where s.order_id = due.order_id returning s.awb, s.order_id)
  select coalesce(jsonb_agg(jsonb_build_object('awb', t.awb, 'ref', o.ref)), '[]'::jsonb)
    from took t join public.orders o on o.id = t.order_id;
$$;
revoke all on function public.due_parcels() from public, anon, authenticated;
grant execute on function public.due_parcels() to service_role;

-- a whole round failing means tracking has stopped, which nobody would see
create or replace function public.courier_silent(p_why text)
returns boolean language sql security definer set search_path = '' as $$
  select public.mail_once('silent ' || (now() at time zone 'Asia/Kolkata')::date, 'joyshine.3d@gmail.com', 'Parcel tracking is not updating',
    concat_ws(E'\n', 'The hourly check could not get an answer from Shadowfax.', '', left(p_why, 300), '',
      'It tries again every hour. If this email comes again tomorrow, the Shadowfax token may need replacing.'));
$$;
revoke all on function public.courier_silent(text) from public, anon, authenticated;
grant execute on function public.courier_silent(text) to service_role;

create or replace function public.parcels_tick()
returns void language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.shipments where state = 'booked' and updated_at > now() - interval '60 days') then
    perform net.http_post(url := 'https://fofjkevcrzxlaqbetqhq.supabase.co/functions/v1/shadowfax',
      headers := '{"Content-Type":"application/json"}'::jsonb, body := '{"action":"sweep"}'::jsonb, timeout_milliseconds := 120000);
  end if;
end $$;
revoke all on function public.parcels_tick() from public, anon, authenticated;
commit;

select cron.schedule('joyshine-parcels', '7 * * * *', 'select public.parcels_tick()');
