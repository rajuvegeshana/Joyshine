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
const on = () => !!(window.JOYSHINE.accounts?.google && CFG().url && CFG().anonKey);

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
  const m = u.user_metadata || {};
  return { id: u.id, email: u.email || '', name: m.full_name || m.name || '' };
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
  keep(null);
  if (t) fetch(`${base()}/auth/v1/logout?scope=local`, { method: 'POST', headers: head(t) }).catch(() => {});
}

/* Asks only for this customer's rows as well as relying on the rule,
   because the owner signed in here would otherwise see everyone's. */
async function orders() {
  const t = await token();
  if (!t) return null;
  const r = await fetch(`${base()}/rest/v1/orders?select=ref,created_at,status,channel,paid_at,items,totals,courier,tracking_no,tracking_url,history`
    + `&user_id=eq.${user().id}&order=created_at.desc&limit=100`, { headers: head(t), cache: 'no-store' });
  if (!r.ok) throw new Error('orders ' + r.status);
  return r.json();
}

return { on, user, signIn, finish, signOut, token, orders };
})();
