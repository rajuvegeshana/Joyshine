/* ===========================================================
   ACCOUNT — customers signing in to follow their orders.

   Kept apart from cloud.js on purpose. That file holds the
   owner's session for the panel; a customer's is stored under a
   different name, so neither can be mistaken for the other when
   the owner shops in their own browser. What a customer may
   read is decided by supabase/schema-10-accounts.sql, not here.
   =========================================================== */
window.ACCOUNT = (() => {
'use strict';

const CFG = () => window.JOYSHINE.supabase || {};
const base = () => CFG().url.replace(/\/+$/, '');
const by = way => !!(window.JOYSHINE.accounts?.[way] && CFG().url && CFG().anonKey);
const on = () => by('email') || by('google') || by('whatsapp');

const KEY = 'joyshine.account', PENDING = 'joyshine.account.pending';
let session = null;
try { session = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch {}

function keep(s) {
  /* expires_at is worked out here because a phone's clock can be wrong
     by hours, and only the difference matters */
  session = s && { access_token: s.access_token, refresh_token: s.refresh_token,
                   until: Date.now() + (s.expires_in || 3600) * 1000, user: s.user };
  try { session ? localStorage.setItem(KEY, JSON.stringify(session)) : localStorage.removeItem(KEY); } catch {}
}

const head = token => ({ apikey: CFG().anonKey, Authorization: `Bearer ${token || CFG().anonKey}`,
                         'Content-Type': 'application/json' });

const user = () => {
  const u = on() && session?.user; if (!u) return null;
  const m = u.user_metadata || {}, wa = u.app_metadata?.wa || '';
  /* a WhatsApp account has a made-up address that no letter reaches, so it is never shown or filled in */
  const phone = /^\d{10,15}$/.test(wa) ? wa : '', email = wa ? '' : u.email || '';
  return { id: u.id, email, phone, name: m.full_name || m.name || '',
           label: email || (phone ? '+' + phone.replace(/^91(\d{5})(\d{5})$/, '91 $1 $2') : 'WhatsApp') };
};

/* ---- Google ------------------------------------------------
   The PKCE flow, which hands back ?code= rather than putting the
   token itself in the address, where the hash router would take
   it for a page and the browser would keep it in its history. */
const b64 = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

async function signIn() {
  const verifier = b64(crypto.getRandomValues(new Uint8Array(48)));
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  sessionStorage.setItem(PENDING, JSON.stringify({ verifier, back: location.hash }));
  location.href = `${base()}/auth/v1/authorize?` + new URLSearchParams({
    provider: 'google', redirect_to: location.origin + location.pathname,
    code_challenge: b64(new Uint8Array(hash)), code_challenge_method: 's256',
  });
}

/* Runs once at boot, before the router looks at the address.
   Returns a sentence if signing in failed, otherwise ''. */
async function finish() {
  if (!on()) return '';
  const q = new URLSearchParams(location.search);
  let pending = null;
  try { pending = JSON.parse(sessionStorage.getItem(PENDING) || 'null'); } catch {}
  if (!pending || !(q.has('code') || q.has('error'))) return '';
  sessionStorage.removeItem(PENDING);
  history.replaceState(null, '', location.pathname + (pending.back || '#/account'));
  if (!q.has('code')) return 'Sign-in was cancelled';
  try {
    const r = await fetch(`${base()}/auth/v1/token?grant_type=pkce`, { method: 'POST', headers: head(),
      body: JSON.stringify({ auth_code: q.get('code'), code_verifier: pending.verifier }) });
    if (!r.ok) throw 0;
    keep(await r.json());
    return '';
  } catch { return 'Could not sign you in. Please try again.'; }
}

/* ---- A code by email ---------------------------------------
   No password to forget or leak. Both return a sentence if it
   went wrong, otherwise ''. Asking for a code answers the same
   way whether or not the address has an account, so the form
   cannot be used to find out who shops here. */
const post = (path, body) => fetch(`${base()}/auth/v1/${path}`, { method: 'POST', headers: head(), body: JSON.stringify(body) });

async function sendCode(email) {
  try {
    const r = await post('otp', { email, create_user: true });
    if (r.ok) return '';
    const code = (await r.json().catch(() => ({}))).error_code || '';
    if (r.status === 429) return 'Too many codes were asked for just now. Please wait a few minutes and try again.';
    if (code === 'email_address_invalid' || code === 'validation_failed') return 'That email address does not look right.';
    return 'We could not send a code just now. You can still order without signing in.';
  } catch { return 'Could not reach us. Check your connection and try again.'; }
}

async function useCode(email, code) {
  try {
    const r = await post('verify', { type: 'email', email, token: code });
    if (r.ok) { const s = await r.json(); if (s.access_token && s.user) { keep(s); return ''; } }
    if (r.status === 429) return 'Too many tries. Please wait a few minutes.';
    if (r.status >= 500) return 'Something went wrong at our end. Please try again.';
    return 'That code is wrong or has expired. Check the newest email from us.';
  } catch { return 'Could not reach us. Check your connection and try again.'; }
}

/* ---- WhatsApp ----------------------------------------------
   They send us a word, we answer with a code, they type it here.
   Phones often drop a page while another app is open, so what was
   begun is kept for this tab until it is used or too old. */
const WAP = 'joyshine.account.wa';
const waHold = v => { try { v ? sessionStorage.setItem(WAP, JSON.stringify(v)) : sessionStorage.removeItem(WAP); } catch {} };
function waPending() {
  try { const w = JSON.parse(sessionStorage.getItem(WAP) || 'null'); return w && by('whatsapp') && Date.now() - w.at < 9e5 ? w : null; } catch { return null; }
}
async function askWa(body) {
  try {
    const r = await fetch(`${base()}/functions/v1/wa`, { method: 'POST',
      headers: { apikey: CFG().anonKey, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const d = await r.json().catch(() => ({}));
    return r.ok ? d : { error: d.error || 'Something went wrong at our end. Please try again.', over: d.over };
  } catch { return { error: 'Could not reach us. Check your connection and try again.' }; }
}
async function waBegin() {
  const d = await askWa({ action: 'begin' });
  if (d.error) return d;
  const w = { id: d.id, secret: d.secret, link: d.link, at: Date.now() };
  waHold(w); return w;
}
async function waFinish(code) {
  const w = waPending(); if (!w) return { error: 'That took too long. Please start again.', over: true };
  const d = await askWa({ action: 'finish', id: w.id, secret: w.secret, code });
  if (d.error) { if (d.over) waHold(null); return d; }
  keep(d); waHold(null); return {};
}
const waForget = () => waHold(null);

/* A token that is good for the next minute, or '' for a guest. */
let renewing = null;
async function token() {
  if (!on() || !session) return '';
  if (session.until > Date.now() + 60000) return session.access_token;
  renewing = renewing || (async () => {
    try {
      const r = await fetch(`${base()}/auth/v1/token?grant_type=refresh_token`, { method: 'POST', headers: head(),
        body: JSON.stringify({ refresh_token: session.refresh_token }) });
      if (r.ok) keep(await r.json());
      else if (r.status < 500) keep(null);      // refused, rather than unreachable
    } catch {}
  })().finally(() => { renewing = null; });
  await renewing;
  return session && session.until > Date.now() ? session.access_token : '';
}

async function signOut() {
  const t = session?.access_token;
  keep(null); saved = null;
  if (t) fetch(`${base()}/auth/v1/logout?scope=local`, { method: 'POST', headers: head(t) }).catch(() => {});
}

/* Asks only for this customer's rows as well as relying on the rule,
   because the owner signed in here would otherwise see everyone's. */
async function orders() {
  const t = await token();
  if (!t) return null;
  /* `journey` and `eta` arrive with schema-14. Asking for them before that is an error. */
  const more = window.JOYSHINE.tracking?.courier || window.JOYSHINE.tracking?.guest ? ',journey,eta,customer->mode' : '';
  const r = await fetch(`${base()}/rest/v1/orders?select=ref,created_at,status,channel,paid_at,items,totals,courier,tracking_no,tracking_url,history${more}`
    + `&user_id=eq.${user().id}&order=created_at.desc&limit=100`, { headers: head(t), cache: 'no-store' });
  if (!r.ok) throw new Error('orders ' + r.status);
  return (await r.json()).map(o => ({ ...o, pickup: o.mode === 'Pickup' }));
}

/* ---- without an account ------------------------------------
   null when the pair does not match an order. The answer never says
   which half was wrong. */
async function find(ref, phone) {
  const r = await fetch(`${base()}/rest/v1/rpc/track_order`, { method: 'POST', headers: head(), cache: 'no-store',
    body: JSON.stringify({ p_ref: ref, p_phone: phone }) });
  if (!r.ok) throw new Error('track ' + r.status);
  return r.json();
}
/* Asks the courier for news. The server decides whether it is too soon. */
const poke = ref => fetch(`${base()}/functions/v1/${window.JOYSHINE.tracking?.courier === 'shadowfax' ? 'shadowfax' : 'ship'}`, { method: 'POST',
  headers: { apikey: CFG().anonKey, 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'poll', ref }) }).catch(() => {});

/* ---- name, mobile and saved addresses ----------------------
   Kept with the account rather than the browser, so they are there
   on the customer's next phone. Held here once read, because the
   order form asks for them every time it opens.
   Who may read a row is decided by schema-13-customers.sql; the mobile arrives with schema-15. */
let saved = null, savedFor = '';
const clean = row => ({ name: row?.name || user()?.name || '', phone: row?.phone || '',
                        addresses: Array.isArray(row?.addresses) ? row.addresses.slice(0, 2) : [] });

async function profile(fresh = false) {
  const t = await token();
  if (!t) return null;
  const id = user().id;
  if (!fresh && saved && savedFor === id) return saved;
  const r = await fetch(`${base()}/rest/v1/customers?select=name,phone,addresses&user_id=eq.${id}`,
    { headers: head(t), cache: 'no-store' });
  if (!r.ok) throw Object.assign(new Error('customers ' + r.status), { missing: r.status === 404 });
  saved = clean((await r.json())[0]); savedFor = id;
  return saved;
}

/* `change` is given the newest copy, so an address added on another
   phone a minute ago is not wiped out by an older page. */
async function saveProfile(change) {
  const now = await profile(true);
  if (!now) return null;
  const next = change({ name: now.name, phone: now.phone, addresses: [...now.addresses] });
  const r = await fetch(`${base()}/rest/v1/customers?on_conflict=user_id&select=name,phone,addresses`, { method: 'POST',
    headers: { ...head(await token()), Prefer: 'resolution=merge-duplicates,return=representation' },
    body: JSON.stringify({ user_id: user().id, name: next.name, phone: next.phone, addresses: next.addresses }) });
  if (!r.ok) throw new Error('customers ' + r.status);
  saved = clean((await r.json())[0]); savedFor = user().id;
  return saved;
}

return { on, by, user, signIn, sendCode, useCode, waBegin, waFinish, waPending, waForget, finish, signOut, token, orders, find, poke, profile, saveProfile };
})();
