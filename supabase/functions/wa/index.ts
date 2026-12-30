// ===========================================================
// WA — signing in with WhatsApp.
//
// The customer writes first, so nothing is paid for a message:
//   1. the page asks to begin, and gets a one-time word
//   2. the customer sends us that word on WhatsApp
//   3. we answer with a six-digit code
//   4. they type it on the page that began it, and are signed in
//
// The code goes back to the phone, rather than signing in whoever
// holds the page the moment a word arrives. Otherwise somebody could
// begin a sign-in, talk a customer into sending the word, and walk
// into that customer's account.
//
// Set in Supabase, Edge Functions, Secrets. Never in a file:
//   WA_TOKEN         Meta: the system user's permanent token
//   WA_APP_SECRET    Meta: App settings, Basic, App secret
//   WA_VERIFY        a long random word, also typed into Meta's webhook page
//   WA_PHONE_ID      Meta: the phone number's id, not the number
//   WA_NUMBER        the number itself, digits only, with 91
//
// "Verify JWT" must be OFF: Meta and guests bring no token.
// ===========================================================

const env = (k: string) => Deno.env.get(k) || '';
const URL_ = () => env('SUPABASE_URL');
const GRAPH = 'https://graph.facebook.com/v27.0/';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'content-type, apikey, authorization',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
class Refuse extends Error {}

function serverKey() {
  try { const k = JSON.parse(env('SUPABASE_SECRET_KEYS')).default; if (k) return k; } catch { /* older projects */ }
  return env('SUPABASE_SERVICE_ROLE_KEY');
}
async function call(path: string, body?: unknown, prefer = '') {
  const key = serverKey();
  const headers: Record<string, string> = { apikey: key, 'Content-Type': 'application/json' };
  /* the sign-in service wants the key in both places; the database wants a secret key in one */
  if (!key.startsWith('sb_') || path.startsWith('auth/')) headers.Authorization = `Bearer ${key}`;
  if (prefer) headers.Prefer = prefer;
  const r = await fetch(`${URL_()}/${path}`, body === undefined ? { headers } : { method: 'POST', headers, body: JSON.stringify(body) });
  const t = await r.text();
  if (!r.ok) throw Object.assign(new Error(`${path.split('?')[0]} ${r.status}: ${t}`), { status: r.status });
  return t ? JSON.parse(t) : null;
}
const rpc = (name: string, body: unknown) => call('rest/v1/rpc/' + name, body);

const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map(n => n.toString(16).padStart(2, '0')).join('');
const hash = async (s: string) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
const ABC = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const word = (n: number) => [...crypto.getRandomValues(new Uint8Array(n))].map(x => ABC[x % 32]).join('');
const digits = () => String(crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000).padStart(6, '0');

/* crypto.subtle.verify compares in constant time; === would not */
async function signed(raw: string, header: string) {
  const sig = header.replace(/^sha256=/, '');
  if (!env('WA_APP_SECRET') || !/^[0-9a-f]{64}$/i.test(sig)) return false;
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(env('WA_APP_SECRET')), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
  return crypto.subtle.verify('HMAC', key, new Uint8Array(sig.match(/../g)!.map(h => parseInt(h, 16))), enc.encode(raw));
}

/* ---- the page ---------------------------------------------- */
async function begin(req: Request) {
  if (!env('WA_TOKEN') || !env('WA_NUMBER')) throw new Refuse('WhatsApp sign-in is not ready yet. Please use your email.');
  const w = word(8), secret = word(32);
  const ip = await hash((req.headers.get('x-forwarded-for') || '').split(',')[0].trim() + serverKey());
  const id = await rpc('wa_begin', { p_word: w, p_secret: await hash(secret), p_ip: ip });
  if (!id) throw new Refuse('Too many tries just now. Please wait ten minutes, or use your email.');
  return { id, secret, link: `https://wa.me/${env('WA_NUMBER')}?text=${encodeURIComponent(`Sign me in to Joyshine. ${w}`)}` };
}

const WHY: Record<string, string> = {
  gone: 'That took too long. Please start again.',
  tries: 'Too many wrong codes. Please start again.',
  waiting: 'Send the WhatsApp message first. The code comes back in that chat.',
  wrong: 'That code is wrong. Check the newest message from us.',
};

/* The address is made up at random and never written to. It cannot be
   worked out from a phone number, so nobody can take it beforehand. */
async function accountOf(uid: string, phone: string, name: string) {
  const find = async () => (await call(`rest/v1/wa_users?select=user_id&uid=eq.${encodeURIComponent(uid)}`))?.[0]?.user_id;
  let id = await find();
  if (!id) {
    const u = await call('auth/v1/admin/users', { email: `${word(24).toLowerCase()}@wa.joyshine.in`, email_confirm: true,
      app_metadata: { wa: phone || 'hidden' }, user_metadata: { name } });
    await call('rest/v1/wa_users?on_conflict=uid', { uid, user_id: u.id }, 'resolution=ignore-duplicates');
    id = await find();                 // two pages at once: both use whichever was first
  }
  return call('auth/v1/admin/users/' + id);
}

async function finish(b: any) {
  const id = String(b.id || ''), pin = String(b.code || '').replace(/\D/g, '');
  if (!/^[0-9a-f-]{36}$/.test(id) || !b.secret) throw new Refuse(WHY.gone);
  if (pin.length !== 6) throw new Refuse('Type the six digits from WhatsApp.');
  const got = await rpc('wa_check', { p_id: id, p_secret: await hash(String(b.secret)), p_pin: await hash(id + pin) });
  if (got.error) throw Object.assign(new Refuse(WHY[got.error] || WHY.gone), { over: ['gone', 'tries'].includes(got.error) });
  const u = await accountOf(got.uid, got.phone || '', got.name || '');
  const link = await call('auth/v1/admin/generate_link', { type: 'magiclink', email: u.email });
  const s = await call('auth/v1/verify', { type: 'magiclink', token_hash: link.hashed_token || link.properties?.hashed_token });
  if (!s?.access_token) throw new Error('no session came back');
  return { access_token: s.access_token, refresh_token: s.refresh_token, expires_in: s.expires_in, user: s.user };
}

/* ---- Meta --------------------------------------------------- */
async function heard(raw: string) {
  const e = JSON.parse(raw);
  for (const c of (e.entry || []).flatMap((x: any) => x.changes || [])) {
    const v = c.value || {};
    if (c.field !== 'messages' || String(v.metadata?.phone_number_id) !== env('WA_PHONE_ID')) continue;
    for (const m of v.messages || []) {
      /* every other message is a customer talking to the shop, and is left alone */
      const w = m.type === 'text' && /^\s*Sign me in to Joyshine\.\s+([2-9A-HJ-NP-Z]{8})\s*$/i.exec(m.text?.body || '')?.[1]?.toUpperCase();
      const uid = m.from_user_id || (m.from ? 'phone:' + m.from : '');
      if (!w || !uid) continue;
      const row = (await call(`rest/v1/wa_logins?select=id&word=eq.${w}`))?.[0];
      if (!row) continue;
      const pin = digits(), name = String(v.contacts?.[0]?.profile?.name || '');
      if (!await rpc('wa_heard', { p_word: w, p_uid: uid, p_phone: String(m.from || ''), p_name: name, p_pin: await hash(row.id + pin) })) continue;
      const r = await fetch(`${GRAPH}${env('WA_PHONE_ID')}/messages`, { method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env('WA_TOKEN')}` },
        body: JSON.stringify({ messaging_product: 'whatsapp', recipient_type: 'individual',
          ...(m.from ? { to: m.from } : { recipient: m.from_user_id }), type: 'text',
          text: { body: `${pin} is your Joyshine sign-in code. Type it on the page where you started. It works for 15 minutes.\n\nDo not give it to anyone. If somebody else asked you to send that message, ignore this.` } }) });
      if (!r.ok) console.error('reply not sent', r.status, await r.text());
    }
  }
  /* anything but 200 makes Meta send the same message again for days */
  return reply(200, { ok: true });
}

export async function handle(req: Request) {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (req.method === 'GET') {
    const q = new URL(req.url).searchParams, v = env('WA_VERIFY');
    return v && q.get('hub.mode') === 'subscribe' && q.get('hub.verify_token') === v
      ? new Response(q.get('hub.challenge') || '', { status: 200, headers: { 'Content-Type': 'text/plain' } }) : reply(403, { error: 'no' });
  }
  if (req.method !== 'POST') return reply(405, { error: 'POST only' });
  try {
    const raw = await req.text();
    if (raw.length > 500_000) return reply(413, { error: 'Too large' });
    const sig = req.headers.get('x-hub-signature-256');
    if (sig !== null) return await signed(raw, sig) ? await heard(raw) : reply(401, { error: 'bad signature' });
    let b: any;
    try { b = JSON.parse(raw); } catch { return reply(400, { error: 'Not understood' }); }
    if (b?.action === 'begin') return reply(200, await begin(req));
    if (b?.action === 'finish') return reply(200, await finish(b));
    return reply(400, { error: 'Not understood' });
  } catch (e) {
    if (e instanceof Refuse) return reply(409, { error: e.message, over: !!(e as any).over });
    console.error(e);          // seen in the function's logs, never by the customer
    return reply(500, { error: 'Something went wrong at our end. Please try again, or use your email.' });
  }
}

Deno.serve(handle);
