// ===========================================================
// PAY — the only part of Joyshine that runs on a server.
//
// The browser says WHAT is being bought. This decides what it
// costs, from the catalogue, so nobody can pay 1 rupee for a
// 5,000 rupee order. It opens the Razorpay order, and records a
// sale only after checking Razorpay's own signature.
//
// Set in Supabase, Edge Functions, Secrets. Never in a file:
//   RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET
//
// It also takes payment for a link the owner made in the panel. That
// price comes from the pay_links table, never from the browser.
//
// "Verify JWT" must be OFF for this function: Razorpay's webhook
// and customers without an account both arrive with no token.
// The arithmetic must match totals() in assets/js/store.js. If the
// two ever differ, the checkout refuses rather than overcharging.
// ===========================================================

const env = (k: string) => Deno.env.get(k) || '';
const URL_ = () => env('SUPABASE_URL');

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'content-type, apikey, authorization',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

/* a sentence the customer can read, as opposed to a fault */
class Refuse extends Error { why: string; constructor(m: string, why = '') { super(m); this.why = why; } }

/* ---- database, with the server's own key ------------------ */
function serverKey() {
  try { const k = JSON.parse(env('SUPABASE_SECRET_KEYS')).default; if (k) return k; } catch { /* older projects */ }
  return env('SUPABASE_SERVICE_ROLE_KEY');
}
async function db(path: string, body?: unknown) {
  const key = serverKey();
  const headers: Record<string, string> = { apikey: key, 'Content-Type': 'application/json' };
  if (!key.startsWith('sb_')) headers.Authorization = `Bearer ${key}`;
  const r = await fetch(`${URL_()}/rest/v1/${path}`, body === undefined
    ? { headers } : { method: 'POST', headers, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(`database ${r.status}: ${await r.text()}`);
  const t = await r.text();
  return t ? JSON.parse(t) : null;
}

/* ---- Razorpay --------------------------------------------- */
async function rzp(path: string, body?: unknown) {
  const headers = { 'Content-Type': 'application/json',
    Authorization: 'Basic ' + btoa(`${env('RAZORPAY_KEY_ID')}:${env('RAZORPAY_KEY_SECRET')}`) };
  const r = await fetch('https://api.razorpay.com/v1/' + path, body === undefined
    ? { headers } : { method: 'POST', headers, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(`razorpay ${r.status}: ${await r.text()}`);
  return r.json();
}

/* crypto.subtle.verify compares in constant time; === would not */
async function signed(message: string, hex: string, secret: string) {
  if (!secret || !/^[0-9a-f]{64}$/i.test(hex || '')) return false;
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
  const sig = new Uint8Array(hex.match(/../g)!.map(h => parseInt(h, 16)));
  return crypto.subtle.verify('HMAC', key, sig, enc.encode(message));
}

/* ---- what it costs ---------------------------------------- */
const DEFAULTS = {
  shipping: {
    flat: 79, freeAbove: 999, byPin: true, slab: 2000, freeUpTo: 2000, box: { g: 500 },
    zones: [
      { pins: '560', first: 49, more: 15 },
      { pins: '515, 516, 561, 562, 563, 570, 571, 572, 573, 631, 632, 635, 636, 637, 643', first: 69, more: 25 },
      { pins: '17, 18, 19, 67, 68, 69, 737, 744, 78, 79', first: 99, more: 85 },
      { pins: '', first: 89, more: 50 },
    ],
  },
  tiers: [{ min: 1, max: 4, off: 0 }, { min: 5, max: 9, off: 5 }, { min: 10, max: 24, off: 10 },
          { min: 25, max: 49, off: 15 }, { min: 50, max: null, off: 20 }],
};

function optionsOf(p: any) {
  const v = p.variants || {};
  if (v.options) return v.options;
  /* listings saved before options were typed; see normaliseProduct() */
  return [['Colour', v.colour], ['Size', v.size], ['Material', v.material]]
    .filter(([, vals]) => Array.isArray(vals) && vals.length).map(([name, values]) => ({ name, values }));
}

function priceLine(p: any, it: any, tiers: any[]) {
  const qty = it.qty;
  if (!Number.isInteger(qty) || qty < 1 || qty > 999) throw new Refuse('One of the quantities does not look right.');
  const v = it.v && typeof it.v === 'object' ? it.v : {};
  const opts = optionsOf(p), labels: string[] = [];
  let delta = 0;
  for (const o of opts) {
    if (!o.values?.length) continue;
    /* an unknown choice would fall back to the base price, which may be the cheaper one */
    const val = o.values.find((x: any) => x.k === v[o.name]);
    if (!val) throw new Refuse(`Please choose the options for ${p.name} again.`);
    labels.push(val.label || val.k);
    delta += +val.delta || 0;
  }
  let entry: any = null, best = -1;
  for (const e of p.variantMatrix || []) {
    const keys = Object.keys(e.combo || {});
    if (keys.length && keys.length > best && keys.every(k => e.combo[k] === (v[k] || ''))) { entry = e; best = keys.length; }
  }
  if (entry?.status === 'out-of-stock') throw new Refuse(`${p.name} is out of stock in that option.`);
  const unit = Math.max(0, entry && entry.price != null ? +entry.price : (+p.price || 0) + delta);
  /* made only after the customer has seen the design, so never paid for from a cart */
  if (p.orderBy === 'design') throw new Refuse(`We show you the design of ${p.name} before you pay. Please send us your details from its page.`);
  if (!unit || p.quote) throw new Refuse(`${p.name} is priced on request. Please order it on WhatsApp.`);
  const tier = p.bulk ? tiers.find(t => qty >= t.min && (t.max === null || qty <= t.max)) : null;
  return { unit, qty, gross: unit * qty, net: Math.round(unit * qty * (1 - (tier?.off || 0) / 100)), variant: labels.join(' · ') };
}

function takeOff(o: any, sub: number, now = Date.now()) {
  if (!o || !o.active || (o.starts_at && now < +new Date(o.starts_at)) || (o.ends_at && now > +new Date(o.ends_at))
      || (o.max_uses != null && o.uses >= o.max_uses)) throw new Refuse('That discount code no longer works. Please remove it and try again.');
  if (sub < +o.min_spend) return 0;
  return Math.min(sub, o.kind === 'amount' ? +o.value : Math.round(sub * +o.value / 100));
}

/* zoneFor() and shipFor() in assets/js/store.js, line for line */
function zoneFor(zones: any[], pin: string) {
  let hit: any = null, len = -1;
  for (const z of zones || []) {
    const starts = String(z.pins || '').split(/[^0-9]+/).filter(Boolean);
    for (const s of starts.length ? starts : ['']) if (pin.startsWith(s) && s.length > len) { hit = z; len = s.length; }
  }
  return hit;
}
function shipFor(s: any, sub: number, grams: number, to: any) {
  const enough = sub >= +s.freeAbove;
  if (sub === 0 || to?.mode === 'Pickup') return 0;
  if (!s.byPin) return enough ? 0 : +s.flat;
  if (!/^[1-9]\d{5}$/.test(to?.pin || '')) throw new Refuse('Please enter your PIN code again, so we can work out the shipping.');
  const slab = +s.slab || 500, slabs = (over: number) => Math.max(0, Math.ceil(over / slab));
  const z = zoneFor(s.zones, to.pin), first = z ? +z.first || 0 : +s.flat, more = z ? +z.more || 0 : 0;
  if (!enough) return Math.round(first + slabs(grams - slab) * more);
  return +s.freeUpTo ? Math.round(slabs(grams - s.freeUpTo) * more) : 0;
}

function shippingOf(settings: any) {
  const own = settings?.shipping || {};
  return { ...DEFAULTS.shipping, ...own, box: { ...DEFAULTS.shipping.box, ...(own.box || {}) } };
}

export function priceOrder(items: any[], products: any[], settings: any, offer: any, wantsCode: boolean, to: any = {}) {
  if (!Array.isArray(items) || !items.length || items.length > 50) throw new Refuse('Your cart is empty.');
  const ship = shippingOf(settings);
  const tiers = settings?.bulk?.tiers || DEFAULTS.tiers;
  let sub = 0, saved = 0, count = 0, weighed = 0;
  const lines = items.map(it => {
    const row = products.find(r => r.id === it.id);
    if (!row || row.hidden || row.data?.hidden) throw new Refuse('Something in your cart is no longer for sale.');
    const p = row.data, l = priceLine(p, it, tiers);
    sub += l.net; saved += l.gross - l.net; count += l.qty; weighed += l.qty * (+p.pack?.g || 0);
    return { id: row.id, name: p.name, qty: l.qty, variant: l.variant, note: text(it.note, 500),
             options: plain(it.opts), unit: l.unit, total: l.net };
  });
  const off = wantsCode ? takeOff(offer, sub) : 0;
  const grams = Math.max(+ship.box.g || 0, weighed);
  const post = shipFor(ship, sub, grams, to);
  return { lines, totals: { sub, saved, ship: post, grand: sub - off + post, count, code: off ? offer.code : '', off, grams } };
}

/* ---- whatever the browser sent, cut to size ---------------- */
const text = (x: unknown, n = 200) => (typeof x === 'string' || typeof x === 'number' ? String(x).slice(0, n) : '');
function plain(o: any) {
  if (!o || typeof o !== 'object') return null;
  return Object.fromEntries(Object.entries(o).slice(0, 20).map(([k, v]) => [k.slice(0, 80), text(v, 500)]));
}
const WHO = ['name', 'phone', 'email', 'address', 'landmark', 'city', 'pin', 'state', 'mode', 'notes'];

async function whoIs(token: unknown) {
  if (typeof token !== 'string' || !token) return null;
  const r = await fetch(`${URL_()}/auth/v1/user`, { headers: { apikey: serverKey(), Authorization: `Bearer ${token}` } });
  return r.ok ? (await r.json()).id || null : null;
}

const newRef = () => 'JS-' + [...crypto.getRandomValues(new Uint8Array(8))].map(n => '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'[n % 32]).join('');
const openOrder = (ref: string, amount: number) => rzp('orders', { amount, currency: 'INR', receipt: ref, notes: { ref },
  payment: { capture: 'automatic', capture_options: { automatic_expiry_period: 12, manual_expiry_period: 7200, refund_speed: 'optimum' } } });

/* ---- what it does ------------------------------------------ */
async function create(b: any) {
  if (!env('RAZORPAY_KEY_ID') || !env('RAZORPAY_KEY_SECRET')) throw new Refuse('Online payment is not available yet. Please order on WhatsApp.');
  const customer = Object.fromEntries(WHO.map(k => [k, text(b.customer?.[k], 500)]));
  if (customer.name.length < 2 || customer.phone.replace(/\D/g, '').length < 10) throw new Refuse('We need a name and a mobile number.');

  const ids = [...new Set((Array.isArray(b.items) ? b.items : []).map((i: any) => String(i?.id || '')))].filter(id => /^[\w-]{1,80}$/.test(id as string));
  if (!ids.length) throw new Refuse('Your cart is empty.');
  const code = text(b.code, 60).trim().toUpperCase();
  const [products, settings, offers, user] = await Promise.all([
    db(`products?select=id,data,hidden&id=in.(${ids.join(',')})`),
    db('settings?select=data&id=eq.site'),
    code ? db(`offers?select=*&code=eq.${encodeURIComponent(code)}`) : [],
    whoIs(b.token),
  ]);
  const { lines, totals } = priceOrder(b.items, products, settings?.[0]?.data?.settings, offers?.[0], !!code, customer);
  if (Math.round(totals.grand * 100) !== Math.round(+b.expect * 100)) {
    throw new Refuse('A price changed while you were shopping. Please refresh the page and check your total.');
  }

  const amount = Math.round(totals.grand * 100), ref = newRef();
  const order = await openOrder(ref, amount);
  await db('checkouts', { rzp_order: order.id, ref, user_id: user, amount, items: lines, totals, customer });
  return { key: env('RAZORPAY_KEY_ID'), order_id: order.id, amount, ref };
}

/* ---- payment links ------------------------------------------ */
async function findLink(b: any) {
  const code = text(b.code, 60);
  const l = /^[A-Za-z0-9]{20,40}$/.test(code) ? (await db(`pay_links?select=*&code=eq.${code}`))?.[0] : null;
  if (!l) throw new Refuse('This payment link does not work. Please check that the whole link was copied, or ask us for a new one.', 'gone');
  const state = l.paid_ref ? 'paid' : l.cancelled_at ? 'off' : +new Date(l.expires_at) < Date.now() ? 'old' : 'open';
  return { l, state };
}
/* A link can be forwarded, so the name and number on it stay with the owner. */
async function link(b: any) {
  const { l, state } = await findLink(b);
  return state === 'open' ? { state, title: l.title, note: l.note, picture: l.picture, price: l.price, delivered: l.delivered, grams: l.grams }
    : { state, title: l.title };
}

const STOP: Record<string, string> = {
  paid: 'This has already been paid. You can see the order in your account.',
  off: 'This payment link was withdrawn. Please message us on WhatsApp.',
  old: 'This payment link has expired. Please message us and we will send a new one.',
};
async function linkPay(b: any) {
  if (!env('RAZORPAY_KEY_ID') || !env('RAZORPAY_KEY_SECRET')) throw new Refuse('Online payment is not available yet. Please message us on WhatsApp.');
  const { l, state } = await findLink(b);
  if (state !== 'open') throw new Refuse(STOP[state], state);
  const user = await whoIs(b.token);
  if (!user) throw new Refuse('Please sign in again, then pay.', 'signin');

  const customer = Object.fromEntries(WHO.map(k => [k, text(b.customer?.[k], 500)]));
  if (customer.name.length < 2 || customer.phone.replace(/\D/g, '').length < 10) throw new Refuse('We need a name and a mobile number.');
  if (customer.mode !== 'Pickup' && (!/^[1-9]\d{5}$/.test(customer.pin) || customer.address.trim().length < 5 || customer.city.trim().length < 2)) {
    throw new Refuse('Please check the delivery address.');
  }
  const [settings, before] = await Promise.all([
    db('settings?select=data&id=eq.site'),
    db(`checkouts?select=rzp_order,ref,user_id,amount,customer&link=eq.${l.code}&order=created_at.desc&limit=10`),
  ]);
  const s = shippingOf(settings?.[0]?.data?.settings), grams = Math.max(+s.box.g || 0, l.grams);
  const ship = l.delivered ? 0 : shipFor(s, l.price, grams, customer), grand = l.price + ship, amount = grand * 100;
  if (Math.round(+b.expect * 100) !== amount) throw new Refuse('The total has changed. Please refresh the page and check it.');

  /* Razorpay takes money for one of its orders only once. Handing the same
     one back when the customer tries again is what stops a second payment;
     asking about the others catches one we have not been told about yet. */
  const opened = await Promise.all((before || []).map((c: any) => rzp('orders/' + c.rzp_order).then((o: any) => ({ ...c, status: o.status }))));
  if (opened.some(c => c.status === 'paid')) throw new Refuse('We have received a payment for this and are confirming it. Please do not pay again.', 'paid');
  const same = opened.find(c => c.user_id === user && c.amount === amount && WHO.every(k => (c.customer?.[k] || '') === customer[k]));
  if (same) return { key: env('RAZORPAY_KEY_ID'), order_id: same.rzp_order, amount, ref: same.ref };

  const ref = newRef(), order = await openOrder(ref, amount);
  await db('checkouts', { rzp_order: order.id, ref, user_id: user, amount, link: l.code, customer,
    items: [{ id: l.product_id || 'custom', name: l.title, qty: 1, variant: '', note: l.note, options: null, unit: l.price, total: l.price }],
    totals: { sub: l.price, saved: 0, ship, grand, count: 1, code: '', off: 0, grams } });
  return { key: env('RAZORPAY_KEY_ID'), order_id: order.id, amount, ref };
}

async function verify(b: any) {
  const order = text(b.order_id), payment = text(b.payment_id);
  if (!/^order_\w+$/.test(order) || !/^pay_\w+$/.test(payment)
      || !await signed(`${order}|${payment}`, text(b.signature), env('RAZORPAY_KEY_SECRET'))) {
    return reply(400, { error: 'That payment could not be confirmed.' });
  }
  /* A signature proves the customer approved it, not that the money was
     taken. If capture is still pending the webhook records it later. */
  let p = await rzp('payments/' + payment);
  if (p.status === 'authorized') p = await rzp(`payments/${payment}/capture`, { amount: p.amount, currency: p.currency });
  if (p.order_id !== order || p.status !== 'captured') return reply(202, { pending: true });
  const ref = await db('rpc/settle_checkout', { p_order: order, p_payment: payment });
  return ref ? reply(200, { ref }) : reply(404, { error: 'That order was not found.' });
}

/* Covers the customer who pays and closes the tab before we hear back. */
async function webhook(raw: string, signature: string) {
  if (!await signed(raw, signature, env('RAZORPAY_WEBHOOK_SECRET'))) return reply(401, { error: 'bad signature' });
  const e = JSON.parse(raw), p = e.payload?.payment?.entity;
  if (['payment.captured', 'order.paid'].includes(e.event) && p?.status === 'captured' && p.order_id) {
    await db('rpc/settle_checkout', { p_order: p.order_id, p_payment: p.id });
  }
  return reply(200, { ok: true });
}

export async function handle(req: Request) {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (req.method !== 'POST') return reply(405, { error: 'POST only' });
  try {
    const raw = await req.text();
    if (raw.length > 100_000 && !req.headers.get('x-razorpay-signature')) return reply(413, { error: 'Too large' });
    const hook = req.headers.get('x-razorpay-signature');
    if (hook) return await webhook(raw, hook);
    let b: any;
    try { b = JSON.parse(raw); } catch { return reply(400, { error: 'Not understood' }); }
    if (b?.action === 'create') return reply(200, await create(b));
    if (b?.action === 'link') return reply(200, await link(b));
    if (b?.action === 'link_pay') return reply(200, await linkPay(b));
    if (b?.action === 'verify') return await verify(b);
    return reply(400, { error: 'Not understood' });
  } catch (e) {
    if (e instanceof Refuse) return reply(409, { error: e.message, ...(e.why ? { why: e.why } : {}) });
    console.error(e);          // seen in the function's logs, never by the customer
    return reply(500, { error: 'Something went wrong at our end. Please try again, or order on WhatsApp.' });
  }
}

Deno.serve(handle);
