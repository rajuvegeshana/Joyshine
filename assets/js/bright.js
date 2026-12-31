/* ===========================================================
   BRIGHT — the home page that comes with the Bright look.

   A plain page where the movement is kept to a few big panels:
   sliding banners, a stage where the printer works, and a wall
   of drifting photos. It is only used while Bright is the shop's
   look, so choosing any other look in the panel brings the
   older home page back untouched.
   =========================================================== */
window.BRIGHT = (() => {
'use strict';

const CFG = window.JOYSHINE;
const still = matchMedia('(prefers-reduced-motion: reduce)');
const HOLD = 6000;          /* long enough to read a banner twice */

/* A festival may recolour the shop for a week. The layout follows the
   shop's own look, so the page does not rearrange itself each time. */
const on = () => (CFG.occasions?.forceTheme || CFG.defaultTheme) === 'bright' || document.documentElement.dataset.theme === 'bright';

const esc = s => window.V.esc(s);
const shown = () => window.PRODUCTS.filter(p => !p.hidden);
const pic = p => S.variantImages(p, {})[0] || p.photo || '';
const cost = p => (p.quote ? 0 : S.fromPrice(p) || p.price || 0);
const least = list => list.map(cost).filter(Boolean).sort((a, b) => a - b)[0];
const priceOf = p => (cost(p) ? `${S.fromPrice(p) ? 'From ' : ''}${S.money(cost(p))}` : 'Price on request');

const arrow = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d < 0 ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'}"/></svg>`;

/* ---------- sliding banners -------------------------------- */
const pile = list => `<div class="slide__pile" aria-hidden="true">${list.slice(0, 3).map(p =>
  `<i><img src="${esc(pic(p))}" alt="" decoding="async"></i>`).join('')}</div>`;

function slide({ cls, eyebrow, title, body, cta, href, list }) {
  return `<div class="slide slide--${cls}">
    <a class="launch__all" href="${esc(href)}" tabindex="-1" aria-hidden="true"></a>
    <div class="wrap slide__copy">
      <p class="slide__tag">${esc(eyebrow)}</p><h2>${esc(title)}</h2>
      <p class="lede">${esc(body)}</p>
      <a class="btn btn--pay" href="${esc(href)}">${esc(cta)}</a>
    </div>${pile(list)}</div>`;
}

function slides(launch) {
  const all = shown().filter(pic), tagged = t => all.filter(p => S.has(p, t));
  /* New Year has a banner of its own, so the gift one goes back to its usual words */
  const ny = window.NEWYEAR?.slide(), o = ny ? null : window.OCC_NOW, out = [ny, launch].filter(Boolean);
  const used = new Set([CFG.marketing?.launch?.product, ...(window.NEWYEAR?.shownInBanner() || [])]);
  const pick = list => { const got = list.filter(p => !used.has(p.id)).slice(0, 3); got.forEach(p => used.add(p.id)); return got; };

  const occ = o?.tag ? tagged(o.tag) : [];
  const gifts = pick(occ.length >= 3 ? occ : tagged('gift'));
  const ideas = pick(all.filter(p => p.cat === 'desk' || p.cat === 'kids'));
  if (ideas.length === 3) out.push(slide({ cls: 'make', eyebrow: 'Custom prints', title: 'Got an idea? We can print it.',
    body: 'Send a photo, an STL or a MakerWorld link, and we will quote it.', cta: 'Start a custom print', href: '#/custom', list: ideas }));
  if (gifts.length === 3) {
    const b = o?.banner || {}, tag = occ.length >= 3 ? o.tag : 'gift', from = least(tagged(tag));
    out.push(slide({ cls: 'gift', eyebrow: (occ.length >= 3 && (b.eyebrow || o.name)) || 'Gift ideas',
      title: (occ.length >= 3 && b.title) || 'Small gifts, made to order.',
      body: (occ.length >= 3 && b.note) || 'Printed after you order, in the colour you choose.',
      cta: from ? `Shop from ${S.money(from)}` : 'Shop gifts', href: `#/shop?tag=${encodeURIComponent(tag)}`, list: gifts }));
  }
  if (!out.length) return '';
  const many = out.length > 1;
  return `<section class="slides" aria-roledescription="carousel" aria-label="Featured">
    <div class="slides__track" ${many ? 'tabindex="0"' : ''}>${out.map((s, i) =>
      `<div class="slides__one" role="group" aria-roledescription="slide" aria-label="${i + 1} of ${out.length}">${s}</div>`).join('')}</div>
    ${many ? `<div class="slides__nav">
      <button type="button" class="slides__hold" data-hold aria-pressed="false" aria-label="Pause the banners"><i></i></button>
      <span class="slides__dots">${out.map((_, i) => `<button type="button" data-dot="${i}" aria-label="Banner ${i + 1}"></button>`).join('')}</span>
      <button type="button" class="round" data-step="-1" aria-label="Previous banner">${arrow(-1)}</button>
      <button type="button" class="round" data-step="1" aria-label="Next banner">${arrow(1)}</button>
    </div>` : ''}
  </section>`;
}

/* ---------- shelves, with a real photo and a real price ---- */
function shelves(cats) {
  if (!cats.length) return '';
  const seen = new Set();
  const tile = (c, i) => {
    const list = shown().filter(p => p.cat === c.id && pic(p)), from = least(list);
    const p = list.find(x => cost(x) && !seen.has(x.id)) || list[0];
    if (!p) return '';
    seen.add(p.id);
    return `<a class="shelf r" style="--d:${i * 45}ms" href="#/c/${esc(c.id)}">
      <span class="shelf__pic"><img src="${esc(pic(p))}" alt="" loading="lazy" decoding="async"></span>
      <b>${esc(c.name)}</b>${from ? `<span>From <strong class="num">${S.money(from)}</strong></span>` : '<span>Ask for a price</span>'}</a>`;
  };
  return `<section class="sheet" id="cats"><div class="wrap">
    <div class="mid"><h2 class="r">Shop by shelf</h2></div>
    <div class="shelves" style="--n:${cats.length}">${cats.map(tile).join('')}</div>
    <p class="mid"><a class="more r" href="#/shop">See everything ${arrow(1)}</a></p>
  </div></section>`;
}

/* ---------- the stage: whatever the 3D printer is making --- */
const pieces = () => (window.HERO3D?.pieces || []).map(id => S.byId(id)).filter(p => p && !p.hidden);

function stage(printer) {
  const list = pieces();
  if (!list.length) return '';
  const tape = '<span>Made to order</span><span>Fresh off the printer</span>'.repeat(6);
  return `<section class="wrap"><div class="fresh r">
    <div class="fresh__tape" aria-hidden="true"><div>${tape}${tape}</div></div>
    <div class="fresh__show">${printer}</div>
    <div class="fresh__side">
      <div class="fresh__sign"><i class="fresh__bulbs" aria-hidden="true"></i><h2>Fresh off the printer</h2></div>
      <div class="fresh__cards">${list.map((p, i) => `<div class="fresh__card${i ? '' : ' on'}" data-piece="${esc(p.id)}">
        ${pic(p) ? `<img src="${esc(pic(p))}" alt="" loading="lazy">` : ''}
        <div><b>${esc(p.name)}</b><span class="num">${priceOf(p)}</span></div>
        <a class="btn btn--pay" href="#/p/${esc(p.id)}">Shop now</a></div>`).join('')}</div>
      ${list.length > 1 ? `<div class="fresh__nav"><button type="button" class="round" data-turn="-1" aria-label="Previous piece">${arrow(-1)}</button>
        <button type="button" class="round" data-turn="1" aria-label="Next piece">${arrow(1)}</button></div>` : ''}
    </div>
  </div></section>`;
}

/* ---------- the dark panel ---------------------------------- */
function make() {
  const list = shown().filter(pic).slice(0, 16);
  if (list.length < 8) return '';
  const half = Math.ceil(list.length / 2);
  const row = l => { const s = l.map(p => `<img src="${esc(pic(p))}" alt="" loading="lazy" decoding="async">`).join(''); return `<div class="dream__row">${s}${s}</div>`; };
  return `<section class="dream">
    <div class="dream__wall" aria-hidden="true">${row(list.slice(0, half))}${row(list.slice(half))}</div>
    <div class="wrap dream__copy">
      <p class="dream__tag r">Custom prints</p>
      <h2>You think it,<br>we print it.</h2>
      <p class="lede r">A name, a photo, a part that broke. Tell us what you need and we will tell you what it costs.</p>
      <a class="btn btn--pay r" href="#/custom">Tell us your idea</a>
    </div></section>`;
}

function top({ launch, printer, cats, fresh = '' }) {
  return `${slides(launch)}
  ${fresh}
  <section class="wrap hello"><h1 class="r">Creative things for a brighter <em>everyday.</em></h1>
    <p class="r" style="--d:80ms"><span data-origin>${esc(CFG.brand.origin)}</span><span>Printed after you order</span><span>Dispatched in ${esc(CFG.legal?.dispatchDays || '2-4')} working days</span></p></section>
  ${shelves(cats)}
  ${stage(printer)}`;
}

/* ---------- wiring ------------------------------------------ */
let timer = 0, watch = null, onPrint = null;

function mount(view) {
  clearInterval(timer); watch?.disconnect();
  if (onPrint) { document.removeEventListener('joyshine:printing', onPrint); onPrint = null; }
  const box = view.querySelector('.slides'), show = view.querySelector('.fresh');
  if (box) wireSlides(box);
  if (show) wireStage(show);
}

function wireSlides(box) {
  const track = box.querySelector('.slides__track'), dots = [...box.querySelectorAll('[data-dot]')];
  if (!dots.length) return;
  const hold = box.querySelector('[data-hold]');
  let at = 0, held = still.matches, inView = true;
  const mark = () => {
    at = Math.min(dots.length - 1, Math.max(0, Math.round(track.scrollLeft / (track.clientWidth || 1))));
    dots.forEach((d, i) => d.toggleAttribute('aria-current', i === at));
  };
  const go = i => track.scrollTo({ left: ((i + dots.length) % dots.length) * track.clientWidth, behavior: still.matches ? 'auto' : 'smooth' });
  const setHold = v => { held = v; box.classList.toggle('is-held', v); hold.setAttribute('aria-pressed', String(v));
    hold.setAttribute('aria-label', v ? 'Play the banners' : 'Pause the banners'); };

  track.addEventListener('scroll', mark, { passive: true });
  /* someone who has chosen a banner wants to read it */
  box.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b === hold) return setHold(!held);
    setHold(true);
    go(b.dataset.dot !== undefined ? +b.dataset.dot : at + +b.dataset.step);
  });
  track.addEventListener('touchstart', () => setHold(true), { passive: true });
  track.addEventListener('keydown', e => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault(); setHold(true); go(at + (e.key === 'ArrowRight' ? 1 : -1));
  });
  watch = new IntersectionObserver(es => { inView = es[es.length - 1].isIntersecting; });
  watch.observe(box);
  setHold(held); mark();
  timer = setInterval(() => {
    if (!box.isConnected) return clearInterval(timer);
    if (held || !inView || document.hidden || box.matches(':hover') || box.contains(document.activeElement)) return;
    go(at + 1);
  }, HOLD);
}

function wireStage(show) {
  const cards = [...show.querySelectorAll('[data-piece]')];
  const face = id => cards.forEach(c => { const me = c.dataset.piece === id; c.classList.toggle('on', me); c.inert = !me; });
  face(cards[0].dataset.piece);
  onPrint = e => { if (cards.some(c => c.dataset.piece === e.detail)) face(e.detail); };
  document.addEventListener('joyshine:printing', onPrint);
  show.addEventListener('click', e => {
    const b = e.target.closest('[data-turn]'); if (!b) return;
    const i = cards.findIndex(c => c.classList.contains('on'));
    const id = cards[(i + +b.dataset.turn + cards.length) % cards.length].dataset.piece;
    face(id); window.HERO3D?.show(id);
  });
}

return { on, top, make, mount };
})();
