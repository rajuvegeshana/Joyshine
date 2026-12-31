/* ===========================================================
   CATALOGUE LOADER
   The shop prefers the database and falls back to the files.

   products.js and categories stay in the repo as the seed and
   the safety net: if Supabase is empty, slow or unreachable the
   shop still renders a full catalogue. The database only wins
   when it actually has rows.
   =========================================================== */
window.CATALOGUE = (() => {
'use strict';

const CFG = () => window.JOYSHINE.supabase || {};
const ready = () => !!(CFG().url && CFG().anonKey);
const base = () => CFG().url.replace(/\/+$/, '');
const head = () => ({ apikey: CFG().anonKey, Authorization: `Bearer ${CFG().anonKey}` });

let from = 'files';

async function get(path, ms = 3500) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    const r = await fetch(`${base()}/rest/v1/${path}`, { headers: head(), cache: 'no-store', signal: ctrl.signal });
    return r.ok ? await r.json() : null;
  } catch { return null; } finally { clearTimeout(t); }
}

/* Listings with AI stand-in photos in assets/img/products (<id>-1 white
   background, <id>-2 in a room). Adding photos to a product needs a
   signed-in owner, so instead the shop falls back to these files when a
   product has no photos of its own; any photo uploaded in the panel wins.
   The list is the ids in assets/img/products/tools/stand_in_prompts.json. */
const STAND_INS = new Set([
  'wave-lamp', 'wine-bottle-holder', 'bonsai-charging-dock',
  'car-garage-key-holder', 'fairy-door-shelf', 'leaf-vine-magnet',
  'hugging-couple-sculpture', 'monstera-coaster-set',
  'lantern-grow-light-vase', 'corner-staircase-decor', 'herb-planter-set',
  'banana-magnets', 'smart-table-lamp', 'garlic-night-lamp', 'pagoda-lamp',
  'organic-shade-lamp', 'vase-lamp', 'mandir-with-light',
  'dragon-flame-lamp', 'marble-run', 'cactus-roll-up-chess', 'forest-chess',
  'bamboo-travel-chess', 'book-four-in-a-row', 'bonsai-balance-game',
  'console-stand', 'house-key-holder', 'cactus-key-holder',
  'self-watering-planters', 'cloud-desk-planter', 'desk-vase-drip-tray',
  'propagation-stand', 'tree-bark-planter', 'mirror-bathroom-organiser',
  'modern-flower-vases', 'shelf-sitters', 'flexible-heart',
  'knitted-cactus-pots', 'heart-string-art', 'ice-cream-tub-holder',
  'fruit-bowls', 'pista-bowl', 'tree-trunk-dustbin', 'sharpener-dustbin',
  'cake-tissue-box', 'fruit-coasters', 'cactus-toothpick-holder',
  'bamboo-knife-block', 'wobble-penguins', 'led-tealight-holders',
  'deer-wall-lamp', 'bust-planter', 'spiral-wall-art', 'kids-name-sign',
  'cloud-piggy-bank', 'orchid-diffuser', 'macaw-wall-piece', 'JP001',
  'JP002', 'JP003', 'JP004', 'JP005', 'JT001', 'JT002', 'JT003', 'JT004',
  'JT005', 'JH002', 'JH003', 'JH004', 'JH005', 'JG001', 'JG002', 'JG003',
  'JG004', 'JG005', 'JL001', 'JL002', 'JL003', 'JL004', 'JL005'
]);

function standIn(p) {
  if (p.photo || p.productImages?.length || !STAND_INS.has(p.id)) return;
  p.productImages = [1, 2].map(n => `assets/img/products/${p.id}-${n}.jpg`);
  p.photo = p.productImages[0];
}

/* rebuild a product's drawn art from the shared library, and
   normalise old variant format into the new options shape */
function hydrate(p) {
  standIn(p);
  if (p.artKey && window.ART && window.ART[p.artKey]) p.art = window.ART[p.artKey];
  if (!p.art && window.ART) p.art = window.ART.upload;
  if (window.S?.normaliseProduct) window.S.normaliseProduct(p);
  return p;
}

async function load() {
  if (!ready()) return { from };

  const [cats, prods] = await Promise.all([
    get('categories?select=id,name,note,sort&order=sort.asc'),
    get('products?select=id,data,sort,hidden&order=sort.asc'),
  ]);

  if (Array.isArray(cats) && cats.length) {
    window.CATEGORIES = cats.map(c => ({ id: c.id, name: c.name, note: c.note || '' }));
  }

  /* reviews and sale counts are nice to have: never let them
     hold up the catalogue, and never let a failure show. */
  Promise.all([
    get('reviews?select=id,product_id,name,rating,title,body,verified,pinned,created_at&published=eq.true&order=created_at.desc&limit=400', 6000),
    get('product_sales?select=product_id,sold,orders', 6000),
  ]).then(([revs, sales]) => {
    window.REVIEWS = Array.isArray(revs) ? revs : [];
    window.SALES = {};
    if (Array.isArray(sales)) for (const s of sales) window.SALES[s.product_id] = s;
    document.dispatchEvent(new CustomEvent('joyshine:social'));
  }).catch(() => {});

  if (Array.isArray(prods) && prods.length) {
    window.PRODUCTS = prods
      .filter(r => !r.hidden)
      .map(r => hydrate({ ...r.data, id: r.id }));
    from = 'supabase';
  }
  return { from, counts: { products: window.PRODUCTS.length, categories: window.CATEGORIES.length } };
}

/* ---- a customer's file --------------------------------------
   Uploaded straight to a bucket of its own, so WhatsApp gets a
   link rather than "please attach it yourself". The bucket
   carries its own size and type limits (see
   supabase/schema-4-uploads.sql); if it is not set up, or the
   upload fails, the caller falls back to attaching by hand and
   nothing is lost.                                             */
const BUCKET = 'customer-uploads';

function uploadFile(file, onProgress) {
  return new Promise((resolve, reject) => {
    if (!ready()) return reject(new Error('not configured'));
    const ext = (file.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 8);
    const safe = file.name.replace(/[^\w.\- ]+/g, '').slice(-60) || 'file.' + ext;
    const key = `${new Date().toISOString().slice(0, 10)}/${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}-${safe}`;
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${base()}/storage/v1/object/${BUCKET}/${encodeURI(key)}`);
    xhr.setRequestHeader('apikey', CFG().anonKey);
    xhr.setRequestHeader('Authorization', 'Bearer ' + CFG().anonKey);
    xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream');
    xhr.upload.onprogress = e => { if (e.lengthComputable && onProgress) onProgress(e.loaded / e.total); };
    xhr.onload = () => xhr.status >= 200 && xhr.status < 300
      ? resolve(`${base()}/storage/v1/object/public/${BUCKET}/${encodeURI(key)}`)
      : reject(new Error('upload refused (' + xhr.status + ')'));
    xhr.onerror = () => reject(new Error('upload failed'));
    xhr.send(file);
  });
}

/* ---- the line-up -------------------------------------------
   The owner can say which products lead the shop, and in what
   order, either for every day or for one occasion. Reordering
   window.PRODUCTS here means every listing follows it — home
   rails, the shop grid, categories and search — with no
   special cases anywhere else.

   A product left out of the list is not removed; it simply
   follows the chosen ones, unless "only these" is set, in
   which case the rest is hidden from the listings. Direct
   links still work either way.                                */
function arrange(occ) {
  const own = window.JOYSHINE.lineup || {};
  const picks = (occ && occ.picks && occ.picks.length) ? occ.picks : (own.picks || []);
  const only  = (occ && occ.picks && occ.picks.length) ? !!occ.picksOnly : !!own.only;
  if (!picks.length) return;

  const rank = new Map(picks.map((id, i) => [id, i]));
  const chosen = [], rest = [];
  for (const p of window.PRODUCTS) (rank.has(p.id) ? chosen : rest).push(p);
  chosen.sort((a, b) => rank.get(a.id) - rank.get(b.id));

  if (only) for (const p of rest) p.hidden = true;
  window.PRODUCTS = chosen.concat(rest);
}

/* ---- writing an order or a request from the shop ----------
   Anyone may insert; nobody may read them back. Failing here
   must never block the customer, so every error is swallowed
   and the WhatsApp or Razorpay flow carries on regardless.

   Prefer must stay return=minimal. Asking for the row back makes
   Postgres check the read rule too, visitors have none, and the
   whole insert is refused — silently, because of the above.    */
const ref = p => p + '-' + Date.now().toString(36).toUpperCase().slice(-6);

async function post(table, row, token) {
  if (!ready()) return null;
  try {
    const r = await fetch(`${base()}/rest/v1/${table}`, {
      method: 'POST',
      headers: { ...head(), ...(token ? { Authorization: `Bearer ${token}` } : {}),
                 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: JSON.stringify(row),
    });
    return r.ok ? row : null;
  } catch { return null; }
}

/* a customer's review arrives unpublished — the database itself
   refuses anything else — and waits for the owner in the panel */
const logReview = r => post('reviews', { ...r, published: false, verified: false });

/* Signed in, the order goes on the customer's account. If that is
   refused it is still recorded, just without one: an order the owner
   never sees is worse than one the customer cannot track. */
async function logOrder(o) {
  const row = { ref: ref('JS'), ...o };
  const token = await window.ACCOUNT?.token();
  return (token && await post('orders', { ...row, user_id: window.ACCOUNT.user().id }, token)) || post('orders', row);
}

/* An order placed on the site has no WhatsApp message behind it, so
   this one does report failure. If the reply is lost on the way back
   the row may already be in: trying again with the same reference
   is then refused as a duplicate, which is how we know.

   `attempt` belongs to the form, and outlives one press of the button. */
async function placeOrder(o, attempt) {
  if (!ready()) return null;
  const token = await window.ACCOUNT?.token();
  const send = (row, t) => fetch(`${base()}/rest/v1/orders`, {
    method: 'POST', signal: AbortSignal.timeout(20000),
    headers: { ...head(), ...(t ? { Authorization: `Bearer ${t}` } : {}),
               'Content-Type': 'application/json', Prefer: 'return=minimal' },
    body: JSON.stringify(row),
  });
  attempt.ref ||= ref('JS');
  const row = { ref: attempt.ref, ...o };
  try {
    let tracked = !!token;
    let r = await send(token ? { ...row, user_id: window.ACCOUNT.user().id } : row, token);
    if (token && (r.status === 401 || r.status === 403)) { tracked = false; r = await send(row); }
    if (r.ok || (r.status === 409 && attempt.unsure)) return { ref: row.ref, tracked };
    if (r.status === 409) attempt.ref = '';     // someone else's number: take a new one next time
    return null;
  } catch { attempt.unsure = true; return null; }
}

const newRef = () => ref('CP');
const logRequest = q => post('requests', { ref: ref('CP'), ...q });

return { load, arrange, uploadFile, logOrder, placeOrder, logRequest, newRef, logReview, get source() { return from; } };
})();
