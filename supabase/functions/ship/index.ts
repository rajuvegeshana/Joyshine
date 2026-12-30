// ===========================================================
// SHIP — talks to Shiprocket for the shop.
//
// Three kinds of caller, and each may do only its own part:
//   the owner's panel   price a parcel, book it, label, pickup
//   Shiprocket          report where a parcel is
//   a customer's page   ask for a fresh look, at most twice an hour
//
// There is no test mode at Shiprocket. `book` spends real money
// from the wallet and `pickup` sends a real person, so neither
// ever runs unless the owner presses the button for that order.
//
// Set in Supabase, Edge Functions, Secrets. Never in a file:
//   SHIP_EMAIL, SHIP_PASSWORD   the API user, not the main login
//   SHIP_HOOK_TOKEN             a long random word, also typed into
//                               Shiprocket's webhook page
//   SHIP_PICKUP                 optional: the pickup address's nickname,
//                               when there is more than one
//
// "Verify JWT" must be OFF: Shiprocket and guests bring no token.
// ===========================================================

const env = (k: string) => Deno.env.get(k) || '';
const URL_ = () => env('SUPABASE_URL');
const API = 'https://apiv2.shiprocket.in/v1/external';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'content-type, apikey, authorization',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

/* a sentence the owner can read, as opposed to a fault */
class Refuse extends Error {}

/* ---- database, with the server's own key ------------------ */
function serverKey() {
  try { const k = JSON.parse(env('SUPABASE_SECRET_KEYS')).default; if (k) return k; } catch { /* older projects */ }
  return env('SUPABASE_SERVICE_ROLE_KEY');
}
async function db(method: string, path: string, body?: unknown, prefer = '') {
  const key = serverKey();
  const headers: Record<string, string> = { apikey: key, 'Content-Type': 'application/json' };
  if (!key.startsWith('sb_')) headers.Authorization = `Bearer ${key}`;
  if (prefer) headers.Prefer = prefer;
  const r = await fetch(`${URL_()}/rest/v1/${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const t = await r.text();
  if (!r.ok) throw new Error(`database ${r.status}: ${t}`);
  return t ? JSON.parse(t) : null;
}
const rpc = (name: string, body: unknown) => db('POST', 'rpc/' + name, body);
const saveShipment = (id: string, row: Record<string, unknown>) =>
  db('PATCH', `shipments?order_id=eq.${id}`, { ...row, updated_at: new Date().toISOString() });

/* ---- Shiprocket ------------------------------------------- */
async function signIn() {
  if (!env('SHIP_EMAIL') || !env('SHIP_PASSWORD')) throw new Refuse('Shiprocket is not connected yet. Add its secrets in Supabase first.');
  const r = await fetch(API + '/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(20000), body: JSON.stringify({ email: env('SHIP_EMAIL'), password: env('SHIP_PASSWORD') }) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || !d.token) throw new Refuse('Shiprocket did not accept the API user: ' + (d.message || r.status));
  /* theirs lasts ten days */
  await db('POST', 'server_tokens?on_conflict=name', { name: 'shiprocket', token: d.token,
    until: new Date(Date.now() + 9 * 864e5).toISOString() }, 'resolution=merge-duplicates');
  return d.token as string;
}
async function token() {
  const row = (await db('GET', 'server_tokens?select=token,until&name=eq.shiprocket'))?.[0];
  return row && +new Date(row.until) > Date.now() ? row.token as string : signIn();
}
/* `again` is only for an expired sign-in, which Shiprocket turns away
   before doing anything. Nothing else is ever repeated from here. */
async function sr(method: string, path: string, body?: unknown, again = true): Promise<any> {
  const t = await token();
  const r = await fetch(API + path, { method, signal: AbortSignal.timeout(25000),
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${t}` },
    body: body === undefined ? undefined : JSON.stringify(body) });
  if (r.status === 401 && again) { await signIn(); return sr(method, path, body, false); }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) {
    const more = d.errors ? ' ' + Object.values(d.errors).flat().join(' ') : '';
    throw new Refuse('Shiprocket said: ' + (d.message || `error ${r.status}`) + more);
  }
  return d;
}

/* ---- who is asking ----------------------------------------- */
async function mustBeOwner(req: Request) {
  const t = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (t) {
    const r = await fetch(`${URL_()}/auth/v1/user`, { headers: { apikey: serverKey(), Authorization: `Bearer ${t}` } });
    const id = r.ok ? (await r.json()).id : '';
    if (/^[0-9a-f-]{36}$/.test(id || '') && (await db('GET', `owners?select=user_id&user_id=eq.${id}`))?.length) return true;
  }
  return false;
}
/* both sides are hashed first, so the comparison takes the same time
   however much of a guess is right */
async function same(a: string, b: string) {
  if (!a || !b) return false;
  const h = async (s: string) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
  const [x, y] = await Promise.all([h(a), h(b)]);
  return x.reduce((d, n, i) => d | (n ^ y[i]), 0) === 0;
}

/* ---- the parcel -------------------------------------------- */
const text = (x: unknown, n = 200) => (typeof x === 'string' || typeof x === 'number' ? String(x).trim().slice(0, n) : '');
function boxOf(b: any) {
  const n = (v: unknown, lo: number, hi: number, what: string) => {
    const x = +(v as number);
    if (!(x >= lo && x <= hi)) throw new Refuse(`Check the ${what} of the parcel.`);
    return Math.round(x * 10) / 10;
  };
  return { g: n(b?.g, 1, 50000, 'weight'), l: n(b?.l, 1, 200, 'length'), b: n(b?.b, 1, 200, 'width'), h: n(b?.h, 1, 200, 'height') };
}
type Box = ReturnType<typeof boxOf>;

async function orderOf(id: unknown) {
  if (typeof id !== 'string' || !/^[0-9a-f-]{36}$/.test(id)) throw new Refuse('That order was not found.');
  const o = (await db('GET', `orders?select=*&id=eq.${id}`))?.[0];
  if (!o) throw new Refuse('That order was not found.');
  return o;
}
function mustBeSendable(o: any) {
  if (o.customer?.mode === 'Pickup') throw new Refuse('This customer is collecting the order, so there is nothing to send.');
  if (['cancelled', 'delivered'].includes(o.status)) throw new Refuse(`This order is ${o.status}.`);
  if (!/^[1-9]\d{5}$/.test(o.customer?.pin || '')) throw new Refuse('This order has no proper PIN code.');
}
async function shipmentOf(id: string) { return (await db('GET', `shipments?select=*&order_id=eq.${id}`))?.[0] || null; }

async function pickupPlace() {
  const all = (await sr('GET', '/settings/company/pickup'))?.data?.shipping_address || [];
  const want = env('SHIP_PICKUP');
  const p = want ? all.find((a: any) => a.pickup_location === want) : all.find((a: any) => a.is_primary_location) || all[0];
  if (!p) throw new Refuse(want ? `Shiprocket has no pickup address called ${want}.` : 'Add your pickup address in Shiprocket first.');
  return { name: p.pickup_location as string, pin: String(p.pin_code) };
}
const goods = (o: any) => Math.max(1, Math.round((+o.totals?.sub || 0) - (+o.totals?.off || 0)));

async function couriers(o: any, box: Box) {
  const from = await pickupPlace();
  const q = new URLSearchParams({ pickup_postcode: from.pin, delivery_postcode: o.customer.pin, cod: '0', is_return: '0',
    weight: String(box.g / 1000), length: String(box.l), breadth: String(box.b), height: String(box.h), declared_value: String(goods(o)) });
  const d = await sr('GET', '/courier/serviceability/?' + q);
  return ((d?.data?.available_courier_companies || []) as any[])
    .filter(c => +c.rate > 0)
    .map(c => ({ id: +c.courier_company_id, name: String(c.courier_name), rate: +c.rate, days: text(c.estimated_delivery_days, 4) }))
    .sort((a, b) => a.rate - b.rate);
}

/* ---- booking ------------------------------------------------ */
function orderBody(o: any, box: Box, pickup: string) {
  const c = o.customer, phone = text(c.phone).replace(/\D/g, '').slice(-10);
  if (phone.length !== 10) throw new Refuse('This order has no 10-digit mobile number.');
  const address = [c.address, c.landmark && 'Near ' + c.landmark].filter(Boolean).join(', ').slice(0, 190);
  if (address.length < 3) throw new Refuse('This order has no address.');
  const items = (o.items || []).map((i: any, n: number) => {
    const units = Math.max(1, Math.round(+i.qty || 1));
    return { name: text([i.name, i.variant].filter(Boolean).join(', ').replace(/[<>]/g, ''), 200) || 'Item', sku: `${text(i.id, 40) || 'item'}-${n + 1}`,
             units, selling_price: +i.unit || (+i.total || 0) / units };
  });
  const gross = items.reduce((s: number, i: any) => s + i.units * i.selling_price, 0);
  return {
    order_id: o.ref,
    order_date: new Date(+new Date(o.created_at) + 5.5 * 36e5).toISOString().slice(0, 16).replace('T', ' '),
    pickup_location: pickup,
    billing_customer_name: text(c.name, 100), billing_last_name: '',
    billing_address: address, billing_city: text(c.city, 30), billing_pincode: c.pin, billing_state: text(c.state, 60),
    billing_country: 'India', billing_email: text(c.email, 200) || 'noreply@joyshine.in', billing_phone: phone,
    shipping_is_billing: true, order_items: items, payment_method: 'Prepaid',
    shipping_charges: +o.totals?.ship || 0, total_discount: Math.max(0, Math.round(gross - goods(o))), sub_total: goods(o),
    length: box.l, breadth: box.b, height: box.h, weight: box.g / 1000,
  };
}

const track = (awb: string) => 'https://shiprocket.co/tracking/' + encodeURIComponent(awb);

async function record(o: any, awb: string, courier: string, cost: number | null) {
  await saveShipment(o.id, { state: 'booked', awb, courier, cost, note: null });
  await db('PATCH', `orders?id=eq.${o.id}`, { courier, tracking_no: awb, tracking_url: track(awb) });
}

async function book(b: any) {
  const o = await orderOf(b.order), box = boxOf(b.box), pick = +b.courier, agreed = +b.rate;
  mustBeSendable(o);
  if (!pick || !(agreed > 0)) throw new Refuse('Choose a courier first.');
  const before = await shipmentOf(o.id);
  const claim = await rpc('claim_shipment', { p_order: o.id, p_box: box });
  if (!claim?.order_id) {
    const s = await shipmentOf(o.id);
    throw new Refuse(s?.state === 'booked' ? `This order is already booked with ${s.courier}.` : 'This order is being booked already. Look again in a minute.');
  }
  try {
    /* the price may have moved since the owner looked at it */
    const now = (await couriers(o, box)).find(c => c.id === pick);
    if (!now) throw new Refuse('That courier no longer serves this address. Get the prices again.');
    if (now.rate > agreed + 0.5) throw new Refuse(`${now.name} now costs ₹${now.rate}, not ₹${agreed}. Get the prices again.`);

    const body = orderBody(o, box, (await pickupPlace()).name);
    /* Shiprocket gives back the order it has if this number was sent before */
    const made = await sr('POST', '/orders/create/adhoc', body);
    if (!made.shipment_id) throw new Refuse('Shiprocket did not create the shipment: ' + (made.message || 'no reason given'));
    await saveShipment(o.id, { sr_order: made.order_id, sr_shipment: made.shipment_id });

    /* An earlier press may have booked it and lost the answer, and an
       account set to ship by itself books it on arrival. Look first. */
    const has = (await sr('GET', '/shipments/' + made.shipment_id))?.data;
    if (has?.awb || made.awb_code) {
      await record(o, String(has?.awb || made.awb_code), String(has?.courier || made.courier_name || 'Courier'), null);
      return { already: true };
    }
    /* it keeps the box from the first try, and charges by the box */
    if (before?.sr_shipment && (['g', 'l', 'b', 'h'] as const).some(k => +before.box?.[k] !== box[k])) await sr('POST', '/orders/update/adhoc', body);

    const a = await sr('POST', '/courier/assign/awb', { shipment_id: made.shipment_id, courier_id: pick, is_return: 0 });
    const d = a?.response?.data || {};
    if (a?.awb_assign_status !== 1 || !d.awb_code) {
      throw new Refuse('Not booked. Shiprocket said: ' + text(a?.message || d.awb_assign_error || a?.error || 'no reason given', 300));
    }
    await record(o, String(d.awb_code), String(d.courier_name || now.name), now.rate);
    return { ok: true };
  } catch (e) {
    /* free it, unless the booking itself was recorded and only a later step fell over */
    await db('PATCH', `shipments?order_id=eq.${o.id}&state=eq.booking`,
      { state: 'ready', note: e instanceof Refuse ? e.message : 'It stopped part way. Check Shiprocket, then press again.', updated_at: new Date().toISOString() });
    throw e;
  }
}

async function booked(b: any) {
  const o = await orderOf(b.order), s = await shipmentOf(o.id);
  if (s?.state !== 'booked' || !s.sr_shipment) throw new Refuse('Book the courier first.');
  return { o, s };
}
async function label(b: any) {
  const { o, s } = await booked(b);
  if (s.label_url) return { url: s.label_url };
  const d = await sr('POST', '/courier/generate/label', { shipment_id: [s.sr_shipment] });
  if (!d.label_url) throw new Refuse('Shiprocket did not make the label: ' + text(d.response || d.message || 'no reason given', 300));
  await saveShipment(o.id, { label_url: d.label_url });
  return { url: d.label_url };
}
async function pickup(b: any) {
  const { o, s } = await booked(b);
  if (s.pickup) return { when: s.pickup };
  let when = 'Asked for';
  try {
    const d = await sr('POST', '/courier/generate/pickup', { shipment_id: [s.sr_shipment] });
    if (d.pickup_status !== 1) throw new Refuse('Pickup was not booked: ' + text(d.message || d.response?.data || 'no reason given', 300));
    when = text(d.response?.pickup_scheduled_date, 40) || when;
  } catch (e) { if (!/already in pickup queue/i.test((e as Error).message)) throw e; }
  await saveShipment(o.id, { pickup: when });
  return { when };
}

/* ---- where the parcel is ------------------------------------ */
/* Shiprocket's shipment status numbers, in words for a customer. A number
   that is not here is an office step, and no customer needs to see it. */
const SAY: Record<number, string> = {
  42: 'Picked up by the courier', 6: 'Shipped', 18: 'On its way', 38: 'Reached the delivery hub',
  39: 'Sent the wrong way, being put right', 17: 'Out for delivery', 21: 'Delivery was tried but not completed',
  22: 'Running late', 77: 'The courier needs to reach you', 7: 'Delivered', 23: 'Part of the order was delivered',
  9: 'On its way back to us', 46: 'On its way back to us', 40: 'On its way back to us', 41: 'On its way back to us',
  10: 'Returned to us', 14: 'Returned to us', 12: 'Held up. We are checking with the courier',
  24: 'Held up. We are checking with the courier', 25: 'Held up. We are checking with the courier',
  44: 'Held up. We are checking with the courier', 76: 'Held up. We are checking with the courier',
};
const MOVING = [42, 6, 18, 38, 39, 17, 21, 22, 77, 7, 23];

/* their times are Indian and carry no zone */
function when(s: unknown) {
  const t = text(s, 40);
  let m = t.match(/^(\d{4})-(\d\d)-(\d\d)(?:[ T](\d\d):(\d\d)(?::(\d\d))?)?/);
  let d = m ? [m[1], m[2], m[3], m[4], m[5], m[6]] : null;
  if (!d && (m = t.match(/^(\d\d) (\d\d) (\d{4}) (\d\d):(\d\d):(\d\d)/))) d = [m[3], m[2], m[1], m[4], m[5], m[6]];
  if (!d) return '';
  const x = new Date(`${d[0]}-${d[1]}-${d[2]}T${d[3] || '00'}:${d[4] || '00'}:${d[5] || '00'}+05:30`);
  return isNaN(+x) ? '' : x.toISOString();
}
const dayOf = (s: unknown) => { const w = when(s); return w ? new Date(+new Date(w) + 5.5 * 36e5).toISOString().slice(0, 10) : null; };

async function tell(awb: string, ref: string, code: number, at: string, place: string, eta: string | null) {
  const say = SAY[code];
  return rpc('courier_update', { p_awb: awb, p_ref: ref, p_eta: eta,
    p_event: say && at ? { code: String(code), at, say, place: text(place, 80) } : null,
    p_shipped: MOVING.includes(code), p_delivered: code === 7 });
}

async function look(awb: string, ref: string) {
  const d = (await sr('GET', '/courier/track/awb/' + encodeURIComponent(awb)))?.tracking_data;
  if (d?.track_status !== 1) return false;
  const scans = (d.shipment_track_activities || []).filter((a: any) => SAY[+a['sr-status']]).slice(0, 40).reverse();
  for (const a of scans) await tell(awb, ref, +a['sr-status'], when(a.date), a.location, dayOf(d.etd));
  /* some couriers report the end without a scan for it */
  const top = d.shipment_track?.[0] || {}, code = +d.shipment_status;
  if (code === 7 && !scans.some((a: any) => +a['sr-status'] === 7)) await tell(awb, ref, 7, when(top.delivered_date), '', null);
  return true;
}

async function hook(raw: string) {
  const e = JSON.parse(raw), awb = text(e.awb, 60), code = +e.shipment_status_id;
  /* 123456 is the pretend parcel Shiprocket sends when the page is saved */
  if (!awb || awb === '123456' || e.is_return === 1) return reply(200, { ok: true });
  const ref = text(e.order_id, 60);
  if (code === 8 || code === 45) {
    /* cancelled with the courier, not by the customer: the order can be booked again */
    const s = (await db('PATCH', `shipments?awb=eq.${encodeURIComponent(awb)}`, { state: 'ready', awb: null, label_url: null, pickup: null,
      cost: null, note: 'The courier booking was cancelled. You can book again.', updated_at: new Date().toISOString() }, 'return=representation'))?.[0];
    if (s) await db('PATCH', `orders?id=eq.${s.order_id}&tracking_no=eq.${encodeURIComponent(awb)}`, { courier: null, tracking_no: null, tracking_url: null, eta: null });
    return reply(200, { ok: true });
  }
  const scan = (Array.isArray(e.scans) ? e.scans : []).filter((s: any) => +s['sr-status'] === code)
    .sort((a: any, b: any) => String(b.date).localeCompare(String(a.date)))[0];
  await tell(awb, ref, code, when(e.date || scan?.date || e.current_timestamp), scan?.location || '', code === 7 ? null : dayOf(e.etd));
  return reply(200, { ok: true });
}

export async function handle(req: Request) {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (req.method !== 'POST') return reply(405, { error: 'POST only' });
  try {
    const raw = await req.text();
    if (raw.length > 500_000) return reply(413, { error: 'Too large' });
    const key = req.headers.get('x-api-key');
    if (key !== null) return await same(key, env('SHIP_HOOK_TOKEN')) ? await hook(raw) : reply(401, { error: 'wrong token' });

    let b: any;
    try { b = JSON.parse(raw); } catch { return reply(400, { error: 'Not understood' }); }

    if (b?.action === 'poll') {
      /* anyone may ask, so the answer says nothing about the order */
      const ref = text(b.ref, 40).toUpperCase();
      const awb = /^JS-[A-Z0-9]{4,12}$/.test(ref) ? await rpc('due_for_check', { p_ref: ref }) : null;
      if (awb) await look(awb, ref);
      return reply(200, { ok: true });
    }

    if (!await mustBeOwner(req)) return reply(403, { error: 'Sign in to the panel as the owner first.' });
    if (b?.action === 'quote') {
      const o = await orderOf(b.order); mustBeSendable(o);
      const list = await couriers(o, boxOf(b.box));
      if (!list.length) throw new Refuse('No courier serves that PIN code for this parcel.');
      return reply(200, { couriers: list.slice(0, 6) });
    }
    if (b?.action === 'book') return reply(200, await book(b));
    if (b?.action === 'label') return reply(200, await label(b));
    if (b?.action === 'pickup') return reply(200, await pickup(b));
    if (b?.action === 'look') {
      const { o, s } = await booked(b);
      return reply(200, { found: await look(s.awb, o.ref) });
    }
    return reply(400, { error: 'Not understood' });
  } catch (e) {
    if (e instanceof Refuse) return reply(409, { error: e.message });
    console.error(e);          // seen in the function's logs
    return reply(500, { error: 'Something went wrong at our end. If you were booking, look in Shiprocket before pressing again.' });
  }
}

Deno.serve(handle);
