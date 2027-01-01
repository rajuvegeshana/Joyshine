// ===========================================================
// SHADOWFAX — books and follows parcels with Shadowfax 360.
//
// Four kinds of caller, and each may do only its own part:
//   the owner's panel   price a parcel, book it, label, cancel
//   Shadowfax           report where a parcel is
//   a customer's page   ask for a fresh look, at most twice an hour
//   the database clock  have every parcel on its way looked at, hourly
//
// It talks to Shadowfax's practice system until SFX_LIVE says yes.
// There, no rider comes and no money moves. After that, `book` spends
// the owner's wallet, so it only ever runs on their press.
//
// Set in Supabase, Edge Functions, Secrets. Never in a file:
//   SFX_TOKEN        from Shadowfax 360, Integrations. The practice and
//                    live systems have a token each
//   SFX_LIVE         leave out to practise; the word yes to go live
//   SFX_HOOK_TOKEN   a long random word, also typed into Shadowfax's
//                    webhook page
//   SFX_PHONE, SFX_ADDRESS, SFX_PIN   where the rider collects from.
//                    Kept here because it is somebody's home
//   SFX_NAME, SFX_CITY   optional: Joyshine, Bangalore
//
// "Verify JWT" must be OFF: Shadowfax and guests bring no token of ours.
// ===========================================================

const env = (k: string) => Deno.env.get(k) || '';
const URL_ = () => env('SUPABASE_URL');
const live = () => env('SFX_LIVE').trim().toLowerCase() === 'yes';
const API = () => live() ? 'https://dale.shadowfax.in/api' : 'https://dale.staging.shadowfax.in/api';
const NAME = () => live() ? 'Shadowfax' : 'Shadowfax (practice)';
/* their page takes no number in its address; the customer types it */
const TRACK = 'https://www.shadowfax.in/track';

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

/* ---- Shadowfax --------------------------------------------- */
/* Their errors come as a sentence, a list, or an object by field. */
const flat = (x: any): string => x == null ? '' : typeof x !== 'object' ? String(x)
  : Object.entries(x).map(([k, v]) => (Array.isArray(x) ? '' : k + ': ') + flat(v)).join('. ');
const why = (d: any) => text(flat(d?.errors || d?.error || d?.responseMsg || d?.message || 'no reason given'), 300);

/* Nothing is repeated in here: a second try could be a second parcel. */
async function sfx(method: string, path: string, body?: unknown) {
  if (!env('SFX_TOKEN')) throw new Refuse('Shadowfax is not connected yet. Add its secrets in Supabase first.');
  const r = await fetch(API() + path, { method, signal: AbortSignal.timeout(25000),
    headers: { 'Content-Type': 'application/json', Authorization: 'Token ' + env('SFX_TOKEN').trim() },
    body: body === undefined ? undefined : JSON.stringify(body) });
  const t = await r.text();
  /* some refusals, an empty wallet for one, are bare text */
  let d: any; try { d = JSON.parse(t); } catch { d = r.status >= 400 && r.status < 500 && !/^\s*</.test(t) ? t : null; }
  if (typeof d === 'string') d = { errors: d || 'no reason given' };
  if (r.status === 401) throw new Refuse('Shadowfax did not accept the token. The practice and live systems each have their own.');
  if (r.status === 403) throw new Refuse('Shadowfax says this account is not active yet.');
  if (r.status === 429) throw new Refuse('Shadowfax is busy. Try again in a minute.');
  if (r.status >= 500 || !d) throw new Error(`shadowfax ${method} ${path.split('?')[0]} ${r.status}`);
  return { ok: r.ok, d };
}

/* ---- where we collect from ---------------------------------- */
function home() {
  /* The practice system covers few PIN codes, and this is one their guide
     names. A made-up address keeps the real one out of practice runs. */
  if (!live()) return { name: 'Joyshine practice', contact: '9999999999', address_line_1: '123 Test Street', city: 'Bangalore', pincode: 560008 };
  const phone = env('SFX_PHONE').replace(/\D/g, '').slice(-10), pin = env('SFX_PIN').trim(), address = env('SFX_ADDRESS').trim();
  if (phone.length !== 10 || !/^[1-9]\d{5}$/.test(pin) || address.length < 5) {
    throw new Refuse('Add the pickup phone, address and PIN code to the Supabase secrets first.');
  }
  return { name: env('SFX_NAME').trim() || 'Joyshine', contact: phone, address_line_1: address, city: env('SFX_CITY').trim() || 'Bangalore', pincode: +pin };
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
/* Shadowfax charges by weight alone, so there is no box to measure. */
function gramsOf(b: any) {
  const g = Math.round(+b?.g);
  if (!(g >= 1 && g <= 50000)) throw new Refuse('Check the weight of the parcel.');
  return g;
}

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

const goods = (o: any) => Math.max(1, Math.round((+o.totals?.sub || 0) - (+o.totals?.off || 0)));

/* Delivering, collecting and bringing back are three separate promises.
   Without the first two there is no parcel. The third only earns a
   warning: Shadowfax checks all three again when a parcel is booked, and the
   last word is theirs. */
/* Their practice system takes returns in only a few places, none of them
   Bangalore, and refuses every booking that asks for another. */
const back = () => live() ? home() : { ...home(), city: 'New Delhi', pincode: 110009 };

/* Coverage is set per account, and a refusal names only one missing leg.
   This says what the account has, for the owner to send to Shadowfax. */
async function cover() {
  const from = env('SFX_PIN').trim(), out: Record<string, unknown> = { practice: !live() };
  await Promise.all(['seller_pickup', 'seller_delivery', 'warehouse_pickup', 'warehouse_return'].map(async s => {
    const [mine, any] = await Promise.all([`&pincodes=${from}`, '&page=1&count=5'].map(q => sfx('GET', `/v1/clients/serviceability/?service=${s}${q}`)));
    out[s] = { mine: Array.isArray(mine.d) ? mine.d.flatMap((x: any) => x.services || []) : why(mine.d), examples: Array.isArray(any.d) ? any.d.slice(0, 5) : text(JSON.stringify(any.d), 300) };
  }));
  return out;
}
async function reaches(pin: string) {
  let warn = '';
  const from = String(home().pincode);
  const legs: [string, string, string, string][] = [
    ['customer_delivery', pin, 'regular', 'Shadowfax does not deliver to ' + pin + '.'],
    ['seller_pickup', from, 'marketplace', 'Shadowfax does not collect from your PIN code.'],
    ['seller_delivery', String(back().pincode), 'rts', ''],
  ];
  const got = await Promise.all(legs.map(([s, p]) => sfx('GET', `/v1/clients/serviceability/?service=${s}&pincodes=${p}`)));
  got.forEach(({ ok, d }, i) => {
    const [, p, tier, no] = legs[i];
    if (!ok || !Array.isArray(d)) throw new Refuse('Shadowfax said: ' + why(d));
    const row = d.find((x: any) => String(x.code) === p);
    const has = (row?.services || []).map((s: any) => String(s));
    if (has.some((s: string) => s.toLowerCase() === tier)) return;
    if (no) throw new Refuse(no);
    warn = `Shadowfax does not list returns to your PIN code (it lists: ${text(has.join(', '), 80) || 'nothing'}). It may refuse the booking.`;
  });
  return warn;
}
async function price(o: any, g: number) {
  const { ok, d } = await sfx('POST', '/v1/clients/rate_calculator/',
    { origin_pincode: home().pincode, destination_pincode: +o.customer.pin, weight: g / 1000, service: 'forward' });
  const total = +d.shipping_rate + +d.gst;
  if (!ok || d.message !== 'Success' || !(total > 0)) throw new Refuse('Shadowfax gave no price: ' + why(d));
  return Math.round(total * 100) / 100;
}

/* ---- booking ------------------------------------------------ */
function orderBody(o: any, g: number) {
  const c = o.customer, phone = text(c.phone).replace(/\D/g, '').slice(-10), from = home();
  if (phone.length !== 10) throw new Refuse('This order has no 10-digit mobile number.');
  const address = [c.address, c.landmark && 'Near ' + c.landmark].filter(Boolean).join(', ').slice(0, 300);
  if (address.length < 3) throw new Refuse('This order has no address.');
  return {
    order_details: { client_order_id: theirRef(o.ref), product_value: goods(o), payment_mode: 'prepaid', cod_amount: 0,
      actual_weight: g, order_service: 'Regular' },
    customer_details: { name: text(c.name, 100) || 'Customer', contact: phone, address_line_1: address, city: text(c.city, 50) || text(c.state, 40),
      pincode: +c.pin, state: text(c.state, 40) },
    pickup_details: { pickup_type: 'seller', ...from },
    return_details: { return_type: 'seller', ...back() },
    product_details: (o.items || []).map((i: any, n: number) => {
      const units = Math.max(1, Math.round(+i.qty || 1));
      return { sku_name: text([i.name, i.variant].filter(Boolean).join(', ').replace(/[<>]/g, ''), 200) || 'Item',
        sku_id: `${text(i.id, 80) || 'item'}-${n + 1}`, price: +i.unit || (+i.total || 0) / units, additional_details: { quantity: units } };
    }),
  };
}
/* they ask for this mark on practice orders */
const theirRef = (ref: string) => (live() ? '' : 'test_') + ref;
const ourRef = (ref: string) => ref.replace(/^test_/, '');

/* null when no parcel exists under that number */
async function parcel(awb: string) {
  const { ok, d } = await sfx('GET', `/v4/clients/orders/${encodeURIComponent(awb)}/track/`);
  if (ok && d.message === 'Success') return d.order_details?.client_order_id ? d : null;
  if (/invalid awb/i.test(flat(d))) return null;
  /* the single lookup can fail on a parcel that exists; the bulk one is a
     separate service. It leaves out numbers it does not know, which after a
     failure is not proof that there is no parcel. */
  const all = await sfx('POST', '/v4/clients/bulk_track/', { awb_numbers: [awb] });
  const it = Array.isArray(all.d.data) ? all.d.data.find((x: any) => x?.awb_number === awb) : null;
  if (it?.client_order_id) return { order_details: it, tracking_details: it.tracking_details };
  throw new Refuse('Shadowfax could not look this parcel up just now. It said: ' + why(d) + ' / ' + JSON.stringify(all.d).slice(0, 160));
}

async function record(o: any, awb: string, cost: number | null, promised: unknown, more = {}) {
  await saveShipment(o.id, { state: 'booked', awb, courier: NAME(), note: null, ...(cost == null ? {} : { cost }) });
  await db('PATCH', `orders?id=eq.${o.id}`, { courier: NAME(), tracking_no: awb, tracking_url: TRACK, eta: dayOf(promised), ...more });
}

async function book(b: any) {
  const o = await orderOf(b.order), g = gramsOf(b.box), agreed = +b.rate;
  mustBeSendable(o);
  if (!(agreed > 0)) throw new Refuse('Get the price first.');
  if (!live() && o.paid_at) throw new Refuse('Shadowfax is in practice mode, so a paid order cannot be booked. No rider would come.');
  const packed = b.packed === true && ['new', 'printing'].includes(o.status) ? { status: 'packed' } : {};
  const before = await shipmentOf(o.id);
  const claim = await rpc('claim_shipment', { p_order: o.id, p_box: { g } });
  if (!claim?.order_id) {
    const s = await shipmentOf(o.id);
    throw new Refuse(s?.state === 'booked' ? `This order is already booked with ${s.courier}.` : 'This order is being booked already. Look again in a minute.');
  }
  try {
    /* an update from Shadowfax can bring the number of a booking whose answer was lost */
    if (o.tracking_no) {
      const was = await parcel(o.tracking_no);
      if (!was || ourRef(was.order_details.client_order_id) !== o.ref) throw new Refuse('This order has a tracking number already.');
      await record(o, o.tracking_no, null, was.order_details.promised_delivery_date, packed);
      return { already: true };
    }
    /* Shadowfax knows an order number again for five minutes. Later than that,
       sending it again would make a second parcel, so a person has to look. */
    const asked = +new Date(before?.box?.asked || 0);
    if (asked && Date.now() - asked > 4 * 6e4) {
      throw new Refuse(`An earlier try may have booked this. Look for ${theirRef(o.ref)} in Shadowfax. If it is there, type its tracking number below. If not, get the price and book again.`);
    }
    await reaches(o.customer.pin);
    const now = await price(o, g);
    if (now > agreed + 0.5) throw new Refuse(`Shadowfax now asks ₹${now}, not ₹${agreed}. Get the price again.`);

    const body = orderBody(o, g), send = () => sfx('POST', '/v3/clients/orders/', body);
    await saveShipment(o.id, { box: { g, asked: new Date(asked || Date.now()).toISOString() } });
    let got;
    /* a lost answer: asked again at once, they name the parcel they already have */
    try { got = await send(); } catch (e) { if (e instanceof Refuse) { await saveShipment(o.id, { box: { g } }); throw e; } await new Promise(r => setTimeout(r, 1500)); got = await send(); }
    const { ok, d } = got;
    await saveShipment(o.id, { box: { g } });
    if (ok && d.message === 'Success' && d.data?.awb_number) {
      await record(o, String(d.data.awb_number), now, d.data.promised_delivery_date, packed);
      return { ok: true };
    }
    const has = text(d.AWB, 25);
    if (has && ourRef(text(d.COID, 100)) === o.ref) {
      const was = await parcel(has);
      if (was && GONE.includes(was.order_details.status)) throw new Refuse('This order was cancelled with Shadowfax a moment ago. Wait five minutes, then book again.');
      await record(o, has, now, was?.order_details.promised_delivery_date, packed);
      return { already: true };
    }
    throw new Refuse('Not booked. Shadowfax said: ' + why(d));
  } catch (e) {
    /* free it, unless the booking itself was recorded and only a later step fell over */
    await db('PATCH', `shipments?order_id=eq.${o.id}&state=eq.booking`,
      { state: 'ready', note: e instanceof Refuse ? e.message : 'It stopped part way. Press again now: Shadowfax will recognise this order.', updated_at: new Date().toISOString() });
    throw e;
  }
}

async function booked(b: any) {
  const o = await orderOf(b.order), s = await shipmentOf(o.id);
  if (s?.state !== 'booked' || !s.awb) throw new Refuse('Book the courier first.');
  return { o, s };
}
/* their link dies after two days, so it is asked for each time */
async function label(b: any) {
  const { s } = await booked(b);
  const { ok, d } = await sfx('POST', '/client/generate_label/', { awb_number: s.awb, file_type: 'pdf' });
  if (!ok || !d.data?.label_url) throw new Refuse('Shadowfax did not make the label: ' + why(d));
  return { url: d.data.label_url };
}
async function cancel(b: any) {
  const { s } = await booked(b);
  const was = await parcel(s.awb), at = was?.order_details.status || '';
  /* after pickup, cancelling turns the parcel round, which is a different decision */
  if (MOVING.includes(at) || BACK.includes(at)) throw new Refuse('The rider already has this parcel. Speak to Shadowfax to bring it back.');
  if (was && !GONE.includes(at)) {
    const { ok, d } = await sfx('POST', '/v3/clients/orders/cancel/', { request_id: s.awb, cancel_remarks: 'Cancelled by the shop' });
    if (!ok || (d.responseCode && +d.responseCode !== 200)) throw new Refuse('Not cancelled. Shadowfax said: ' + why(d));
  }
  await release(s.awb);
  return { ok: true };
}
/* cancelled with the courier, not by the customer: the order can be booked again */
async function release(awb: string, note = 'The courier booking was cancelled. You can book again.') {
  const a = encodeURIComponent(awb);
  await db('PATCH', `shipments?awb=eq.${a}&state=eq.booked`, { state: 'ready', awb: null, cost: null,
    note, updated_at: new Date().toISOString() });
  await db('PATCH', `orders?tracking_no=eq.${a}`, { courier: null, tracking_no: null, tracking_url: null, eta: null });
}

/* ---- where the parcel is ------------------------------------ */
/* Their status words, said for a customer. One that is not here is an
   office step, and no customer needs to see it. */
const HELD = 'Held up. We are checking with the courier', OURS = 'On its way back to us';
const SAY: Record<string, string> = {
  picked: 'Picked up by the courier', recd_at_rev_hub: 'On its way', recd_at_fwd_hub: 'On its way',
  recd_at_fwd_dc: 'Reached the delivery hub', assigned_for_delivery: 'Ready to go out for delivery', ofd: 'Out for delivery',
  cid: 'Delivery moved to another day', nc: 'The courier could not reach you', na: 'Running late', on_hold: HELD,
  reopen_ndr: 'Delivery will be tried again', delivered: 'Delivered', lost: HELD,
  rts: OURS, rts_in_process: OURS, rto: OURS, rts_d: 'Returned to us', rto_d: 'Returned to us',
};
const MOVING = ['picked', 'recd_at_rev_hub', 'recd_at_fwd_hub', 'recd_at_fwd_dc', 'assigned_for_delivery', 'ofd', 'cid', 'nc', 'na', 'on_hold', 'reopen_ndr', 'delivered'];
const BACK = ['rts', 'rts_in_process', 'rts_nd', 'rts_d', 'rto', 'rto_nd', 'rto_d', 'lost'];
const GONE = ['cancelled_by_customer'];
const THEIRS = 'Shadowfax cancelled this booking. You can book again.';

/* a time with no zone is Indian; one from the future is a zone mistake at their end */
function when(s: unknown, future = false) {
  let t = text(s, 40).replace(' ', 'T');
  if (!/^\d{4}-\d\d-\d\d/.test(t)) return '';
  if (t.length === 10) t += 'T12:00:00';
  if (!/(Z|[+-]\d\d:?\d\d)$/.test(t)) t += '+05:30';
  const x = +new Date(t);
  return isNaN(x) ? '' : new Date(future ? x : Math.min(x, Date.now())).toISOString();
}
const dayOf = (s: unknown) => { const w = when(s, true); return w ? new Date(+new Date(w) + 5.5 * 36e5).toISOString().slice(0, 10) : null; };

const seen = async (awb: string, ref: string) => {
  const get = async (q: string) => (await db('GET', 'orders?select=journey&' + q))?.[0]?.journey;
  return await get('tracking_no=eq.' + encodeURIComponent(awb)) || (ref && await get('ref=eq.' + encodeURIComponent(ref))) || [];
};
/* The same step reaches us twice, pushed and looked up, and the two do not
   always agree on the clock. Six hours covers a lost time zone. */
async function tell(awb: string, ref: string, code: string, at: string, place: string, eta: string | null, known: any[]) {
  const say = SAY[code], where = text(place, 80);
  const old = known.some(e => e.code === code && e.place === where && Math.abs(+new Date(e.at) - +new Date(at)) < 216e5);
  const event = say && at && !old ? { code, at, say, place: where } : null;
  if (event) known.push(event);
  return rpc('courier_update', { p_awb: awb, p_ref: ref, p_eta: eta, p_event: event, p_shipped: MOVING.includes(code), p_delivered: code === 'delivered' });
}

async function look(awb: string, ref: string) {
  const d = await parcel(awb);
  if (!d) return false;
  const now = text(d.order_details.status, 60);
  if (GONE.includes(now)) { await release(awb, THEIRS); return true; }
  const known = await seen(awb, ref), eta = dayOf(d.order_details.promised_delivery_date);
  const scans = (Array.isArray(d.tracking_details) ? d.tracking_details : []).filter((a: any) => SAY[a.status_id]).slice(-40);
  for (const a of scans) await tell(awb, ref, a.status_id, when(a.created), a.location, eta, known);
  if (now === 'delivered' && !scans.some((a: any) => a.status_id === 'delivered')) await tell(awb, ref, now, new Date().toISOString(), '', null, known);
  return scans.length > 0;
}

/* One parcel that cannot be looked up must not stop the rest. */
async function sweep() {
  const due: { awb: string; ref: string }[] = await rpc('due_parcels', {}) || [], all = due.length;
  let failed = 0, last = '';
  const one = async () => {
    for (let p = due.shift(); p; p = due.shift()) {
      try { await look(p.awb, p.ref || ''); }
      catch (e) { failed++; last = e instanceof Refuse ? e.message : 'Shadowfax did not answer.'; console.error(e); }
    }
  };
  await Promise.all([one(), one(), one(), one()]);
  if (all && failed === all) await rpc('courier_silent', { p_why: last });
}

async function hook(e: any) {
  const awb = text(e.awb_number, 25), code = text(e.event, 60), ref = ourRef(text(e.order_id, 60));
  if (!/^[A-Za-z0-9]+$/.test(awb) || (e.type && e.type !== 'FWD')) return reply(200, { ok: true });
  if (GONE.includes(code)) await release(awb, THEIRS);
  else await tell(awb, /^JS-[A-Z0-9]{4,12}$/.test(ref) ? ref : '', code, when(e.event_timestamp), e.current_location, null, await seen(awb, ref));
  return reply(200, { ok: true });
}

export async function handle(req: Request) {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (req.method !== 'POST') return reply(405, { error: 'POST only' });
  try {
    const raw = await req.text();
    if (raw.length > 500_000) return reply(413, { error: 'Too large' });
    let b: any;
    try { b = JSON.parse(raw); } catch { return reply(400, { error: 'Not understood' }); }

    if (b?.awb_number && !b.action) {
      const key = (req.headers.get('authorization') || '').replace(/^(Token|Bearer)\s+/i, '').trim();
      return await same(key, env('SFX_HOOK_TOKEN').trim()) ? await hook(b) : reply(401, { error: 'wrong token' });
    }
    if (b?.action === 'poll') {
      /* anyone may ask, so the answer says nothing about the order */
      const ref = text(b.ref, 40).toUpperCase();
      const awb = /^JS-[A-Z0-9]{4,12}$/.test(ref) ? await rpc('due_for_check', { p_ref: ref }) : null;
      if (awb) await look(awb, ref);
      return reply(200, { ok: true });
    }

    if (b?.action === 'sweep') {
      /* no password: the database hands out each parcel once an hour, whoever asks */
      await sweep();
      return reply(200, { ok: true });
    }

    if (!await mustBeOwner(req)) return reply(403, { error: 'Sign in to the panel as the owner first.' });
    if (b?.action === 'cover') return reply(200, await cover());
    if (b?.action === 'quote') {
      const o = await orderOf(b.order), g = gramsOf(b.box); mustBeSendable(o);
      const warn = await reaches(o.customer.pin);
      return reply(200, { couriers: [{ id: 1, name: NAME(), rate: await price(o, g), days: '' }], practice: !live(), warn });
    }
    if (b?.action === 'book') return reply(200, await book(b));
    if (b?.action === 'label') return reply(200, await label(b));
    if (b?.action === 'cancel') return reply(200, await cancel(b));
    if (b?.action === 'look') {
      const { o, s } = await booked(b);
      return reply(200, { found: await look(s.awb, o.ref) });
    }
    return reply(400, { error: 'Not understood' });
  } catch (e) {
    if (e instanceof Refuse) return reply(409, { error: e.message });
    console.error(e);          // seen in the function's logs
    return reply(500, { error: 'Shadowfax did not answer properly. If you were booking, press again within three minutes.' });
  }
}

Deno.serve(handle);
