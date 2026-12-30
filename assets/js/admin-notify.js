/* ===========================================================
   NOTIFICATIONS — what happened in the shop, newest first.

   Nothing extra is stored for this. The database already dates
   every status change (`history`, schema-10) and keeps every
   courier update (`journey`, schema-14), so the list is worked
   out from the orders themselves and cannot disagree with them.

   What has been read is remembered on this device only. The
   settings row would be the easy place to share it, but that row
   is readable by anyone.
   =========================================================== */
window.ADMINN = (() => {
'use strict';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;' }[c]));
const money = n => '₹' + Math.round(+n || 0).toLocaleString('en-IN');
let toast = () => {};

const CLOUD = () => window.CLOUD;
const inn = () => !!(CLOUD()?.ready() && CLOUD().signedIn());

const EVERY = 60000;      // how often an open panel looks again
const WEEK = 7 * 864e5;
const SEEN = 'joyshine.admin.seen';

let list = [], at = 0, busy = null, bad = '', filter = 'all', shown = 50;
let known = null;         // keys already met, so only real arrivals are announced
let seen = null;
try { seen = new Set(JSON.parse(localStorage.getItem(SEEN))); if (!localStorage.getItem(SEEN)) seen = null; } catch {}
const keep = () => { try { localStorage.setItem(SEEN, JSON.stringify([...seen].slice(-4000))); } catch {} };
const unread = () => list.filter(n => !seen?.has(n.key));

/* ---- turning rows into a list --------------------------- */
const MOVED = { new: 'Moved back to new', printing: 'Printing started', packed: 'Packed',
                shipped: 'Shipped', delivered: 'Delivered', cancelled: 'Cancelled' };
const KINDS = { image: 'a design upload', stl: 'a 3D file', link: 'a MakerWorld link', idea: 'an idea' };

function fromOrder(o) {
  const who = [o.name || 'No name', o.ref].filter(Boolean).join(' · ');
  const out = [], add = (key, type, title, sub, time) => time && out.push({ key, type, title, sub, at: time, tab: 'orders', id: o.id });
  const n = +o.count || 0;
  /* an online order is written down only once it is paid, so those two are one event */
  const paidLater = o.paid_at && new Date(o.paid_at) - new Date(o.created_at) > 120000;
  add('o:' + o.id, 'order', o.paid_at && !paidLater ? 'New order, paid' : 'New order',
    `${who} · ${n} item${n === 1 ? '' : 's'} · ${money(o.grand)}${o.paid_at ? '' : ' · not paid yet'}`, o.created_at);
  if (paidLater) add('p:' + o.id, 'update', 'Payment received', `${who} · ${money(o.grand)}`, o.paid_at);

  const trip = o.journey || [], arrived = trip.some(e => e.code === 'delivered');
  (o.history || []).forEach((h, i) => {
    if (!i || (h.status === 'delivered' && arrived)) return;
    add(`h:${o.id}:${i}`, h.status === 'cancelled' ? 'warn' : 'update', MOVED[h.status] || h.status, who, h.at);
  });
  trip.forEach(e => add(`j:${o.id}:${e.code}:${e.at}`, 'courier', e.say || 'Courier update', [who, e.place].filter(Boolean).join(' · '), e.at));
  return out;
}

async function fetchAll() {
  const rows = p => CLOUD().rows(p).then(r => r || []);
  /* Orders are the point of this, so their failure is shown. The other
     three are extras, and one of them failing must not hide an order. */
  const [orders, ships, asks, stars] = await Promise.all([
    rows('orders?select=id,ref,created_at,status,paid_at,history,journey,name:customer->>name,count:totals->count,grand:totals->grand&order=created_at.desc&limit=200'),
    rows('shipments?select=order_id,note,updated_at&note=not.is.null&order=updated_at.desc&limit=50').catch(() => []),
    rows('requests?select=id,ref,kind,created_at,name:customer->>name&order=created_at.desc&limit=100').catch(() => []),
    rows('reviews?select=id,name,rating,created_at&published=eq.false&order=created_at.desc&limit=100').catch(() => []),
  ]);
  const byId = Object.fromEntries(orders.map(o => [o.id, o]));
  return [
    ...orders.flatMap(fromOrder),
    ...ships.filter(s => s.note && byId[s.order_id] && !['delivered', 'cancelled'].includes(byId[s.order_id].status)).map(s => ({
      key: `n:${s.order_id}:${s.note.slice(0, 80)}`, type: 'warn', title: 'Courier booking needs a look',
      sub: [byId[s.order_id].name, byId[s.order_id].ref, s.note].filter(Boolean).join(' · '), at: s.updated_at, tab: 'orders', id: s.order_id })),
    ...asks.map(q => ({ key: 'q:' + q.id, type: 'ask', title: 'New custom print request',
      sub: [q.name || 'No name', q.ref, 'sent ' + (KINDS[q.kind] || q.kind)].filter(Boolean).join(' · '), at: q.created_at, tab: 'requests', id: q.id })),
    ...stars.map(v => ({ key: 'r:' + v.id, type: 'ask', title: 'New review waiting for you',
      sub: `${v.name || 'No name'} · ${+v.rating} star${+v.rating === 1 ? '' : 's'}`, at: v.created_at, tab: 'reviews', id: v.id })),
  ].sort((a, b) => new Date(b.at) - new Date(a.at));
}

function load() {
  if (!inn()) return Promise.resolve();
  busy ||= (async () => {
    try {
      const got = await fetchAll();
      if (!inn()) return;
      list = got; bad = '';
      /* the first time on a device, old news is not presented as new */
      if (!seen) { seen = new Set(list.filter(n => Date.now() - new Date(n.at) > WEEK).map(n => n.key)); keep(); }
      const fresh = known ? list.filter(n => !known.has(n.key) && !seen.has(n.key)) : [];
      known = new Set([...(known || []), ...list.map(n => n.key)]);
      if (fresh.length === 1) toast(`${fresh[0].title}: ${fresh[0].sub}`);
      else if (fresh.length) toast(`${fresh.length} new notifications`);
    } catch (e) { bad = e.message; }
    finally { at = Date.now(); busy = null; draw(); }
  })();
  return busy;
}

/* ---- drawing -------------------------------------------- */
const svg = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICON = {
  order: svg('<path d="M5 8h14l-1 12H6z"/><path d="M9 8a3 3 0 0 1 6 0"/>'),
  update: svg('<path d="M20 12a8 8 0 1 1-2.3-5.6"/><path d="M20 4v4h-4"/>'),
  courier: svg('<path d="M3 6h11v10H3zM14 10h4l3 3v3h-7z"/><circle cx="7" cy="18" r="1.8"/><circle cx="17" cy="18" r="1.8"/>'),
  warn: svg('<path d="M12 4 2.8 20h18.4z"/><path d="M12 10v4M12 17v.1"/>'),
  ask: svg('<path d="M21 12a8 8 0 0 1-8 8H7l-4 3 1-5.2A8 8 0 1 1 21 12z"/>'),
};
const hour = d => new Date(d).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
const dayOf = d => {
  const mid = x => new Date(x).setHours(0, 0, 0, 0), gap = Math.round((mid(Date.now()) - mid(d)) / 864e5);
  return gap === 0 ? 'Today' : gap === 1 ? 'Yesterday' : new Date(d).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
};
const row = (n, long) => {
  const isNew = !seen?.has(n.key);
  return `<li><button class="ad-nt${isNew ? ' ad-nt--new' : ''}" data-n="open" data-key="${esc(n.key)}">
    <span class="ad-nt__i ad-nt__i--${n.type}">${ICON[n.type]}</span>
    <span class="ad-nt__t"><b>${isNew ? '<span class="ad-sr">Unread: </span>' : ''}${esc(n.title)}</b><span>${esc(n.sub)}</span></span>
    <time datetime="${esc(n.at)}">${long ? `${dayOf(n.at)}, ` : ''}${hour(n.at)}</time></button></li>`;
};
const readAll = () => unread().length ? '<button class="ad-btn ad-btn--ghost ad-btn--sm" data-n="readall">Mark all as read</button>' : '';
const oops = () => bad ? `<p class="ad-err">Could not check for news: ${esc(bad)}</p>` : '';

function drawCard() {
  const box = $('#notifyCard'); if (!box) return;
  box.hidden = !inn(); if (!inn()) { box.innerHTML = ''; return; }
  const n = unread().length;
  box.innerHTML = `<h3>Notifications ${n ? `<span class="ad-pill ad-pill--need">${n} unread</span>` : ''}</h3>${oops()}
    ${list.length ? `<ul class="ad-nts">${list.slice(0, 5).map(x => row(x, true)).join('')}</ul>`
      : bad ? '' : `<p class="ad-empty">${at ? 'Nothing yet. New orders and updates will appear here.' : 'Checking…'}</p>`}
    ${list.length ? `<div class="ad-btns" style="margin-top:var(--space-3)"><button class="ad-btn ad-btn--ghost ad-btn--sm" data-n="all">See all notifications</button>${readAll()}</div>` : ''}`;
}

const FILTERS = { all: ['All', () => true], unread: ['Unread', n => !seen?.has(n.key)], order: ['New orders', n => n.type === 'order'],
                  update: ['Order updates', n => n.tab === 'orders' && n.type !== 'order'], ask: ['Requests and reviews', n => n.type === 'ask'] };
function drawPane() {
  const box = $('#pane-alerts'); if (!box) return;
  if (!inn()) { box.innerHTML = '<div class="ad-card"><p class="ad-empty">Sign in at the top to see your notifications.</p></div>'; return; }
  const hits = list.filter(FILTERS[filter][1]), days = new Map();
  hits.slice(0, shown).forEach(n => { const d = dayOf(n.at); days.set(d, [...(days.get(d) || []), n]); });
  box.innerHTML = `
    <div class="ad-head"><div><h2>Notifications</h2>
      <p>New orders, every change to an order, courier updates, print requests and reviews. This page checks
         again every minute while it is open. Press one to open it.</p></div>${readAll()}</div>
    <div class="ad-btns" role="group" aria-label="Show">${Object.entries(FILTERS).map(([k, [name, test]]) =>
      `<button class="ad-btn ad-btn--sm${k === filter ? ' ad-btn--primary' : ''}" data-n="filter" data-f="${k}" aria-pressed="${k === filter}">${name} ${list.filter(test).length}</button>`).join('')}</div>
    ${oops()}
    ${hits.length ? [...days].map(([d, ns]) => `<div class="ad-card"><h3>${esc(d)}</h3><ul class="ad-nts">${ns.map(n => row(n)).join('')}</ul></div>`).join('')
      : `<div class="ad-card"><p class="ad-empty">${!at ? 'Checking…' : filter === 'unread' ? 'You have read everything.' : 'Nothing here yet.'}</p></div>`}
    ${hits.length > shown ? '<div class="ad-btns"><button class="ad-btn ad-btn--sm" data-n="more">Show older</button></div>' : ''}`;
}

const TITLE = document.title;
function draw() {
  /* redrawing would drop the keyboard's place in the list */
  const was = document.activeElement?.closest?.('[data-n]'), home = was?.closest('#notifyCard, #pane-alerts')?.id;
  const n = inn() ? unread().length : 0;
  $$('[data-ncount]').forEach(el => { el.hidden = !n; el.textContent = n > 99 ? '99+' : n; });
  $('#btnBell')?.setAttribute('aria-label', n ? `Notifications, ${n} unread` : 'Notifications');
  document.title = n ? `(${n}) ${TITLE}` : TITLE;
  drawCard(); drawPane();
  if (home) $$(`#${home} [data-n="${was.dataset.n}"]`).find(b => b.dataset.key === was.dataset.key && b.dataset.f === was.dataset.f)?.focus({ preventScroll: true });
}

/* ---- acting --------------------------------------------- */
const read = keys => { seen ||= new Set(); keys.forEach(k => seen.add(k)); keep(); };

function open(n) {
  read([n.key]); draw();
  $(`.ad-tab[data-tab="${n.tab}"]`)?.click();
  /* the other pane loads its own rows first, so wait for the right one */
  const sel = `#pane-${n.tab} [${{ orders: 'data-oid', requests: 'data-qid', reviews: 'data-rid' }[n.tab]}="${CSS.escape(n.id)}"]`;
  let tries = 0;
  const find = () => {
    const el = $(sel);
    if (el) { if (n.tab !== 'reviews') el.classList.add('open'); el.scrollIntoView({ block: 'center' }); }
    else if (++tries < 50) setTimeout(find, 150);
  };
  setTimeout(find, 150);
}

function wire(t) {
  const el = t.closest('[data-n]'); if (!el) return false;
  const act = el.dataset.n;
  if (act === 'open') { const n = list.find(x => x.key === el.dataset.key); if (n) open(n); }
  if (act === 'all') $('.ad-tab[data-tab="alerts"]')?.click();
  if (act === 'readall') { read(list.map(n => n.key)); draw(); }
  if (act === 'filter') { filter = el.dataset.f; shown = 50; draw(); }
  if (act === 'more') { shown += 50; draw(); }
  return true;
}

/* A change the owner has just made is not news to them. `rows` is what the
   database sent back, so this uses its own record of the change. */
function mine(rows) {
  const o = rows?.[0]; if (!o?.history) return;
  const keys = o.history.map((_, i) => `h:${o.id}:${i}`);
  read(keys); known && keys.forEach(k => known.add(k));
  load();
}

function refresh() {
  if (!inn()) { list = []; at = 0; bad = ''; known = null; }
  draw();
  if (inn() && Date.now() - at > 20000) load();
}

setInterval(() => { if (!document.hidden) load(); }, EVERY);
document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - at > 20000) load(); });

return { refresh, load, wire, mine, setToast: fn => { toast = fn; } };
})();
