/* ===========================================================
   APP — router, interactions, WhatsApp + Razorpay handoff.
   =========================================================== */
(() => {
'use strict';

const CFG = window.JOYSHINE;
const { I, esc } = window.V;
const $  = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const money = n => S.money(n);

/* ===== THEME ============================================== */
const THEMES = {
  bright: 'Bright', clay: 'Clay', retro: 'Retro', future: 'Futuristic',
  halloween: 'Halloween', diwali: 'Diwali', holi: 'Holi',
  christmas: 'Christmas', newyear: 'New Year', navratri: 'Navratri',
  ganesh: 'Ganesh', krishna: 'Krishna', tiranga: 'Tiranga',
};

/* a visitor picking a swatch: remembered, and tied to whichever
   occasion is running so the next festival can still re-skin them */
function setTheme(name, say) {
  if (!THEMES[name]) name = CFG.defaultTheme;
  paintTheme(name);
  S.write(S.K.theme, name);
  try { localStorage.setItem('joyshine.themeOcc', window.OCC_NOW ? window.OCC_NOW.id : ''); } catch {}
  if (say) toast(`${THEMES[name]} look loaded`);
}

function paintTheme(name) {
  document.documentElement.dataset.theme = name;
  document.documentElement.dataset.occ = window.OCC_NOW?.id || '';
  document.documentElement.classList.toggle('is-bright', !!window.BRIGHT?.on());
  window.KIT?.apply(name);
  window.SKIN?.cursors();   /* a look may bring its own pointer */
  $$('.themer button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.set === name)));
}

/* route lock > admin override > today's occasion > default.
   The shop has no theme picker any more: the look is the owner's
   decision, set in the control panel. */
function applyTheme(lock) {
  document.body.classList.toggle('theme-locked', !!lock);
  paintTheme(window.SETTINGS.theme(lock, window.OCC_NOW));
}

/* ===== TOASTS ============================================= */
function toast(msg, icon, ms = 4000) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.innerHTML = (icon || I.check) + '<span>' + esc(msg) + '</span>';
  $('#toasts').appendChild(el);
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 320); }, ms);
}
function confetti() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const cols = ['--brand', '--accent', '--art-1', '--art-3', '--wa'];
  for (let i = 0; i < 26; i++) {
    const d = document.createElement('i'); d.className = 'burst';
    const s = 6 + Math.random() * 8;
    d.style.cssText = `width:${s}px;height:${s}px;left:50%;top:38%;background:var(${cols[i % cols.length]});border-radius:${Math.random() > .5 ? '50%' : '2px'}`;
    document.body.appendChild(d);
    const a = Math.random() * Math.PI * 2, r = 120 + Math.random() * 260;
    d.animate([{ transform: 'translate(-50%,-50%) scale(.4)', opacity: 1 },
      { transform: `translate(${Math.cos(a) * r - 50}%, ${Math.sin(a) * r + 240}%) rotate(${Math.random() * 720 - 360}deg)`, opacity: 0 }],
      { duration: 1100 + Math.random() * 700, easing: 'cubic-bezier(.2,.7,.3,1)' }).onfinish = () => d.remove();
  }
}

/* ===== MOTION ============================================= */
let io;
function reveals(root) {
  io = io || new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  }), { rootMargin: '0px 0px -6% 0px', threshold: .05 });
  $$('.r', root || document).forEach(el => io.observe(el));
}
function sparkles() {
  const box = $('#sparkles'); if (!box) return;
  box.innerHTML = Array.from({ length: 16 }, () => {
    const s = 4 + Math.random() * 8;
    return `<i style="left:${Math.random() * 100}%;top:${Math.random() * 100}%;width:${s}px;height:${s}px;animation-delay:${Math.random() * 4.5}s"></i>`;
  }).join('');
}

/* ===== ROUTER ============================================= */
function parse() {
  const raw = location.hash.replace(/^#/, '') || '/';
  const [path, qs] = raw.split('?');
  const q = Object.fromEntries(new URLSearchParams(qs || ''));
  const seg = path.split('/').filter(Boolean);
  return { path, seg, q };
}

let pdp = null;   // product page state

function render() {
  const { seg, q } = parse();
  const view = $('#view');
  /* the homepage wears the SEO title; inner pages prefix their own */
  let html, title = CFG.seo?.title || CFG.brand.name;
  closeLightbox();
  pdp = null;

  /* the engineering line wears its own look, whatever else is on */
  applyTheme(seg[0] === 'engineering' && CFG.engineering.active && CFG.engineering.ownLook
    ? CFG.engineering.theme : null);

  switch (seg[0]) {
    case undefined:  html = V.home(); break;
    case 'shop':     html = V.shop(q); title = 'Shop · ' + title; break;
    case 'c':        html = V.shop({ ...q, cat: seg[1] }); title = S.catName(seg[1]) + ' · ' + title; break;
    case 'p': {
      const p = S.byId(seg[1]);
      if (p) { pdp = { p, v: S.defaults(p), qty: 1, note: '' }; S.sawProduct(p.id);
               window.CUSTOM.reset(); title = p.name + ' · ' + title; }
      html = p ? V.product(seg[1], pdp?.v) : V.missingProduct(); break;
    }
    case 'search':   html = V.searchPage(q.q || ''); title = 'Search · ' + title; break;
    case 'custom':   html = V.custom(q); title = 'Custom print · ' + title; break;
    case 'wishlist': html = V.wishlist(); title = 'Wishlist · ' + title; break;
    case 'engineering':
      html = V.engineering();
      title = CFG.engineering.name + ' · ' + CFG.brand.name; break;
    case 'pay':      html = V.payPage(payLink?.code === seg[1] ? payLink : null, window.ACCOUNT.user());
                     title = 'Pay for your order · ' + CFG.brand.name; break;
    case 'account':  if (!window.ACCOUNT.on()) { html = V.notFound(); break; }
                     html = V.account(sign); title = 'Your profile · ' + title; break;
    case 'track':    if (!CFG.tracking?.guest) { html = V.notFound(); break; }
                     html = V.track(q); title = 'Track an order · ' + title; break;
    case 'faq':      html = V.faq(); title = 'FAQ · ' + title; break;
    case 'privacy':  html = LEGAL.privacy();  title = 'Privacy · ' + CFG.brand.name; break;
    case 'terms':    html = LEGAL.terms();    title = 'Terms · ' + CFG.brand.name; break;
    case 'refunds':  html = LEGAL.refunds();  title = 'Refunds · ' + CFG.brand.name; break;
    case 'shipping': html = LEGAL.shipping(); title = 'Shipping · ' + CFG.brand.name; break;
    case 'contact':  html = LEGAL.contact();  title = 'Contact · ' + CFG.brand.name; break;
    case 'about':    html = V.about(); title = 'About · ' + title; break;
    case 'gone':     html = V.errorPage('notFound', q.from
                       ? `<p class="quiet oops__from">Nothing lives at <code>${esc(q.from)}</code>.</p>` : '');
                     title = 'Not found · ' + title; break;
    default:         html = V.notFound();
  }

  view.innerHTML = html;
  /* a dead end is not a place to browse a sitemap: the page offers its
     own way out, and the footer only repeats it at twice the length */
  document.body.classList.toggle('no-foot', !!view.querySelector('.oops'));
  document.title = title;
  window.KIT?.apply(document.documentElement.dataset.theme);
  window.SKIN?.apply(view);
  window.HERO3D?.mount(view);
  window.BRIGHT?.mount(view);
  fillBrand(view);
  reveals(view); sparkles();
  const track = $('#stripTrack'); if (track) track.innerHTML += track.innerHTML;
  if (seg[0] === 'custom') setupCustom(q);
  if (seg[0] === 'pay') readLink(seg[1] || '');
  const who = $('#d_name') && S.read(S.K.buyer, null);
  if (who) { $('#d_name').value = who.name || ''; $('#d_phone').value = who.phone || ''; }
  watching = null;
  if ($('#acOrders')) { paintOrders(); youEdit = ''; paintYou(); }
  if ($('#trackForm')) $(q.o ? '#t_phone' : '#t_ref').focus({ preventScroll: true });
  if (pdp) syncPdp();
  markNav();
  GA.page(parse().path, title);
  if (pdp) GA.event('view_item', { currency: CFG.currency, value: S.unitPrice(pdp.p, pdp.v),
                                   items: [GA.item(pdp.p, 1, S.variantText(pdp.p, pdp.v))] });
  scrollTo({ top: 0, behavior: 'instant' });
  startRailAutoScroll(view);
}

/* auto-scroll product rails on the home page.
   Pauses while the user hovers or focuses a card, resumes after.
   Uses requestAnimationFrame with a visibility fallback so it
   never fires wastefully in a background tab. */
function startRailAutoScroll(view) {
  const SPEED = 0.6;           // px per animation frame (~36px/s at 60fps)
  const PAUSE_AFTER_USER = 4000; // ms before resuming after user swipe

  const rails = [...view.querySelectorAll('.rail')];
  if (!rails.length) return;

  const timers = new Map();

  rails.forEach(rail => {
    const track = rail.querySelector('.rail__track');
    if (!track) return;

    let paused = false, rafId = null;

    function step() {
      if (!paused && document.visibilityState !== 'hidden') {
        const max = track.scrollWidth - rail.clientWidth;
        if (max > 0) {
          rail.scrollLeft += SPEED;
          if (rail.scrollLeft >= max) rail.scrollLeft = 0;
        }
      }
      rafId = requestAnimationFrame(step);
    }

    function pause() {
      paused = true;
      clearTimeout(timers.get(rail));
    }
    function resume() {
      clearTimeout(timers.get(rail));
      timers.set(rail, setTimeout(() => { paused = false; }, PAUSE_AFTER_USER));
    }

    rail.addEventListener('mouseenter', pause);
    rail.addEventListener('mouseleave', resume);
    rail.addEventListener('focusin', pause);
    rail.addEventListener('focusout', resume);
    rail.addEventListener('touchstart', pause, { passive: true });
    rail.addEventListener('touchend', resume, { passive: true });
    /* if the user scrolls the rail manually, give them time before resuming */
    rail.addEventListener('scroll', () => {
      clearTimeout(timers.get(rail));
      timers.set(rail, setTimeout(() => { paused = false; }, PAUSE_AFTER_USER));
    }, { passive: true });

    /* stop on reduced-motion preference */
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    rafId = requestAnimationFrame(step);

    /* clean up when the view is replaced (next hashchange) */
    addEventListener('hashchange', () => {
      cancelAnimationFrame(rafId);
      clearTimeout(timers.get(rail));
    }, { once: true });
  });
}

/* the policy links only appear once the pages are actually complete */
function showLegalLinks() {
  const ok = CFG.legal?.published && window.LEGAL.ready();
  const box = $('#legalLinks');
  if (box) box.hidden = !ok;
}

function applySeo() {
  const s = CFG.seo || {};
  if (s.title) document.title = s.title;
  const set = (sel, attr, val) => { if (!val) return; const el = $(sel); if (el) el.setAttribute(attr, val); };
  set('meta[name="description"]', 'content', s.description);
  set('meta[property="og:title"]', 'content', s.title);
  set('meta[property="og:description"]', 'content', s.description);
  if (s.keywords) {
    let m = $('meta[name="keywords"]');
    if (!m) { m = document.createElement('meta'); m.name = 'keywords'; document.head.appendChild(m); }
    m.content = s.keywords;
  }
  if (s.ogImage) {
    let m = $('meta[property="og:image"]');
    if (!m) { m = document.createElement('meta'); m.setAttribute('property', 'og:image'); document.head.appendChild(m); }
    m.content = s.ogImage;
  }
}

function fillBrand(root = document) {
  $$('[data-brand]', root).forEach(el => el.textContent = CFG.brand.name);
  $$('[data-year]', root).forEach(el => el.textContent = new Date().getFullYear());
  $$('[data-origin]', root).forEach(el => el.textContent = CFG.brand.origin);
  $$('[data-freeabove]', root).forEach(el => el.textContent = money(CFG.shipping.freeAbove));
  $$('[data-instagram]', root).forEach(el => el.href = CFG.brand.instagram);
  $$('[data-email]', root).forEach(el => { el.href = 'mailto:' + CFG.brand.email; el.textContent = CFG.brand.email; });
  const pretty = '+' + CFG.whatsapp.number.replace(/^(\d{2})(\d{5})(\d+)$/, '$1 $2 $3');
  ['#waNumber', '#waNumber2', '#waNumber3'].forEach(s => { const e = $(s, root) || $(s); if (e) e.textContent = pretty; });
  const by = $('#payBy'); if (by) by.hidden = !S.canPay();
  $$('[data-instahref]', root).forEach(el => el.href = CFG.brand.instagram);
  $$('[data-mailhref]', root).forEach(el => el.href = 'mailto:' + CFG.brand.email);
  const fw = $('#footWa'); if (fw) { fw.href = 'https://wa.me/' + CFG.whatsapp.number; fw.innerHTML = I.wa; }
  const call = $('#waCall'); if (call) call.href = 'tel:+' + CFG.whatsapp.number;
}

function markNav() {
  const p = parse().path;
  $$('[data-nav]').forEach(a => {
    const href = a.getAttribute('href').replace(/^#/, '').split('?')[0];
    a.classList.toggle('on', href === p || (href !== '/' && p.startsWith(href)));
  });
}

/* ===== PRODUCT PAGE ======================================= */
function syncPdp() {
  if (!pdp) return;
  const { p, v, qty } = pdp;
  const unit = S.unitPrice(p, v);
  const off = p.bulk ? S.bulkOff(qty) : 0;
  const hex = S.colourHex(p, v);
  const vp = S.variantPrice(p, v);
  const imgs = S.variantImages(p, v);
  const status = S.variantStatus ? S.variantStatus(p, v) : 'available';
  const pt = S.variantProcessingTime ? S.variantProcessingTime(p, v) : null;
  const oos = status === 'out-of-stock';

  /* price */
  const price = $('#pdpPrice');
  if (price) price.textContent = money(off ? Math.round(unit * (1 - off / 100)) : unit);

  /* was / discount */
  const wasEl = $('#pdpWas'), offEl = $('#pdpOff');
  if (wasEl) { wasEl.hidden = !vp.was; if (vp.was) wasEl.textContent = money(vp.was); }
  if (offEl) {
    offEl.hidden = !(vp.was && vp.price);
    if (vp.was && vp.price) offEl.textContent = Math.round((1 - vp.price / vp.was) * 100) + '% off';
  }

  /* gallery — rebuild thumbnails when image set changes */
  const stage = $('#pdpStage');
  if (stage && imgs.length) {
    const mainImg = stage.querySelector('#pdpMainImg');
    if (mainImg) { if (mainImg.src !== imgs[0] && !mainImg.src.endsWith(imgs[0])) mainImg.src = imgs[0]; }
    else {
      /* first time images arrive (was SVG before) */
      const svg = stage.querySelector('svg');
      if (svg) {
        const el = document.createElement('img');
        el.id = 'pdpMainImg'; el.alt = p.name + ', open full screen'; el.tabIndex = 0; el.loading = 'eager'; el.src = imgs[0];
        svg.replaceWith(el);
      }
    }
    /* rebuild or update thumbnail row */
    let thumbRow = $('#pdpThumbs');
    if (!thumbRow && imgs.length > 1) {
      thumbRow = document.createElement('div');
      thumbRow.className = 'pdp__thumbrow'; thumbRow.id = 'pdpThumbs';
      stage.closest('.pdp__media')?.appendChild(thumbRow);
    }
    if (thumbRow) {
      thumbRow.hidden = imgs.length <= 1;
      thumbRow.innerHTML = imgs.map((url, i) =>
        `<button class="thumb${i === 0 ? ' on' : ''}" data-gi="${i}" aria-label="Image ${i+1}">
          <img src="${url.replace(/"/g,'&quot;')}" alt="" loading="lazy"></button>`).join('');
    }
  } else if (stage && !imgs.length) {
    /* recolour SVG if no photos */
    const svg = stage.querySelector('svg');
    if (svg && hex) svg.style.setProperty('--art-1', hex);
  }

  /* swipe on the stage to advance images */
  if (stage && !stage.dataset.swipeWired) {
    stage.dataset.swipeWired = '1';
    onSwipe(stage, dir => pdpGo(pdpIndex() + dir));
    /* the hover zoom grows from wherever the pointer is, so it magnifies
       the part being looked at rather than always the middle */
    stage.addEventListener('pointermove', e => {
      const m = $('#pdpMainImg');
      if (e.pointerType !== 'mouse' || !m) return;
      const r = stage.getBoundingClientRect();
      m.style.transformOrigin = `${((e.clientX - r.left) / r.width * 100).toFixed(1)}% ${((e.clientY - r.top) / r.height * 100).toFixed(1)}%`;
    });
  }

  /* processing time */
  const ptEl = $('#pdpProcTime');
  if (ptEl) {
    if (pt && status !== 'made-to-order') { ptEl.hidden = false; ptEl.textContent = 'Ships in ' + pt; }
    else ptEl.hidden = true;
  }

  /* out-of-stock button states */
  const buyBtn = $('#pdpBuy'), addBtn = $('#pdpAdd');
  if (buyBtn) buyBtn.disabled = oos;
  if (addBtn) addBtn.disabled = oos;

  $('#pdpQty') && ($('#pdpQty').textContent = qty);
  const bulk = $('#pdpBulk');
  if (bulk) bulk.textContent = off ? `${off}% bulk discount applied · ${money(Math.round(unit * qty * (1 - off / 100)))} total`
    : (p.bulk && qty < 5 ? `Buy 5 or more for ${CFG.bulk.tiers[1].off}% off` : '');
  $$('[data-v]').forEach(b => b.classList.toggle('on', v[b.dataset.v] === b.dataset.val));
  const now = $('.sel__now');
  if (now) now.innerHTML = V.selNow(p, v);
}

/* ===== PDP gallery: one place that knows which photo is showing ===== */
const pdpImgs = () => (pdp ? S.variantImages(pdp.p, pdp.v) : []);
function pdpIndex() {
  const i = $$('#pdpThumbs .thumb').findIndex(b => b.classList.contains('on'));
  return i < 0 ? 0 : i;
}
function pdpGo(idx) {
  const list = pdpImgs();
  if (!list.length) return;
  idx = (idx + list.length) % list.length;
  const m = $('#pdpMainImg');
  if (m) m.src = list[idx];
  $$('#pdpThumbs .thumb').forEach((b, i) => b.classList.toggle('on', i === idx));
  const lb = $('.lb');
  if (lb) { $('.lb__img', lb).src = list[idx]; const c = $('.lb__count', lb); if (c) c.textContent = `${idx + 1} / ${list.length}`; }
}
function onSwipe(el, go) {
  let x0 = 0, y0 = 0;
  el.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
  el.addEventListener('touchend', e => {
    const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
    if (Math.abs(dx) < 30 || Math.abs(dx) < Math.abs(dy)) return; /* too short or mostly vertical */
    go(dx < 0 ? 1 : -1);
  }, { passive: true });
}

let lbReturn = null;
function openLightbox() {
  const list = pdpImgs();
  if (!list.length || $('.lb')) return;
  const i = pdpIndex(), many = list.length > 1;
  const el = document.createElement('div');
  el.className = 'lb';
  el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', 'Photos of ' + pdp.p.name);
  el.innerHTML = `<img class="lb__img" src="${esc(list[i])}" alt="${esc(pdp.p.name)}">
    <button class="lb__btn lb__x" data-lb="close" aria-label="Close">${I.x}</button>
    ${many ? `<button class="lb__btn lb__prev" data-lb="-1" aria-label="Previous photo">&lsaquo;</button>
      <button class="lb__btn lb__next" data-lb="1" aria-label="Next photo">&rsaquo;</button>
      <span class="lb__count">${i + 1} / ${list.length}</span>` : ''}`;
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-lb]');
    if (b) { b.dataset.lb === 'close' ? closeLightbox() : pdpGo(pdpIndex() + +b.dataset.lb); return; }
    if (e.target === el) closeLightbox();
  });
  if (many) onSwipe(el, dir => pdpGo(pdpIndex() + dir));
  lbReturn = document.activeElement;
  document.body.appendChild(el);
  document.documentElement.style.overflow = 'hidden';
  /* a timeout, not requestAnimationFrame, so the fade still completes if the tab is hidden */
  setTimeout(() => el.classList.add('on'), 10);
  $('.lb__x', el).focus();
}
function closeLightbox() {
  const el = $('.lb');
  if (!el) return;
  el.remove();
  document.documentElement.style.overflow = '';
  lbReturn?.focus?.();
  lbReturn = null;
}

function pdpItem() {
  const opts = window.CUSTOM.read(pdp.p);
  return { id: pdp.p.id, v: pdp.v, note: window.CUSTOM.summarise(opts),
           opts: Object.keys(opts).length ? opts : undefined, qty: pdp.qty };
}
/* every required option filled in? */
function pdpNeedsNote() {
  if (!window.CUSTOM.has(pdp.p)) return false;
  if (window.CUSTOM.check(pdp.p)) return false;
  toast('A couple of details are still needed', I.info);
  return true;
}

/* ===== CART =============================================== */
function badge(pop = true) {
  const n = S.totals(S.cart).count;
  /* the cart sits in the header on a computer and in the bottom bar on a
     phone, so both numbers are kept in step */
  $$('[data-cartcount]').forEach(b => {
    b.textContent = n; b.classList.toggle('on', n > 0);
    if (pop) { b.classList.remove('pop'); void b.offsetWidth; if (n) b.classList.add('pop'); }
  });
  const w = $('#wishCount'), m = S.wish.length;
  w.textContent = m; w.classList.toggle('on', m > 0);
}

function lineHTML(it, i, later) {
  const p = S.byId(it.id), l = S.lineTotal(it);
  return `<div class="line">
    <a class="line__art" href="#/p/${p.id}">${picOf(it)}</a>
    <div>
      <h4><a href="#/p/${p.id}">${esc(p.name)}</a></h4>
      <small>${esc(S.variantText(p, it.v)) || esc(p.specs.Material)}</small>
      ${it.opts ? Object.entries(it.opts).map(([k, v]) => `<small class="pers-note">${esc(k)}:
          ${/^https?:/.test(v) ? `<a href="${esc(v)}" target="_blank" rel="noopener"><b>file attached</b></a>`
                               : `<b>${esc(v)}</b>`}</small>`).join('')
        : (it.note ? `<small class="pers-note">${esc(it.note)}</small>` : '')}
      ${l.off ? `<small class="save">${l.off}% bulk discount</small>` : ''}
      ${later ? `<button class="linky" data-back="${i}" style="margin-top:.4rem">Move to cart</button>`
        : `<div class="qty" style="margin-top:.4rem">
            <button data-q="-1" data-i="${i}" aria-label="One fewer">&minus;</button>
            <span class="num">${it.qty}</span>
            <button data-q="1" data-i="${i}" aria-label="One more">+</button>
          </div>`}
    </div>
    <div class="line__right">
      <b class="num">${money(l.net)}</b>
      ${l.off ? `<s class="num">${money(l.gross)}</s>` : ''}
      ${later ? `<button class="linky" data-rmlater="${i}">Remove</button>`
        : `<button class="linky" data-later="${i}">Save for later</button>
           <button class="linky" data-rm="${i}">Remove</button>`}
    </div>
  </div>`;
}

/* how close they are to the gift, then which one they would like. `name` keeps
   the radios in the cart apart from the ones in the order form */
function giftHTML(g, name) {
  if (!g) return '';
  if (g.left) return `<div class="gift"><p>Add <b class="num">${money(g.left)}</b> more for a free gift</p>
    <span class="gift__bar" aria-hidden="true"><i style="width:${Math.round((1 - g.left / g.above) * 100)}%"></i></span></div>`;
  return `<fieldset class="gift gift--won"><legend>${g.picks.length > 1 ? 'Choose your free gift' : 'Your free gift'}</legend>
    <div class="gift__picks">${g.picks.map(p => `<label class="gift__pick"><input type="radio" name="${name}" value="${esc(p.id)}" data-giftpick${p === g.pick ? ' checked' : ''}>
      <span class="gift__pic">${picOf({ id: p.id })}</span><span>${esc(p.name)}</span></label>`).join('')}</div></fieldset>`;
}
const giftName = t => (t.gift && !t.gift.left ? t.gift.pick.name : '');
document.addEventListener('change', e => {
  if (!e.target.matches('[data-giftpick]')) return;
  window.PROMO.pickGift(e.target.value);
  /* the same choice is shown in the cart and in the order form */
  $$('[data-giftpick]').forEach(r => { r.checked = r.value === e.target.value; });
  if (waItems?.length) buildOrderPreview();
});

function paintCart(pop = true) {
  const body = $('#cartBody'), foot = $('#cartFoot');
  const laterHTML = S.later.length
    ? `<h4 class="panel__sub">Saved for later</h4>${S.later.map((it, i) => lineHTML(it, i, true)).join('')}` : '';

  if (!S.cart.length) {
    body.innerHTML = V.empty('Your cart is feeling a little lonely.',
      'Pick something from the shelf and it shows up here with the shipping worked out.',
      '<a class="btn btn--pay btn--sm" href="#/shop" data-close>Explore products</a>') + laterHTML;
    foot.hidden = true; badge(pop); return;
  }

  const suggest = window.PRODUCTS.filter(p => !p.quote && !S.cart.some(c => c.id === p.id) && S.has(p, 'bestseller')).slice(0, 4);
  body.innerHTML = giftHTML(S.totals(S.cart).gift, 'giftCart') + S.cart.map((it, i) => lineHTML(it, i)).join('') + laterHTML +
    (suggest.length ? `<h4 class="panel__sub">You may also like</h4>
      <div class="minis">${suggest.map(p => `<a class="mini" href="#/p/${p.id}" data-close>
        <span class="mini__a">${picOf({ id: p.id })}</span>
        <span class="mini__t">${esc(p.name)}<b class="num">${money(p.price)}</b></span></a>`).join('')}</div>` : '');

  const t = S.totals(S.cart, cartTo());
  const oc = window.PROMO.applied;
  foot.hidden = false;
  foot.innerHTML = `
    ${oc ? `<div class="codeon${t.off ? '' : ' codeon--wait'}"><span>${t.off ? `Code <b>${esc(oc.code)}</b> applied` : esc(t.offerWhy)}</span>
        <button id="dropCode">Remove</button></div>`
      : `<form class="codebox" id="codeForm">
           <input id="codeIn" placeholder="Discount code" aria-label="Discount code" aria-describedby="codeSay" autocomplete="off">
           <button class="btn btn--ghost btn--sm" type="submit">Apply</button>
         </form>
         <p class="codesay" id="codeSay" role="alert">${esc(codeNote)}</p>`}
    <div class="totals">
      ${sumLines(t, cartTo().pin, S.canPay() ? 'On the payment page' : 'At the next step')}
      ${t.toFree ? `<div><span class="quiet">Free above ${money(CFG.shipping.freeAbove)}</span><span class="quiet num">${money(t.toFree)} to go</span></div>` : ''}
      ${grandLine(t)}
      ${t.from ? `<p class="shipnote">${I.info}<span>${esc(S.shipNote())}</span></p>` : ''}
    </div>
    <div style="display:grid;gap:.5rem">
      ${S.cartByWhatsApp(S.cart) ? `<button class="btn btn--wa btn--block" id="waCart">${I.wa}Order on WhatsApp</button>`
        : S.canPay() ? `<button class="btn btn--pay btn--block" id="payCart">${I.bolt}${t.from ? 'Continue to payment' : `Pay ${money(t.grand)} with Razorpay`}</button>`
        : `<button class="btn btn--pay btn--block" id="waCart">${I.check}Place order</button>`}
    </div>`;
  badge(pop);
}

/* The cart and the order form show the same sum, line by line. `sub` already
   has the bulk discount taken off, so it goes back on for the lines to add up. */
const grandLine = t => `<div class="grand"><span>${t.from ? 'Total before shipping' : 'Total'}</span><b class="num">${money(t.from ? t.grand - t.ship : t.grand)}</b></div>`;
/* the PIN code they last ordered to, so the cart can be exact for them too */
const cartTo = () => ({ mode: 'Delivery', pin: S.read(S.K.buyer, null)?.pin || '' });
const shipLabel = (t, pin) => (t.pickup ? 'Collecting it yourself' : pin && !t.from && CFG.shipping.byPin ? `Shipping to ${esc(pin)}` : 'Shipping');
const shipCost = (t, ask) => (t.free ? 'Free' : t.from ? ask : money(t.ship));

function sumLines(t, pin, ask) {
  return `<div><span>Subtotal</span><span class="num">${money(t.sub + t.saved)}</span></div>
      ${t.saved ? `<div class="free"><span>Bulk savings</span><span class="num">&minus;${money(t.saved)}</span></div>` : ''}
      ${t.off ? `<div class="free"><span>Code ${esc(t.code)}</span><span class="num">&minus;${money(t.off)}</span></div>` : ''}
      <div><span>${shipLabel(t, pin)}</span><span class="num ${t.free ? 'free' : ''}">${shipCost(t, ask)}</span></div>`;
}

/* ---- discount code --------------------------------------- */
let codeNote = '';     // why the last code did not work, shown under the box

async function applyCode() {
  const btn = $('#codeForm button'), typed = $('#codeIn').value;
  if (btn.disabled) return;
  btn.disabled = true; btn.textContent = 'Checking…';
  codeNote = '';
  try { await window.PROMO.check(typed); }
  catch (e) { codeNote = e.message; }
  paintCart(false);
  if (codeNote) { const el = $('#codeIn'); if (el) { el.value = typed; el.focus(); } return; }
  const t = S.totals(S.cart, cartTo());
  if (t.off) toast(`${t.code} applied — you save ${money(t.off)}`, I.check);
}

/* Ask the shop about the applied code again. True means carry on with
   the total already on screen; false means it changed, or could not be
   checked, and the customer has been told. */
async function codeStillGood(items, to) {
  if (!window.PROMO.applied) return true;
  const before = S.totals(items, to).grand;
  let why = '';
  try { why = await window.PROMO.recheck(); }
  catch (e) { toast(e.message, I.info, 6000); return false; }
  const now = S.totals(items, to).grand;
  if (why) codeNote = why;
  if (why || now !== before) paintCart(false);
  if (now === before) return true;
  toast(`${why ? why + '.' : 'Your code has changed.'} The total is now ${money(now)}.`, I.info, 7000);
  return false;
}

/* ===== PANELS ============================================= */
function openPanel(sel) {
  $('#scrim').classList.add('on');
  $(sel).classList.add('on');
  document.body.style.overflow = 'hidden';
  setTimeout(() => $(sel + ' [data-focus]')?.focus?.(), 360);
}
function closePanels() {
  $('#scrim').classList.remove('on');
  $$('.panel').forEach(p => p.classList.remove('on'));
  $('#searchWrap').classList.remove('on');
  document.body.style.overflow = '';
}

/* ===== SEARCH ============================================= */
function openSearch() {
  $('#searchWrap').classList.add('on');
  $('#scrim').classList.add('on');
  document.body.style.overflow = 'hidden';
  paintSearch('');
  setTimeout(() => $('#q').focus(), 120);
}

function paintSearch(q) {
  const box = $('#searchBody');
  if (!q.trim()) {
    const hot = S.rail({ kind: 'trending' }).slice(0, 6);
    box.innerHTML = `
      ${S.seen.length ? `<div class="sgroup"><h4>Recent</h4><div class="chips">
        ${S.seen.map(t => `<button class="chip" data-q="${esc(t)}">${esc(t)}</button>`).join('')}
        <button class="linky" id="clearSeen">Clear</button></div></div>` : ''}
      <div class="sgroup"><h4>Popular searches</h4><div class="chips">
        ${S.POPULAR.map(t => `<button class="chip" data-q="${esc(t)}">${esc(t)}</button>`).join('')}</div></div>
      <div class="sgroup"><h4>Categories</h4><div class="chips">
        ${window.CATEGORIES.map(c => `<a class="chip" href="#/c/${c.id}" data-close>${esc(c.name)}</a>`).join('')}</div></div>
      ${hot.length ? `<div class="sgroup"><h4>Trending now</h4><div class="minis">
        ${hot.map(p => `<a class="mini" href="#/p/${p.id}" data-close>
          <span class="mini__a">${picOf({ id: p.id })}</span>
          <span class="mini__t">${esc(p.name)}<b class="num">${money(p.price)}</b></span></a>`).join('')}</div></div>` : ''}`;
    return;
  }
  const res = S.search(q);
  if (!res.length) { box.innerHTML = V.noResults(q); return; }
  const cats = [...new Set(res.map(p => p.cat))];
  box.innerHTML = `
    ${cats.length > 1 ? `<div class="sgroup"><h4>Jump to</h4><div class="chips">
      ${cats.map(c => `<a class="chip" href="#/c/${c}" data-close>${esc(S.catName(c))}</a>`).join('')}</div></div>` : ''}
    <div class="sgroup"><h4>${res.length} product${res.length === 1 ? '' : 's'}</h4>
      <div class="minis minis--lg">${res.slice(0, 10).map(p => `<a class="mini" href="#/p/${p.id}" data-close>
        <span class="mini__a">${picOf({ id: p.id })}</span>
        <span class="mini__t">${esc(p.name)}<i>${esc(S.catName(p.cat))}</i><b class="num">${p.quote ? 'Quoted' : money(p.price)}</b></span></a>`).join('')}</div>
      ${res.length > 10 ? `<button class="btn btn--ghost btn--sm" data-goq="${esc(q)}" style="margin-top:1rem">See all ${res.length} results</button>` : ''}
    </div>`;
}

function goSearch(q) {
  if (!q.trim()) return;
  S.sawSearch(q);
  GA.event('search', { search_term: q.trim() });
  closePanels();
  location.hash = '#/search?q=' + encodeURIComponent(q.trim());
}

/* ===== ACCOUNT ============================================ */
async function paintOrders(quiet = false) {
  let html;
  try {
    const list = await window.ACCOUNT.orders();
    if (!list) return quiet ? null : render();   // the session has lapsed: offer to sign in again
    const first = !watching; watch(list, () => paintOrders(true)); if (first) lookAgain();
    html = list.length ? list.map(V.orderCard).join('')
      : V.empty('No orders yet', 'Order while you are signed in and you can follow it from here.',
                '<a class="btn btn--pay btn--sm" href="#/shop">Explore products</a>');
  } catch {
    if (quiet) return;                    // what is on screen is still right
    html = V.empty('Could not load your orders', 'Your orders are safe. Check your connection and try again.',
                   '<button class="btn btn--ghost btn--sm" id="acRetry">Try again</button>');
  }
  const box = $('#acOrders'); if (box && box.innerHTML !== html) box.innerHTML = html;
}

/* ---- news of a parcel, while the page is open ----
   Asks the courier first, then reads our own copy again. Only for
   parcels on the road, and only while somebody is looking. */
let watching = null;
function watch(list, again) {
  if (!CFG.tracking?.courier) return;
  const moving = list.filter(o => o.tracking_no && !['delivered', 'cancelled'].includes(o.status)).slice(0, 5);
  watching = moving.length ? { refs: moving.map(o => o.ref), again } : null;
}
let poked = 0;
async function lookAgain() {
  const w = watching; if (!w || document.hidden) return;
  /* our own copy is cheap to read each minute; the courier is asked less often */
  if (Date.now() - poked > 6e5) { poked = Date.now(); await Promise.all(w.refs.map(window.ACCOUNT.poke)); }
  if (watching === w && !document.hidden) w.again();
}
setInterval(lookAgain, 60000);
document.addEventListener('visibilitychange', lookAgain);

async function findOrder(quiet = false) {
  const ref = $('#t_ref').value.trim().toUpperCase().replace(/\s+/g, ''), phone = $('#t_phone').value.trim(), out = $('#trackOut');
  if (!quiet) {
    fieldSay('t_ref', /^[A-Z0-9-]{5,20}$/.test(ref) || 'It looks like JS-7K2M9Q');
    fieldSay('t_phone', PHONE(phone) || 'The 10-digit number you ordered with');
    const bad = $('#trackForm [aria-invalid="true"]'); if (bad) return bad.focus();
    out.innerHTML = '<p class="quiet">Looking for your order…</p>';
  }
  try {
    const o = await window.ACCOUNT.find(ref, phone);
    if (!out.isConnected) return;
    const html = o ? V.orderCard(o) : V.empty('We could not find that order', 'Check the order number and use the same mobile number you ordered with.');
    if (out.innerHTML !== html) out.innerHTML = html;
    const first = !quiet; watch(o ? [o] : [], () => findOrder(true)); if (first) lookAgain();
  } catch { if (!quiet && out.isConnected) out.innerHTML = V.empty('Could not look that up', 'Check your connection and try again.'); }
}

/* ---- name, mobile and saved addresses, on the profile page ---- */
let youEdit = '';
/* A new customer is asked once on this device. Skipping counts as an answer. */
const HELLO = 'joyshine.hello.v1';

async function paintYou(focus = false) {
  let html = '';
  try {
    const p = await window.ACCOUNT.profile();
    if (!p) return;                       // paintOrders sees the same lapsed session and asks
    const me = window.ACCOUNT.user().id;
    if (!youEdit && !p.name && !p.phone && !p.addresses.length && S.read(HELLO, '') !== me) { youEdit = 'hello'; S.write(HELLO, me); }
    html = V.profileBox(p, youEdit);
  } catch (e) {
    /* until schema-13 has been run there is nowhere to save, so offer nothing */
    html = e.missing ? '' : `<p class="quiet">Could not load your saved details. Your orders are below.
      <button class="linky" type="button" data-you="">Try again</button></p>`;
  }
  const box = $('#acYou'); if (!box) return;
  box.innerHTML = html;
  if (youEdit && focus) box.querySelector('form input[type=text]')?.focus();
  if (!youEdit && focus) box.querySelector('.you__add, [data-you]')?.focus({ preventScroll: true });
  if ($('#a_pin')?.value) addrPin(false);
}

/* fills the city and state from the PIN, as the order form does.
   `fill` is false when an address is only being opened: what the
   customer saved is theirs, even where India Post words it differently. */
async function addrPin(fill = true) {
  const pin = $('#a_pin').value.trim();
  if (!/^[1-9]\d{5}$/.test(pin)) return null;
  let offices;
  try { offices = await pinOffices(pin); } catch { return true; }     // offline: take their word for it
  if ($('#a_pin')?.value.trim() !== pin) return null;
  if (!offices?.length) return false;
  const area = $('#a_area'), was = area.value, names = offices.map(o => o.Name);
  /* a saved area stays on offer when only opening; under a new PIN it is the wrong one */
  if (!fill && was && !names.includes(was)) names.unshift(was);
  area.innerHTML = '<option value="">Pick your locality</option>' + names.map(n => `<option>${esc(n)}</option>`).join('');
  area.value = names.includes(was) ? was : ''; area.disabled = false;
  if (fill) {
    $('#a_city').value = offices[0].District || ''; $('#a_state').value = offices[0].State || '';
    ['a_city', 'a_state'].forEach(id => fieldSay(id, true));
  }
  return true;
}

function fieldSay(id, res) {
  const el = $('#' + id); if (!el) return;
  el.setAttribute('aria-invalid', String(res !== true));
  el.parentElement.querySelector('u').textContent = res === true ? '' : res;
}

async function saveYou(form, change, done) {
  const btn = form.querySelector('[type=submit]'), was = btn.textContent;
  if (btn.disabled) return;
  btn.disabled = true; btn.textContent = 'Saving…';
  try {
    if (!await window.ACCOUNT.saveProfile(change)) { toast('Please sign in again', I.info); return render(); }
    youEdit = ''; await paintYou(true); toast(done);
  } catch {
    /* what they typed stays in the form */
    btn.disabled = false; btn.textContent = was;
    toast('Could not save that. Check your connection and try again.', I.info);
  }
}

function saveName(form) {
  const name = $('#a_myname').value.trim(), phone = $('#a_myphone').value.trim();
  /* both may be left empty, but what is typed has to be usable */
  const n = !name || ORULES.f_name(name) === true || 'At least two letters, or leave it empty';
  const m = !phone || ORULES.f_phone(phone) === true || 'A 10-digit Indian mobile number, or leave it empty';
  fieldSay('a_myname', n); fieldSay('a_myphone', m);
  if (n !== true || m !== true) return $(n !== true ? '#a_myname' : '#a_myphone').focus();
  return saveYou(form, p => ({ ...p, name, phone }), 'Details saved');
}

async function saveAddress(form) {
  const a = { label: (form.querySelector('[name=a_label]:checked') || {}).value || 'Home' };
  ['name', 'phone', 'pin', 'area', 'city', 'state', 'flat', 'bldg', 'floor', 'addr', 'mark']
    .forEach(k => { a[k] = $('#a_' + k).value.trim(); });
  let bad = '';
  const check = (k, res) => { fieldSay('a_' + k, res); if (res !== true && !bad) bad = 'a_' + k; };
  check('name', ORULES.f_name(a.name)); check('phone', ORULES.f_phone(a.phone));
  check('pin', /^[1-9]\d{5}$/.test(a.pin) || 'A real 6-digit Indian PIN code');
  ['city', 'state', 'flat', 'addr'].forEach(k => check(k, ORULES['f_' + k](a[k])));
  if (bad) return $('#' + bad).focus();
  if (await addrPin(false) === false) { fieldSay('a_pin', 'No such PIN code in India'); return $('#a_pin').focus(); }

  const id = youEdit;
  return saveYou(form, p => {
    const at = p.addresses.findIndex(x => x.id === id);
    if (at >= 0) p.addresses[at] = { ...a, id };
    else p.addresses = [...p.addresses, { ...a, id: Date.now().toString(36) }].slice(0, 2);
    return p;
  }, 'Address saved');
}

async function removeAddress(btn) {
  /* asked once more in place, because there is no way to get it back */
  if (!btn.dataset.sure) { btn.dataset.sure = '1'; btn.textContent = 'Tap again to delete'; return; }
  btn.disabled = true;
  try {
    await window.ACCOUNT.saveProfile(p => ({ ...p, addresses: p.addresses.filter(x => x.id !== btn.dataset.rmaddr) }));
    await paintYou(true); toast('Address deleted');
  } catch { btn.disabled = false; toast('Could not delete that. Check your connection and try again.', I.info); }
}

/* ---- the same addresses, offered in the order form ---- */
async function offerSaved() {
  const box = $('#waSaved'); box.hidden = true; box.innerHTML = '';
  let p = null;
  try { p = await window.ACCOUNT.profile(); } catch {}      // ordering never waits on this
  if (!p) return;
  let put = false;
  [['#f_name', p.name], ['#f_phone', p.phone]].forEach(([at, v]) => { if (v && !$(at).value) { $(at).value = v; put = true; } });
  if (put) { validateOrder(false); buildOrderPreview(); }
  if (!p.addresses.length) return;
  const now = F(), same = p.addresses.find(a => a.pin === now.pin && a.flat === now.flat && a.addr === now.addr);
  box.innerHTML = V.savedPicks(p.addresses, same?.id); box.hidden = now.mode !== 'Delivery';
  if (!now.pin && !now.addr) useAddress(p.addresses[0].id);
}

async function useAddress(id) {
  const a = (await window.ACCOUNT.profile().catch(() => null))?.addresses.find(x => x.id === id);
  if (!a) return;
  $$('[data-useaddr]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.useaddr === id)));
  const fill = () => ['name', 'phone', 'pin', 'city', 'state', 'flat', 'bldg', 'floor', 'addr', 'mark']
    .forEach(k => { $('#f_' + k).value = a[k] || ''; });
  fill();
  pinOk = ''; pinBad = '';
  await lookupPin(a.pin);
  /* a second address may have been tapped while the PIN was being checked */
  if ($(`[data-useaddr="${CSS.escape(id)}"]`)?.getAttribute('aria-pressed') !== 'true') return;
  fill();                                 // the lookup writes its own idea of the city
  const area = $('#f_area');
  if (a.area) {
    if (![...area.options].some(o => o.value === a.area)) area.add(new Option(a.area, a.area));
    area.disabled = false; area.value = a.area;
  }
  validateOrder(false); buildOrderPreview();
}

function showAccount() {
  $$('[data-track]').forEach(a => { a.hidden = !CFG.tracking?.guest; });
  $$('[data-acct]').forEach(a => { a.hidden = !window.ACCOUNT.on(); });
}

/* leaves for Google and comes back to this same page, so what has
   been typed into the order form is put away first */
function signIn() {
  if ($('#waPanel').classList.contains('on')) S.write(S.K.buyer, F());
  window.ACCOUNT.signIn().catch(() => toast('Could not reach Google. Please try again.', I.info));
}

/* ---- signing in with an emailed code. One state for both places
   the box appears, so a code asked for on one works on the other. */
let sign = {};
const wasBegun = window.ACCOUNT.waPending(); if (wasBegun) sign = { wa: wasBegun };
const EMAIL = v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);

function paintSign(next, focus = true) {
  sign = next;
  $$('[data-signplace]').forEach(p => { p.innerHTML = V.signBox(sign); });
  if (focus && !sign.busy) {
    /* the box behind an open order form must not take the cursor */
    const root = $('#waPanel').classList.contains('on') ? $('#waPanel') : $('#view');
    root.querySelector('[data-wacode],[data-signcode],[data-signemail]')?.focus();
  }
}

async function askCode(email) {
  if (sign.busy) return;
  email = email.trim().toLowerCase();
  if (!EMAIL(email)) return paintSign({ email, error: 'A full email address, please' });
  /* Supabase refuses a second code inside a minute; say so without asking */
  const wait = sign.sent && sign.email === email ? Math.ceil((sign.at + 60000 - Date.now()) / 1000) : 0;
  if (wait > 0) return toast(`You can ask for another code in ${wait} seconds`, I.info);
  const again = sign.sent && sign.email === email, at = sign.at;
  paintSign({ ...sign, email, error: '', busy: true });
  const error = await window.ACCOUNT.sendCode(email);
  /* a failed resend leaves the first code usable, so stay on that step */
  paintSign(error ? { email, error, sent: again, at } : { email, sent: true, at: Date.now() });
  if (!error && again) toast('A new code is on its way');
}

async function checkCode(typed) {
  if (sign.busy) return;
  const code = typed.replace(/\D/g, ''), { email, at } = sign;
  if (code.length < 6) return paintSign({ email, at, sent: true, error: 'Type the whole code from the email' });
  paintSign({ email, at, sent: true, busy: true });
  const error = await window.ACCOUNT.useCode(email, code);
  if (error) return paintSign({ email, at, sent: true, error });
  signedIn();
}

async function waStart() {
  if (sign.busy) return;
  paintSign({ email: sign.email, busy: true });
  const w = await window.ACCOUNT.waBegin();
  paintSign(w.error ? { email: sign.email, error: w.error } : { wa: w });
}
async function waCheck(typed) {
  if (sign.busy) return;
  const code = typed.replace(/\D/g, ''), wa = sign.wa;
  if (code.length !== 6) return paintSign({ wa, error: 'Type the six digits from WhatsApp' });
  paintSign({ wa, busy: true });
  const r = await window.ACCOUNT.waFinish(code);
  if (r.error) { if (r.over) toast(r.error, I.info, 6000); return paintSign(r.over ? {} : { wa, error: r.error }); }
  signedIn();
}

function signedIn() {
  sign = {};
  waWho();
  if ($('#waPanel').classList.contains('on')) buildOrderPreview();
  if (parse().path === '/account' || parse().seg[0] === 'pay') render();
  toast('Signed in');
}

/* ===== ORDER DETAILS =======================================
   One form for both ways to buy. Paying online asks for the
   address first: a paid order with nowhere to send it is the
   one mistake a customer cannot put right by themselves.      */
let waItems = [], forLink = null, paying = false, onSite = false, attempt = {};

function openWA(items, online = false, link = null) {
  /* one put in the cart before it was sold this way */
  const first = !link && items.map(it => S.byId(it.id)).find(S.byDesign);
  if (first) { closePanels(); toast(`We show you the design of ${first.name} before you pay. Send us your details from its page.`, I.info, 7000);
    location.hash = '#/p/' + first.id; return; }
  waItems = items; forLink = link; attempt = {};
  const wa = !link && S.cartByWhatsApp(items);
  paying = online && !wa && S.canPay();
  onSite = !wa && !paying;
  online = paying;
  const title = online ? 'Delivery and payment' : onSite ? 'Place your order' : 'Order on WhatsApp';
  $('#waPanel').setAttribute('aria-label', title);
  $('#waTitle').textContent = title;
  $('#waNote').textContent = online
    ? 'Tell us where it goes, then pay by UPI, card or netbanking through Razorpay.'
    : onSite ? 'You pay nothing now. We will contact you on your mobile number to confirm the order and arrange payment.'
    : 'Nothing is sent from this page. We build the message, WhatsApp opens, you press send.';
  $('#waPreviewBox').hidden = online || onSite;
  $('#waSend').classList.toggle('btn--wa', !onSite);
  $('#waSend').classList.toggle('btn--pay', onSite);
  $('#waSend').hidden = online; $('#paySend').hidden = !online;
  waWho();
  waTotal();
  buildOrderPreview(); validateOrder(false);
  openPanel('#waPanel');
}

/* folded away, because most people only want to order */
function waWho() {
  const ask = $('#waAccount'), u = window.ACCOUNT.user();
  ask.hidden = !window.ACCOUNT.on();
  ask.innerHTML = u ? `<p class="quiet">This order will be saved to ${esc(u.label)}.</p>`
    : `<details${sign.sent || sign.wa ? ' open' : ''}><summary>Sign in first if you want to track this order here</summary>
       <div data-signplace>${V.signBox(sign)}</div></details>`;
  if (u) { if (!$('#f_name').value) $('#f_name').value = u.name; if (!$('#f_email').value) $('#f_email').value = u.email;
    if (!$('#f_phone').value && /^91\d{10}$/.test(u.phone)) $('#f_phone').value = u.phone.slice(2); }
  offerSaved();
}

/* what the open form adds up to, whether it is for a cart or for a payment link */
function sumNow(to) {
  if (!forLink) return S.totals(waItems, to);
  const sub = forLink.price, grams = Math.max(+CFG.shipping.box?.g || 0, forLink.grams);
  const { ship, from = false } = forLink.delivered ? { ship: 0 } : S.shipFor(sub, grams, to);
  return { sub, saved: 0, off: 0, code: '', grams, ship, from, pickup: to?.mode === 'Pickup', free: ship === 0 && !from, grand: sub + ship, gift: null, count: 1 };
}
const linkPic = l => (l.picture ? `<img src="${esc(l.picture)}" alt="" decoding="async">` : I.check);

function waTotal() {
  const t = sumNow(F());
  $('#waLines').innerHTML = forLink ? `<div class="waline"><span class="line__art">${linkPic(forLink)}</span>
      <span class="waline__t"><b>${esc(forLink.title)}</b><small>The design you approved</small></span><b class="num">${money(forLink.price)}</b></div>`
    : waItems.map(it => {
    const p = S.byId(it.id), v = S.variantText(p, it.v);
    return `<div class="waline"><span class="line__art">${picOf(it)}</span>
      <span class="waline__t"><b>${esc(p.name)}</b><small>${v ? esc(v) + ' · ' : ''}Quantity ${it.qty}</small></span>
      <b class="num">${money(S.lineTotal(it).net)}</b></div>`;
  }).join('') + giftHTML(t.gift, 'giftOrder');
  waSum();
}

/* the sums again, without the pictures: the PIN code and "I'll collect"
   both change them while the form is being filled in */
function waSum() {
  const t = sumNow(F());
  $('#waSummary').textContent = `${t.count} item${t.count > 1 ? 's' : ''} · ${t.from ? `${money(t.grand - t.ship)} + shipping` : money(t.grand)}`;
  $('#waSums').innerHTML = sumLines(t, F().pin, 'Enter your PIN code') + grandLine(t);
  if (sending || paymentOpen) return;               // the buttons are saying what is happening
  $('#paySend').innerHTML = `${I.bolt}Pay${t.from ? '' : ' ' + money(t.grand)}`;
  $('#waSend').innerHTML = onSite ? `${I.check}Place order${t.from ? '' : ' for ' + money(t.grand)}` : `${I.wa}Open WhatsApp with this order`;
}

const F = () => ({
  name: $('#f_name').value.trim(), phone: $('#f_phone').value.trim(),
  email: $('#f_email').value.trim(), pin: $('#f_pin').value.trim(),
  addr: $('#f_addr').value.trim(), city: $('#f_city').value.trim(),
  state: $('#f_state').value.trim(), mark: $('#f_mark').value.trim(),
  flat: $('#f_flat')?.value.trim() || '', bldg: $('#f_bldg')?.value.trim() || '',
  floor: $('#f_floor')?.value.trim() || '', area: $('#f_area')?.disabled ? '' : $('#f_area')?.value || '',   /* until a PIN is found it holds only a prompt */
  notes: $('#f_notes').value.trim(),
  mode: ($('input[name=mode]:checked') || {}).value || 'Delivery',
});

/* the street line, as it would be written on a parcel */
function addrLine(f) {
  const one = [f.flat, f.bldg, f.floor && f.floor + ' floor'].filter(Boolean).join(', ');
  return [one, f.addr, f.area].filter(Boolean).join(', ');
}

const PHONE = v => /^(\+?91[-\s]?)?[6-9]\d{9}$/.test(v.replace(/[\s-]/g, ''));
const ORULES = {
  f_name: v => v.length >= 2 || 'Tell us who to address it to',
  f_phone: v => PHONE(v) || 'A 10-digit Indian mobile number',
  /* a PIN has to be six digits AND exist: pinOk is set by the lookup */
  f_pin: v => (/^[1-9]\d{5}$/.test(v) ? (pinOk === v ? true : (pinBad === v ? 'No such PIN code in India' : 'Checking that PIN code…'))
                                       : 'A real 6-digit Indian PIN code'),
  f_flat: v => v.length >= 1 || 'Flat or house number',
  f_addr: v => v.length >= 4 || 'Street or road, please',
  f_city: v => v.length >= 2 || 'Which city?',
  f_state: v => v.length >= 2 || 'Which state?',
};

/* ---- PIN codes -------------------------------------------
   India Post's own directory, asked over https, nothing sent
   but the six digits. A PIN that it does not know cannot be
   used: it is the commonest reason a parcel goes missing.     */
let pinOk = '', pinBad = '', pinBusy = '';
const PIN_CACHE = new Map();

/* the post offices at a PIN, or null if there is no such PIN */
async function pinOffices(pin) {
  if (PIN_CACHE.has(pin)) return PIN_CACHE.get(pin);
  const r = await fetch('https://api.postalpincode.in/pincode/' + pin, { cache: 'force-cache' });
  const j = await r.json();
  const rec = Array.isArray(j) ? j[0] : null;
  const offices = (rec && rec.Status === 'Success' && rec.PostOffice) || null;
  PIN_CACHE.set(pin, offices);
  return offices;
}

async function lookupPin(pin) {
  if (!/^[1-9]\d{5}$/.test(pin) || pinBusy === pin) return;
  if (PIN_CACHE.has(pin)) return usePin(pin, PIN_CACHE.get(pin));
  pinBusy = pin;
  say('Checking ' + pin + '…');
  try {
    usePin(pin, await pinOffices(pin));
  } catch {
    /* offline or blocked: do not hold the customer hostage to a lookup */
    pinOk = pin; say('Could not check that PIN code just now — carry on.', 'warn');
  } finally {
    pinBusy = '';
    validateOrder(false); buildOrderPreview();
  }
}

function say(msg, kind = '') {
  const el = $('#f_pinsay'); if (!el) return;
  el.textContent = msg || '';
  el.className = 'pinsay' + (kind ? ' pinsay--' + kind : '');
}

function usePin(pin, offices) {
  if ($('#f_pin').value.trim() !== pin) return;
  const areaSel = $('#f_area');
  if (!offices || !offices.length) {
    pinBad = pin; pinOk = '';
    if (areaSel) { areaSel.innerHTML = '<option>—</option>'; areaSel.disabled = true; }
    say('India Post has no record of ' + pin + '. Check the digits.', 'bad');
    return;
  }
  pinOk = pin; pinBad = '';
  const first = offices[0];
  $('#f_city').value = first.District || '';
  $('#f_state').value = first.State || '';
  if (areaSel) {
    areaSel.disabled = false;
    areaSel.innerHTML = '<option value="">Pick your locality</option>' +
      offices.map(o => `<option>${esc(o.Name)}</option>`).join('');
  }
  say(`${first.District}, ${first.State} — ${offices.length} ${offices.length === 1 ? 'locality' : 'localities'} here.`, 'ok');
}

/* ---- locate me -------------------------------------------
   The browser asks the customer first. We reverse-geocode with
   OpenStreetMap, fill in what it gives us, and leave the flat,
   building and floor to the person who lives there.           */
function locateMe() {
  const btn = $('#f_locate');
  if (!navigator.geolocation) { toast('This browser cannot share a location', I.info); return; }
  btn.disabled = true; btn.textContent = 'Finding you…';
  const done = (msg, kind) => { btn.disabled = false; btn.textContent = 'Locate me'; if (msg) say(msg, kind); };

  navigator.geolocation.getCurrentPosition(async pos => {
    const { latitude: lat, longitude: lon } = pos.coords;
    try {
      const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lon}&zoom=18&addressdetails=1`,
        { headers: { Accept: 'application/json' } });
      const j = await r.json();
      const a = j.address || {};
      const pin = (a.postcode || '').replace(/\D/g, '').slice(0, 6);
      const road = [a.road, a.suburb || a.neighbourhood || a.village].filter(Boolean).join(', ');
      if (road) $('#f_addr').value = road;
      if (a.city || a.town || a.state_district) $('#f_city').value = a.city || a.town || a.state_district;
      if (a.state) $('#f_state').value = a.state;
      if (pin) { $('#f_pin').value = pin; await lookupPin(pin); }
      done(pin ? '' : 'Found the street but not the PIN code — type it in.', pin ? '' : 'warn');
      $('#f_flat').focus();
      toast('Filled in what we could — add your flat and floor', I.check);
    } catch { done('Could not turn that location into an address', 'bad'); }
    validateOrder(false); buildOrderPreview();
  }, err => {
    done(err.code === 1 ? 'Location permission was declined — type the PIN code instead.' : 'Could not get a location', 'warn');
  }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 300000 });
}

function validateOrder(showAll) {
  let ok = true;
  for (const [id, rule] of Object.entries(ORULES)) {
    const el = $('#' + id); if (!el) continue;
    const u = el.parentElement.querySelector('u');
    if (el.disabled) { el.removeAttribute('aria-invalid'); if (u) u.textContent = ''; continue; }
    const res = rule(el.value.trim()), bad = res !== true;
    if (bad) ok = false;
    if (showAll || el.dataset.touched) { el.setAttribute('aria-invalid', String(bad)); if (u) u.textContent = bad ? res : ''; }
  }
  $('#waSend').disabled = $('#paySend').disabled = !ok || sending;
  return ok;
}

function orderMessage() {
  const f = F(), t = S.totals(waItems, f), L = [];
  L.push(`*${CFG.whatsapp.greeting}*`, '');
  waItems.forEach((it, i) => {
    const p = S.byId(it.id), l = S.lineTotal(it);
    L.push(`${i + 1}. ${p.name} × ${it.qty} — ${money(l.net)}`);
    const vt = S.variantText(p, it.v); if (vt) L.push(`   ${vt}`);
    if (it.opts) Object.entries(it.opts).forEach(([k, v]) => L.push(`   ${k}: ${v}`));
    else if (it.note) L.push(`   Note: ${it.note}`);
    if (l.off) L.push(`   ${l.off}% bulk discount`);
  });
  if (giftName(t)) L.push('', `Free gift: ${giftName(t)}`);
  L.push('', `Subtotal: ${money(t.sub + t.saved)}`);
  if (t.saved) L.push(`Bulk savings: -${money(t.saved)}`);
  if (t.off) L.push(`Code ${t.code}: -${money(t.off)}`);
  L.push(`${shipLabel(t)}: ${shipCost(t)}`, `*Total: ${money(t.grand)}*`, '');
  L.push(`*${f.mode}*`, f.name || '-', f.phone || '-');
  if (f.email) L.push(f.email);
  if (f.mode === 'Delivery') {
    L.push(addrLine(f) || '-');
    if (f.mark) L.push(`Landmark: ${f.mark}`);
    L.push(`${f.city || '-'} ${f.pin || ''}`.trim(), f.state || '-');
  }
  if (f.notes) L.push('', `Notes: ${f.notes}`);
  L.push('', `Sent from ${CFG.brand.name.toLowerCase()} website`);
  return L.join('\n');
}
const buildOrderPreview = () => { $('#waPreview').textContent = orderMessage(); waSum(); };

let sending = false;
async function sendOrder() {
  if (sending) return;
  if (!validateOrder(true)) { $('[aria-invalid="true"]')?.focus(); toast('A few fields still need you', I.info); return; }
  sending = true;
  const good = await codeStillGood(waItems, F());
  sending = false;
  if (!good) { waTotal(); buildOrderPreview(); return; }
  if (onSite) return placeOrder();
  S.write(S.K.buyer, F());
  const wt = S.totals(waItems, F());
  recordOrder(waItems, wt, F());
  if (wt.off) window.PROMO.claim();
  GA.event('purchase', { transaction_id: 'WA-' + Date.now().toString(36), currency: CFG.currency,
    value: wt.grand, shipping: wt.ship, coupon: wt.code || undefined, affiliation: 'whatsapp',
    items: waItems.map(it => GA.item(S.byId(it.id), it.qty, S.variantText(S.byId(it.id), it.v))) });
  openWhatsApp(orderMessage());
  closePanels(); confetti();
  toast('WhatsApp is open — press send there to confirm', I.wa, 6000);
}

/* No message goes anywhere here, so the saved row is the only trace of
   this order. The customer is thanked only once the database has it. */
async function placeOrder() {
  const items = waItems, who = F(), t = S.totals(items, who), row = orderRow('website', items, t, who), pics = items.map(picOf);
  sending = true; $('#waSend').disabled = true; $('#waSend').textContent = 'Placing your order…';
  const saved = await window.CATALOGUE.placeOrder(row, attempt);
  sending = false; waTotal(); validateOrder(false);
  if (!saved) { toast(`Your order was not placed. Please try again. If it keeps happening, write to ${CFG.brand.email}.`, I.info, 8000); return; }

  S.write(S.K.buyer, who);
  bought(items, t, saved.ref, 'website');
  if (t.off) { window.PROMO.claim(); window.PROMO.clear(); }
  closePanels(); paintCart(); badge(); confetti();
  donePage({ icon: I.check, title: 'Thank you, we have your order', row, pics, ref: saved.ref, track: saved.tracked,
    lede: `We will contact you on <b>${esc(who.phone)}</b> to confirm it and arrange payment. Nothing has been charged.`,
    pay: 'Not paid yet', tab: 'Order placed' });
}

function openWhatsApp(text) {
  const url = `https://wa.me/${CFG.whatsapp.number}?text=${encodeURIComponent(text)}`;
  const w = window.open(url, '_blank', 'noopener');
  if (!w) location.href = url;
}

function prefillBuyer() {
  const b = S.read(S.K.buyer, null); if (!b) return;
  ({ f_name: 'name', f_phone: 'phone', f_email: 'email', f_pin: 'pin', f_addr: 'addr',
     f_city: 'city', f_state: 'state', f_mark: 'mark' });
  const map = { f_name: 'name', f_phone: 'phone', f_email: 'email', f_pin: 'pin',
                f_addr: 'addr', f_city: 'city', f_state: 'state', f_mark: 'mark',
                f_flat: 'flat', f_bldg: 'bldg', f_floor: 'floor' };
  for (const [id, k] of Object.entries(map)) if (b[k] && $('#' + id)) $('#' + id).value = b[k];
  if (b.pin) lookupPin(b.pin);
}

/* ===== CUSTOM PRINT FORM ================================== */
const MESH = ['stl', '3mf', 'obj', 'step', 'stp', 'zip'];
const extOf = f => f.name.split('.').pop().toLowerCase();

/* The real file input lies invisibly over the whole box. That keeps
   tapping, the keyboard and dropping a file all native. */
const PATH_FIELDS = {
  file: `<div class="drop" id="c_drop">
      <input id="c_file" type="file" aria-label="Choose a file" aria-describedby="c_filehint" accept=".jpg,.jpeg,.png,.pdf,${MESH.map(x => '.' + x).join(',')}">
      <span class="drop__i">${I.up}</span>
      <b id="c_filename">Tap to choose a file</b>
      <small id="c_filehint" aria-live="polite"></small>
    </div>
    <div class="upbar" id="c_upbar" hidden><i></i></div>
    <label class="field"><span>What is it</span><input id="c_what" type="text" placeholder="e.g. a plaque with our surname on it"><u></u></label>`,
  link: `<label class="field"><span>Link to your design <i>*</i></span><input id="c_link" type="url" inputmode="url" placeholder="https://makerworld.com/en/models/…"><u></u></label>
    <p class="quiet cform__say cform__say--left">MakerWorld, Printables, Google Drive or anywhere else we can open. We only print models whose licence allows it. If it doesn't, we'll tell you.</p>`,
  idea: `<label class="field"><span>Describe your idea <i>*</i></span><textarea id="c_idea" placeholder="I want a small tractor model with my son's name on it, about 15 cm long, in red."></textarea><u></u></label>`,
};
let cpath = 'file';
/* older links say path=image or path=stl; both are the file box now */
const pathOf = p => (p === 'link' || p === 'idea' ? p : 'file');
/* the owner's list still tells a picture from a 3D file */
const customKind = () => {
  if (cpath !== 'file') return cpath;
  const f = $('#c_file')?.files?.[0];
  return f && MESH.includes(extOf(f)) ? 'stl' : 'image';
};

function setupCustom(q) {
  cpath = pathOf(q.path);
  paintPathFields(q);
  const b = S.read(S.K.buyer, null);
  if (b) { if (b.name) $('#c_name').value = b.name; if (b.phone) $('#c_phone').value = b.phone; if (b.email) $('#c_email').value = b.email; }
  if (q.p) { const p = S.byId(q.p); if (p && $('#c_what')) $('#c_what').value = p.name; }
  buildCustomPreview();
}
function paintPathFields(q = {}) {
  $$('.pick[data-path]').forEach(b => {
    b.classList.toggle('on', b.dataset.path === cpath);
    b.setAttribute('aria-pressed', b.dataset.path === cpath);
  });
  $('#pathFields').innerHTML = PATH_FIELDS[cpath];
  if (cpath === 'file') paintFile();
  if (q.q) { const el = $('#c_what') || $('#c_idea'); if (el) el.value = q.q; }
  buildCustomPreview();
}
/* Say what was chosen, and refuse a file that is too big now rather
   than after the whole form has been filled in. */
function paintFile() {
  const input = $('#c_file'), box = $('#c_drop'), max = CFG.custom.maxSizeMB || 25;
  let f = input.files[0];
  const tooBig = f && f.size > max * 1024 * 1024;
  if (tooBig) { input.value = ''; f = null; }
  box.classList.toggle('has', !!f);
  box.classList.toggle('bad', !!tooBig);
  $('#c_upbar').hidden = true;
  $('#c_filename').textContent = f ? f.name : 'Tap to choose a file';
  $('#c_filehint').textContent = tooBig ? `That file is over ${max} MB. Use "Paste a link" instead.`
    : f ? `${f.size < 1048576 ? Math.max(1, Math.round(f.size / 1024)) + ' KB' : (f.size / 1048576).toFixed(1) + ' MB'}. Tap to change.`
    : `Photo, sketch, PDF or 3D file (STL, 3MF, OBJ), up to ${max} MB`;
}
function customMessage() {
  const g = id => $('#' + id)?.value.trim() || '';
  const L = [`*${CFG.whatsapp.customGreeting}*`, ''];
  const kind = { image: 'Design upload', stl: '3D file', link: 'A link', idea: 'An idea' }[customKind()];
  L.push(`Type: ${kind}`);
  if (g('c_what')) L.push(`What: ${g('c_what')}`);
  if (g('c_link')) L.push(`Link: ${g('c_link')}`);
  if (g('c_idea')) L.push(`Idea: ${g('c_idea')}`);
  const f = $('#c_file')?.files?.[0];
  if (f) L.push(uploadedUrl
    ? `File: ${f.name} (${Math.round(f.size / 1024)} KB)\n${uploadedUrl}`
    : `File: ${f.name} (${Math.round(f.size / 1024)} KB) — attaching in this chat`);
  L.push('', `Quantity: ${g('c_qty') || 1}`, `Size: ${g('c_size')}`, `Material: ${g('c_mat')}`, `Colour: ${g('c_col')}`);
  if (g('c_by')) L.push(`Needed by: ${g('c_by')}`);
  L.push('', `Name: ${g('c_name') || '-'}`, `Mobile: ${g('c_phone') || '-'}`);
  if (g('c_email')) L.push(`Email: ${g('c_email')}`);
  if (g('c_notes')) L.push('', `Notes: ${g('c_notes')}`);
  L.push('', `Sent from ${CFG.brand.name.toLowerCase()} website`);
  return L.join('\n');
}
const buildCustomPreview = () => { const el = $('#cPreview'); if (el) el.textContent = customMessage(); };

let uploadedUrl = '';

/* put the file somewhere WhatsApp can reach before opening it */
async function pushFile() {
  const f = $('#c_file')?.files?.[0];
  if (!f) return '';
  const cap = (CFG.custom.maxSizeMB || 25) * 1024 * 1024;
  if (f.size > cap) { toast(`That file is over ${CFG.custom.maxSizeMB} MB — send a link instead`, I.info, 6000); return ''; }
  const bar = $('#c_upbar'), fill = bar?.querySelector('i');
  if (bar) { bar.hidden = false; bar.dataset.state = ''; }
  try {
    const url = await window.CATALOGUE.uploadFile(f, p => { if (fill) fill.style.width = Math.round(p * 100) + '%'; });
    if (fill) fill.style.width = '100%';
    if (bar) bar.dataset.state = 'done';
    return url;
  } catch {
    if (bar) { bar.dataset.state = 'fail'; }
    toast('Could not upload the file — attach it in WhatsApp instead', I.info, 6000);
    return '';
  }
}

async function sendCustom() {
  const name = $('#c_name').value.trim(), phone = $('#c_phone').value.trim();
  const fail = (el, msg) => { el.setAttribute('aria-invalid', 'true');
    el.parentElement.querySelector('u').textContent = msg; el.focus(); toast(msg, I.info); };
  if (name.length < 2) return fail($('#c_name'), 'We need a name to reply to');
  if (!PHONE(phone))   return fail($('#c_phone'), 'A 10-digit Indian mobile number');
  if (cpath === 'link' && !$('#c_link').value.trim()) return fail($('#c_link'), 'Paste the link to your design');
  if (cpath === 'idea' && $('#c_idea').value.trim().length < 10) return fail($('#c_idea'), 'A sentence or two, so we can price it');

  const b = S.read(S.K.buyer, {}) || {};
  S.write(S.K.buyer, { ...b, name, phone, email: $('#c_email').value.trim() });
  const g = id => $('#' + id)?.value.trim() || '';
  const file = $('#c_file')?.files?.[0];

  const btn = $('#cSend');
  if (btn) { btn.disabled = true; btn.dataset.was = btn.innerHTML; btn.textContent = 'Uploading…'; }
  uploadedUrl = await pushFile();
  if (btn) { btn.disabled = false; btn.innerHTML = btn.dataset.was; }
  buildCustomPreview();

  window.CATALOGUE.logRequest({
    kind: customKind(),
    detail: { what: g('c_what'), link: g('c_link'), idea: g('c_idea'),
              fileUrl: uploadedUrl,
              file: file ? `${file.name} (${Math.round(file.size / 1024)} KB)` : '',
              qty: g('c_qty'), size: g('c_size'), material: g('c_mat'),
              colour: g('c_col'), by: g('c_by'), notes: g('c_notes') },
    customer: { name, phone, email: g('c_email') },
  });
  GA.event('generate_lead', { currency: CFG.currency, value: 0, method: customKind() });
  openWhatsApp(customMessage());
  confetti();
  $('#customForm').innerHTML = `<div class="done">${I.check}
    <h3>Your idea is on its way! ✨</h3>
    <p>WhatsApp should be open with your enquiry. ${
      uploadedUrl ? 'Your file went up with it — just press send.'
      : ($('#c_file')?.files?.[0] ? 'Attach the file there and press send.'
      : 'Press send there and we will reply with a price and a print slot.')}</p>
    <div class="hero__cta"><a class="btn btn--ghost btn--sm" href="#/shop">Keep exploring</a></div></div>`;
}

/* ===== DESIGN FIRST =======================================
   The details go to the panel and into a WhatsApp message together.
   WhatsApp has to open inside the tap or the browser blocks it, so
   nothing here waits. The message holds everything on its own, in
   case saving the copy for the panel fails.                      */
let designText = '';
document.addEventListener('input', e => {
  if (!e.target.matches('#d_name, #d_phone')) return;
  e.target.removeAttribute('aria-invalid'); e.target.parentElement.querySelector('u').textContent = '';
});
function sendDesign() {
  if (window.CUSTOM.busy()) { toast('Your file is still uploading. Give it a moment.', I.info); return; }
  if (pdpNeedsNote()) return;
  const name = $('#d_name'), phone = $('#d_phone');
  const bad = (el, why) => { el.setAttribute('aria-invalid', String(!!why)); el.parentElement.querySelector('u').textContent = why; return why && el; };
  const wrong = [bad(name, name.value.trim().length < 2 ? 'We need a name to reply to' : ''), bad(phone, PHONE(phone.value) ? '' : 'A 10-digit Indian mobile number')].find(Boolean);
  if (wrong) { wrong.focus(); return; }

  const p = pdp.p, opts = window.CUSTOM.read(p), choice = S.variantText(p, pdp.v), ref = window.CATALOGUE.newRef();
  const customer = { name: name.value.trim(), phone: phone.value.trim(), email: window.ACCOUNT.user()?.email || '' };
  S.write(S.K.buyer, { ...(S.read(S.K.buyer, {}) || {}), name: customer.name, phone: customer.phone });
  window.CATALOGUE.logRequest({ ref, kind: 'design', customer,
    detail: { product: p.name, productId: p.id, choice, qty: pdp.qty, ...opts } });
  designText = [`Hello ${CFG.brand.name}, please make my design.`, '', `*${p.name}*`, choice, pdp.qty > 1 && `Quantity: ${pdp.qty}`,
    ...Object.entries(opts).map(([k, v]) => `${k}: ${v}`),
    ...window.CUSTOM.fields(p).filter(f => f.either && f.type !== 'image' && !opts[f.label]).map(f => `${f.label}: please take this from my file`), '', `Name: ${customer.name}`, `Request: ${ref}`].filter(x => x !== false && x != null && x !== undefined).join('\n');
  GA.event('generate_lead', { currency: CFG.currency, value: S.unitPrice(p, pdp.v) * pdp.qty, method: 'design' });
  openWhatsApp(designText);
  window.CUSTOM.reset(); pdp = null;
  $('#view').innerHTML = `<section class="band wrap"><div class="done done--big">${I.check}
    <h2>Now press send in WhatsApp</h2><p class="lede">Your details are in the message. We reply there with your design.</p>
    <button class="btn btn--wa" type="button" data-designagain>${I.wa}Open WhatsApp again</button></div>
    <article class="order done__next"><h3>What happens next</h3>${V.designSteps()}</article>
    <div class="hero__cta receipt__end"><a class="btn btn--ghost" href="#/shop">Continue shopping</a></div></section>`;
  scrollTo({ top: 0, behavior: 'instant' });
}

/* ===== RAZORPAY =========================================== */
let rzp;
function loadRazorpay() {
  if (window.Razorpay) return Promise.resolve();
  rzp = rzp || new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.onload = res; s.onerror = () => rej(new Error('offline'));
    document.head.appendChild(s);
  });
  return rzp;
}

/* The `pay` function in Supabase sets the price and checks the
   signature. Nothing in this file can mark an order as paid. */
async function askPay(body) {
  let r;
  try {
    r = await fetch(CFG.supabase.url.replace(/\/+$/, '') + '/functions/v1/pay', { method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: CFG.supabase.anonKey }, body: JSON.stringify(body) });
  } catch { throw new Error('Could not reach the shop. Check your connection and try again.'); }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(d.error || 'Something went wrong at our end. Please try again.'), { why: d.why });
  return d;
}

/* The gift travels in the notes. They already reach the panel, the order email
   and the payment function, so nothing on the server has to change for it. */
function customerOf(who, gift = '') {
  /* an address typed before choosing to collect is not wanted any more */
  if (who.mode === 'Pickup') who = { ...who, flat: '', bldg: '', floor: '', addr: '', area: '', mark: '', city: '', pin: '', state: '' };
  return { name: who.name || '', phone: who.phone || '', email: who.email || '',
           address: addrLine(who) || who.addr || '', landmark: who.mark || '', city: who.city || '',
           pin: who.pin || '', state: who.state || '', mode: who.mode || '',
           notes: gift ? [`Free gift: ${gift}`, who.notes].filter(Boolean).join(' | ') : who.notes || '' };
}

let paymentOpen = false;
async function payNow() {
  if (paymentOpen) return;
  if (!S.canPay()) { toast('Online payment is not available yet.', I.info, 5500); return; }
  if (!validateOrder(true)) { $('[aria-invalid="true"]')?.focus(); toast('A few fields still need you', I.info); return; }
  const btn = $('#paySend'), items = waItems, who = F(), l = forLink;
  const ready = () => { paymentOpen = false; waTotal(); validateOrder(false); };
  paymentOpen = true; btn.disabled = true; btn.textContent = 'Opening payment…';
  try {
    if (!l && !await codeStillGood(items, who)) return ready();
    S.write(S.K.buyer, who);
    const t = sumNow(who), row = orderRow('razorpay', items, t, who), pics = l ? [linkPic(l)] : items.map(picOf);
    if (l) row.items = [{ name: l.title, qty: 1, note: l.note, total: l.price }];
    const [, token] = await Promise.all([
      loadRazorpay().catch(() => { rzp = null; throw new Error('Could not open the payment page. Check your connection and try again.'); }),
      window.ACCOUNT.token()]);
    const o = await askPay(l ? { action: 'link_pay', token, code: l.code, expect: t.grand, customer: customerOf(who) } : { action: 'create', token, code: t.code, expect: t.grand, customer: customerOf(who, giftName(t)),
      items: items.map(it => ({ id: it.id, v: it.v, qty: it.qty, note: it.note, opts: it.opts || null })) });
    new window.Razorpay({
      key: o.key, order_id: o.order_id, amount: o.amount, currency: CFG.currency,
      name: CFG.brand.name, description: `Order ${o.ref}, ${t.pickup ? 'you collect it' : t.free ? 'free shipping' : `includes ${money(t.ship)} shipping`}`,
      /* a number Razorpay accepts skips its contact page. It ignores made-up
         ones such as 9876543210, so a test with those still shows the page */
      prefill: { name: who.name, contact: '+91' + String(who.phone).replace(/\D/g, '').slice(-10), email: who.email },
      theme: { color: CFG.razorpay.themeColor },
      modal: { ondismiss: ready },
      handler: r => { ready(); paid(o, r, items, t, row, pics); },
    }).open();
  } catch (e) {
    ready(); toast(e.message, I.info, 7000);
    /* the link changed under them: show the page as it is now */
    if (l && e.why) { closePanels(); payLink = null; render(); }
  }
}

/* ---- a payment link from WhatsApp ------------------------ */
let payLink = null;                                  // the last one looked up, with its code
async function readLink(code) {
  const paint = () => { if (parse().seg[1] === code && $('#payPage')) { $('#payPage').outerHTML = V.payPage(payLink, window.ACCOUNT.user()); paintSign(sign, false); } };
  if (payLink?.code === code) return paint();
  try { payLink = { code, ...await askPay({ action: 'link', code }) }; }
  catch (e) { payLink = { code, state: e.why === 'gone' ? 'gone' : 'error', error: e.message }; }
  paint();
}

function bought(items, t, ref, how) {
  GA.event('purchase', { transaction_id: ref, currency: CFG.currency, value: t.grand, shipping: t.ship,
    coupon: t.code || undefined, affiliation: how,
    items: items.map(it => GA.item(S.byId(it.id), it.qty, S.variantText(S.byId(it.id), it.v))) });
  if (items === S.cart) S.clearCart();
}
/* the photo of the choice they made, or the drawing if it has none */
function picOf(it) {
  const p = S.byId(it.id), src = S.variantPhoto(p, it.v), hex = S.colourHex(p, it.v);
  return src ? `<img src="${esc(src)}" alt="" decoding="async">`
    : `<svg viewBox="0 0 200 200" aria-hidden="true"${hex ? ` style="--art-1:${hex}"` : ''}>${p.art}</svg>`;
}

/* What was ordered, where it goes, what happens next and who to ask. A
   guest has no other copy of this, so it repeats everything we hold.
   `sure` is false only while a payment is still being confirmed. */
function donePage({ icon, title, lede, row, pics, ref, track, pay, tab, sure = true }) {
  const [, won = '', note = row.customer.notes] = (row.customer.notes || '').match(/^Free gift: ([^|]+?)(?: \| ([\s\S]*)|$)/) || [];
  const c = { ...row.customer, notes: won && note === row.customer.notes ? '' : note }, t = row.totals, pickup = c.mode === 'Pickup', L = CFG.legal || {};
  const extra = i => [i.variant, ...(i.options ? Object.entries(i.options).map(([k, v]) => `${k}: ${/^https?:/.test(v) ? 'file attached' : v}`) : [i.note])]
    .filter(Boolean).map(x => `<small>${esc(x)}</small>`).join('');
  const sum = (label, value, cls = '') => `<div${cls ? ` class="${cls}"` : ''}><span>${label}</span><span class="num">${value}</span></div>`;
  const next = [
    pay === 'Not paid yet' ? ['We contact you', 'To confirm your order and arrange payment.'] : ['Order received', 'Your payment is with us.'],
    ['We print it', L.dispatchDays ? `Usually ready in ${esc(L.dispatchDays)} working days. Personalised pieces can take longer.` : 'Each piece is made after you order.'],
    pickup ? ['You collect it', 'We tell you when it is ready and where to come.']
      : ['We send it', `You get the courier tracking link${L.deliveryDays ? `. Delivery usually takes ${esc(L.deliveryDays)} working days` : ''}.`],
  ];
  $('#view').innerHTML = `<section class="band wrap"><div class="done done--big">${icon}
    <h2>${title}</h2>
    <p class="done__ref">Order number <b class="num">${esc(ref)}</b></p>
    <p class="lede">${lede}</p>
    ${track ? '<a class="btn btn--pay" href="#/account">Track this order</a>' : CFG.tracking?.guest
      ? `<a class="btn btn--pay" href="#/track?o=${encodeURIComponent(ref)}">Track this order</a><p class="quiet">Please save this order number. You need it, with your mobile number, to track the order.</p>`
      : '<p class="quiet">Please save this order number. You will need it if you contact us.</p>'}
    </div>
    <div class="receipt">
      <div class="receipt__side"><article class="order">
        <header><h3>What you ordered</h3><span class="order__pay${pay === 'Paid' ? ' on' : ''}">${pay}</span></header>
        <div>${row.items.map((i, n) => `<div class="line"><span class="line__art">${pics[n]}</span>
          <div><h4>${esc(i.name)}</h4>${extra(i)}<small>Quantity ${esc(i.qty)}</small></div>
          <div class="line__right"><b class="num">${money(i.total)}</b></div></div>`).join('')}</div>
        ${won ? `<p class="gift gift--got"><span>Free gift</span><b>${esc(won)}</b></p>` : ''}
        <div class="totals">
          ${sum('Subtotal', money(t.sub))}
          ${t.off ? sum(`Code ${esc(t.code)}`, '&minus;' + money(t.off), 'free') : ''}
          ${sum(pickup ? 'Collecting it yourself' : 'Shipping', t.ship ? money(t.ship) : 'Free')}
          <div class="grand"><span>Total</span><b class="num">${money(t.grand)}</b></div>
        </div>
      </article>
        ${sure ? `<article class="order"><h3>What happens next</h3>
          <ol class="nexts">${next.map(([h, p]) => `<li><b>${h}</b><span>${p}</span></li>`).join('')}</ol></article>` : ''}
      </div>
      <div class="receipt__side">
        <article class="order"><h3>${pickup ? 'Collecting it yourself' : 'Delivering to'}</h3>
          <address>${[c.name, ...(pickup ? [] : [c.address, c.landmark && 'Landmark: ' + c.landmark, [c.city, c.pin].filter(Boolean).join(' '), c.state]), c.phone, c.email]
            .filter(Boolean).map(esc).join('<br>')}</address>
          ${c.notes ? `<p class="quiet">Your note: ${esc(c.notes)}</p>` : ''}</article>
        <article class="order"><h3>Need help?</h3>
          <p class="quiet">To change something or ask a question, message us with your order number.</p>
          <div class="receipt__help">
            <button class="btn btn--wa btn--sm" type="button" data-askorder="${esc(ref)}">${I.wa}WhatsApp us</button>
            <a class="btn btn--ghost btn--sm" href="mailto:${esc(CFG.brand.email)}?subject=${encodeURIComponent('Order ' + ref)}">Email us</a>
            <a class="btn btn--ghost btn--sm" href="#/faq">Read the FAQ</a></div></article>
      </div>
    </div>
    <div class="hero__cta receipt__end"><a class="btn btn--ghost" href="#/shop">Continue shopping</a></div></section>`;
  document.title = tab + ' · ' + CFG.brand.name;
  scrollTo({ top: 0, behavior: 'instant' });
}

async function paid(o, r, items, t, row, pics) {
  payLink = null;                                    // asked for again, it will say that it is paid
  bought(items, t, o.ref, 'razorpay');
  if (t.off) window.PROMO.clear();
  closePanels(); paintCart(); badge();
  $('#view').innerHTML = `<section class="band wrap"><div class="done done--big">${I.info}
    <h2>Confirming your payment</h2><p class="lede">This takes a few seconds. Please keep this page open.</p></div></section>`;

  /* The customer has paid by now. If we cannot confirm it from here the
     webhook will, so this never tells them that it failed. */
  let sure = false;
  try {
    sure = !!(await askPay({ action: 'verify', order_id: r.razorpay_order_id, payment_id: r.razorpay_payment_id,
                             signature: r.razorpay_signature })).ref;
  } catch {}
  if (sure) confetti();
  donePage({ icon: sure ? I.check : I.info, row, pics, ref: o.ref, track: !!window.ACCOUNT.user(), sure,
    title: sure ? 'Thank you, your order is confirmed' : 'We are still confirming your payment',
    lede: sure ? 'Your payment has reached us and we will start on your order.'
      : `Please do not pay again. Keep order number <b>${esc(o.ref)}</b> and payment id <b>${esc(r.razorpay_payment_id)}</b>, and write to <a href="mailto:${esc(CFG.brand.email)}">${esc(CFG.brand.email)}</a> if you do not hear from us.`,
    pay: sure ? 'Paid' : 'Being confirmed', tab: sure ? 'Order confirmed' : 'Confirming payment' });
}

/* ===== RECORDING ==========================================
   A copy of every WhatsApp order goes to Supabase so the panel
   has something to show. It is what the customer asked for, not
   proof of payment. If it fails, the customer never notices.
   Paid orders are recorded by the `pay` function instead.      */
function orderRow(channel, items, totals, buyer) {
  return {
    channel,
    items: items.map(it => {
      const p = S.byId(it.id), l = S.lineTotal(it);
      return { id: it.id, name: p.name, qty: it.qty, variant: S.variantText(p, it.v),
               note: it.note || '', options: it.opts || null, unit: l.unit, total: l.net };
    }),
    totals: { sub: totals.sub, saved: totals.saved, ship: totals.ship, grand: totals.grand, count: totals.count,
              code: totals.code || '', off: totals.off || 0, grams: totals.grams },
    customer: customerOf(buyer, giftName(totals)),
  };
}
const recordOrder = (...order) => window.CATALOGUE.logOrder(orderRow('whatsapp', ...order));

/* ===== REVIEWS ============================================
   Anyone may write one; nobody may publish their own. The
   database enforces that, not this function.                 */
async function sendReview(id) {
  const name = $('#rv_name').value.trim();
  const body = $('#rv_body').value.trim();
  const fail = (el, msg) => { el.setAttribute('aria-invalid', 'true');
    const u = el.parentElement.querySelector('u'); if (u) u.textContent = msg;
    el.focus(); toast(msg, I.info); };
  if (name.length < 2) return fail($('#rv_name'), 'A name to put under it');
  if (body.length < 12) return fail($('#rv_body'), 'A sentence or two, so it helps someone');

  const btn = $('#rv_send'); btn.disabled = true; btn.textContent = 'Sending…';
  const row = await window.CATALOGUE.logReview({
    product_id: id, name, rating: +$('#rv_rating').value || 5,
    title: $('#rv_title').value.trim() || null, body,
  });
  const box = $('#revForm');
  if (box) box.outerHTML = `<div class="done done--sm">${I.check}
    <h4>Thank you — that is with us.</h4>
    <p class="quiet">We read every review before it goes up${row ? '' : ', and we will pick this one up shortly'}.</p></div>`;
  GA.event('review_submitted', { item_id: id });
}

/* ===== SHARE ============================================== */
async function share(id) {
  const p = S.byId(id);
  const url = location.origin + location.pathname + '#/p/' + id;
  const data = { title: `${p.name} · ${CFG.brand.name}`, text: p.blurb, url };
  if (navigator.share) { try { await navigator.share(data); return; } catch { return; } }
  try { await navigator.clipboard.writeText(url); toast('Link copied'); }
  catch { openWhatsApp(`${p.name} — ${money(p.price)}\n${p.blurb}\n${url}`); }
}

/* ===== BOOT =============================================== */
async function boot() {
  /* The browser restores the old scroll position on reload, and at that
     moment the page is only a header and a footer — so it lands at the
     bottom. Take the wheel, and give the empty page something its own
     height while the settings and the catalogue arrive. */
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  scrollTo({ top: 0, behavior: 'instant' });
  const view = $('#view');
  if (view && !view.innerHTML.trim()) view.innerHTML = V.booting();

  await window.SETTINGS.load();
  const signInError = await window.ACCOUNT.finish();   /* before the router reads the address */
  await window.CATALOGUE.load();       /* database first, files as the net */
  window.OCC_NOW = window.SETTINGS.current();
  window.CATALOGUE.arrange(window.OCC_NOW);
  applyTheme(null);
  window.SKIN?.fonts();
  window.SKIN?.cursors();
  window.SKIN?.brand();
  applySeo();
  showLegalLinks();
  fillBrand();
  prefillBuyer();
  paintCart(); badge();
  showAccount();
  render();
  if (signInError) toast(signInError, I.info, 6000);

  window.REVIEWBAR?.start();
  window.PROMO.start();
  window.GA.start();
  window.CUSTOM.wire();

  /* a phone should not scroll past four open columns to reach the bottom */
  if (matchMedia('(max-width: 720px)').matches) {
    $$('.foot__col').forEach((d, i) => { d.open = false; });
  }

  $('#toTop')?.addEventListener('click', () => scrollTo({ top: 0,
    behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' }));

  const bar = $('#topbar');
  const measure = () => document.documentElement.style.setProperty('--bar-h', bar.offsetHeight + 'px');
  measure(); addEventListener('resize', measure);
  const onScroll = () => bar.classList.toggle('stuck', scrollY > 8);
  addEventListener('scroll', onScroll, { passive: true }); onScroll();
  addEventListener('hashchange', render);
  /* some browsers hold a restore until the page is tall enough for it */
  addEventListener('load', () => { if (!location.hash.includes('#/')) scrollTo({ top: 0, behavior: 'instant' }); }, { once: true });

  /* reviews and sale counts land a moment after the catalogue: put them
     in place without redrawing the page under the customer's finger */
  document.addEventListener('joyshine:social', () => {
    $$('[data-social]').forEach(el => {
      const p = S.byId(el.dataset.social); if (!p) return;
      el.outerHTML = V.socialLine(p);
    });
    const revs = $('#revs');
    if (revs && pdp) revs.innerHTML = V.reviewBlock(pdp.p);
    const home = $('#homeRevs');
    if (home) home.innerHTML = V.pinnedReviews();
    $$('.card[data-id]').forEach(c => {
      const p = S.byId(c.dataset.id); if (!p) return;
      const line = c.querySelector('.card__social');
      const n = V.soldCount(p.id), rv = V.reviewsFor(p.id);
      if (!n && !rv.length) { line?.remove(); return; }
      const avg = rv.length ? (rv.reduce((t, r) => t + (+r.rating || 0), 0) / rv.length).toFixed(1) : '';
      const html = `${rv.length ? `${V.stars(Math.round(+avg))} <b>${avg}</b>` : ''}${
        rv.length && n ? '<span class="social__dot">·</span>' : ''}${n ? `${n} sold` : ''}`;
      if (line) line.innerHTML = html;
      else c.querySelector('.card__body h3')?.insertAdjacentHTML('afterend', `<p class="card__social">${html}</p>`);
    });
  });

  /* ---- clicks ---- */
  document.addEventListener('click', e => {
    const t = e.target;

    const sw = t.closest('.themer button'); if (sw) return setTheme(sw.dataset.set, true);
    if (t.closest('#openSearch') || t.closest('[data-opensearch]')) { e.preventDefault(); return openSearch(); }
    if (t.closest('[data-opencart]')) {
      e.preventDefault(); openPanel('#cartPanel');
      /* offline is fine here: it is checked again before ordering */
      window.PROMO.recheck().then(why => { if (why) { codeNote = why; paintCart(false); } }).catch(() => {});
      return;
    }
    if (t.closest('#scrim') || t.closest('[data-close]')) { if (t.closest('a')) { closePanels(); return; } e.preventDefault?.(); return closePanels(); }
    if (t.closest('[data-closepanel]')) return closePanels();

    const q = t.closest('[data-q]'); if (q && q.dataset.q && !q.dataset.i) { $('#q').value = q.dataset.q; return paintSearch(q.dataset.q); }
    const goq = t.closest('[data-goq]'); if (goq) return goSearch(goq.dataset.goq);
    if (t.closest('#clearSeen')) { S.write(S.K.seen, []); location.reload(); return; }

    const wish = t.closest('[data-wish]');
    if (wish) {
      const on = S.toggleWish(wish.dataset.wish);
      wish.classList.toggle('on', on);
      wish.innerHTML = on ? I.heartOn : I.heart;
      badge(); toast(on ? 'Saved to wishlist' : 'Removed from wishlist');
      if (parse().seg[0] === 'wishlist') render();
      return;
    }

    const sh = t.closest('[data-share]'); if (sh) return share(sh.dataset.share);
    if (t.closest('[data-waask]')) return openWhatsApp(
      `Hi ${CFG.brand.name}! I was looking for something on your website and could not find it.`);

    /* card buttons */
    const add = t.closest('[data-add]');
    if (add) { const p = S.byId(add.dataset.add);
      if (window.CUSTOM.has(p)) { toast('This one needs your details', I.info); location.hash = '#/p/' + p.id; return; }
      S.add(p.id, S.defaults(p));
      GA.event('add_to_cart', { currency: CFG.currency, value: p.price, items: [GA.item(p, 1)] });
      paintCart(false);
      window.FLY.toCart(add.closest('.card')?.querySelector('.card__art'), () => {
        badge(true); toast(`${p.name} added`);
      });
      return; }
    const buy = t.closest('[data-buy]');
    if (buy) { const p = S.byId(buy.dataset.buy);
      if (window.CUSTOM.has(p)) { location.hash = '#/p/' + p.id; return; }
      return openWA([{ id: p.id, v: S.defaults(p), note: '', qty: 1 }], true); }
    const wab = t.closest('[data-wa]');
    if (wab) { const p = S.byId(wab.dataset.wa);
      if (window.CUSTOM.has(p)) { location.hash = '#/p/' + p.id; return; }
      return openWA([{ id: p.id, v: S.defaults(p), note: '', qty: 1 }]); }
    /* card button: custom work goes to the file form, shelf pieces to their page to pick options */
    const quote = t.closest('[data-quote]'); if (quote) {
      const qp = S.byId(quote.dataset.quote);
      location.hash = qp && qp.cat !== 'custom' ? '#/p/' + qp.id : '#/custom?p=' + quote.dataset.quote; return; }

    /* pdp */
    if (t.id === 'pdpMainImg' && pdp) { openLightbox(); return; }
    const gi = t.closest('[data-gi]');
    if (gi && pdp) { pdpGo(+gi.dataset.gi); return; }
    const vb = t.closest('[data-v]');
    if (vb && pdp) { pdp.v = { ...pdp.v, [vb.dataset.v]: vb.dataset.val }; syncPdp(); return; }
    const pq = t.closest('[data-pq]');
    if (pq && pdp) { pdp.qty = Math.max(1, pdp.qty + +pq.dataset.pq); syncPdp(); return; }
    if (t.closest('#pdpAdd') && pdp) { if (pdpNeedsNote()) return;
      const it = pdpItem(); const name = pdp.p.name;
      S.add(it.id, it.v, it.note, it.qty, it.opts);
      window.CUSTOM.reset();
      GA.event('add_to_cart', { currency: CFG.currency, value: S.unitPrice(pdp.p, it.v) * it.qty,
                                items: [GA.item(pdp.p, it.qty, S.variantText(pdp.p, it.v))] });
      paintCart(false);
      window.FLY.toCart($('#pdpStage'), () => { badge(true); toast(`${name} added`); });
      return; }
    if (t.closest('#pdpBuy') && pdp) { if (pdpNeedsNote()) return; return openWA([pdpItem()], true); }
    if (t.closest('#pdpWa') && pdp)  { if (pdpNeedsNote()) return; return openWA([pdpItem()]); }
    if (t.closest('#pdpDesign') && pdp) return sendDesign();
    if (t.closest('[data-paygo]')) return window.ACCOUNT.user() ? openWA([], true, payLink) : render();
    if (t.closest('[data-payretry]')) { payLink = null; return render(); }
    if (t.closest('[data-payask]')) return openWhatsApp(`Hi ${CFG.brand.name}! My payment link does not work. Could you send me a new one?`);
    if (t.closest('[data-designagain]')) return openWhatsApp(designText);
    if (t.closest('#pdpAsk') && pdp) {
      return openWhatsApp(`*Price enquiry*\n\n${pdp.p.name}\n${S.variantText(pdp.p, pdp.v)}\nQuantity: ${pdp.qty}\n${location.href}\n\nSent from ${CFG.brand.name.toLowerCase()} website`);
    }
    if (t.closest('#pdpBulk2') && pdp) {
      return openWhatsApp(`*${CFG.whatsapp.bulkGreeting}*\n\n${pdp.p.name}\nQuantity: (tell us how many)\n${S.variantText(pdp.p, pdp.v)}\n\nSent from ${CFG.brand.name.toLowerCase()} website`);
    }

    /* custom print paths */
    const pick = t.closest('.pick[data-path]');
    if (pick) { if (pick.dataset.path !== cpath) { cpath = pick.dataset.path; paintPathFields(); } return; }
    if (t.closest('#cSend')) return sendCustom();
    const rv = t.closest('[data-rev]'); if (rv) return sendReview(rv.dataset.rev);

    /* cart lines */
    const qb = t.closest('[data-q][data-i]');
    if (qb) { const i = +qb.dataset.i; S.setQty(i, S.cart[i].qty + +qb.dataset.q); paintCart(); return; }
    const rm = t.closest('[data-rm]'); if (rm) { S.removeAt(+rm.dataset.rm); paintCart(); return; }
    const lt = t.closest('[data-later]'); if (lt) { S.toLater(+lt.dataset.later); paintCart(); toast('Saved for later'); return; }
    const bk = t.closest('[data-back]'); if (bk) { S.fromLater(+bk.dataset.back); paintCart(); return; }
    const rl = t.closest('[data-rmlater]'); if (rl) { S.later.splice(+rl.dataset.rmlater, 1); S.write(S.K.later, S.later); paintCart(); return; }

    if (t.closest('#payCart')) { closePanels(); return setTimeout(() => openWA(S.cart, true), 250); }
    if (t.closest('#waCart')) { closePanels(); return setTimeout(() => openWA(S.cart), 250); }
    if (t.closest('#waSend')) return sendOrder();
    if (t.closest('#paySend')) return payNow();
    if (t.closest('[data-signin]')) return signIn();
    const box = t.closest('[data-signplace]');
    if (box) {
      if (t.closest('[data-signsend]')) return askCode(box.querySelector('[data-signemail]').value);
      if (t.closest('[data-signcheck]')) return checkCode(box.querySelector('[data-signcode]').value);
      if (t.closest('[data-signagain]')) return askCode(sign.email);
      if (t.closest('[data-signother]')) { window.ACCOUNT.waForget(); return paintSign({ email: '' }); }
      if (t.closest('[data-wastart]')) return waStart();
      if (t.closest('[data-wacheck]')) return waCheck(box.querySelector('[data-wacode]').value);
    }
    if (t.closest('#acSignOut')) { window.ACCOUNT.signOut(); render(); toast('Signed out'); return; }
    if (t.closest('#acRetry')) return paintOrders();
    const ye = t.closest('[data-you]'); if (ye) { youEdit = ye.dataset.you; return paintYou(true); }
    const ra = t.closest('[data-rmaddr]'); if (ra) return removeAddress(ra);
    const ua = t.closest('[data-useaddr]'); if (ua) return useAddress(ua.dataset.useaddr);
    const ao = t.closest('[data-askorder]'); if (ao) return openWhatsApp(`Hi ${CFG.brand.name}! I have a question about my order ${ao.dataset.askorder}.`);
    if (t.closest('#f_locate')) return locateMe();
    if (t.closest('#dropCode')) { window.PROMO.clear(); codeNote = ''; paintCart(); toast('Code removed'); return; }

    if (t.closest('#engQuote') || t.closest('#engQuote2')) {
      return openWhatsApp(`*${CFG.engineering.whatsappGreeting}*\n\n` +
        `Part: \nQuantity: \nMaterial: \nFinish tolerance: \nNeeded by: \n\n` +
        `(attaching the file in this chat)\n\nSent from ${CFG.brand.name.toLowerCase()} engineering`);
    }
  });

  /* ---- inputs ---- */
  document.addEventListener('input', e => {
    const t = e.target;
    if (t.id === 'q') { paintSearch(t.value); return; }
    if (t.closest('#waForm')) {
      t.dataset.touched = '1';
      if (t.id === 'f_pin') { pinOk = ''; pinBad = ''; lookupPin(t.value.trim()); }
      /* once changed by hand it is no longer the saved address */
      if (t.closest('#addrBlock')) $$('[data-useaddr]').forEach(b => b.setAttribute('aria-pressed', 'false'));
      validateOrder(false); buildOrderPreview(); return;
    }
    if (t.closest('#customForm')) { t.removeAttribute('aria-invalid'); buildCustomPreview(); return; }
    if (t.closest('#acYou')) {
      t.removeAttribute('aria-invalid');
      if (t.id === 'a_pin') addrPin().then(ok => { if (ok === false) fieldSay('a_pin', 'No such PIN code in India'); });
      return;
    }
    if (t.id === 'pdpNote') { t.removeAttribute('aria-invalid'); t.parentElement.querySelector('u').textContent = ''; return; }
  });

  document.addEventListener('change', e => {
    if (e.target.id === 'c_file') { paintFile(); buildCustomPreview(); return; }
    const f = e.target.closest('[data-f]');
    if (f) {
      const { path, q } = parse();
      const next = { ...q, [f.dataset.f]: f.value };
      Object.keys(next).forEach(k => !next[k] && delete next[k]);
      const qs = new URLSearchParams(next).toString();
      location.hash = '#' + path + (qs ? '?' + qs : '');
      return;
    }
    if (e.target.name === 'mode') {
      const del = e.target.value === 'Delivery';
      $('#addrBlock').hidden = !del;
      $('#waSaved').hidden = !del || !$('#waSaved').innerHTML;
      ['f_pin', 'f_flat', 'f_addr', 'f_city', 'f_state'].forEach(id => $('#' + id).disabled = !del);
      validateOrder(false); buildOrderPreview();
    }
  });

  document.addEventListener('submit', e => {
    e.preventDefault();
    if (e.target.id === 'waForm') paying ? payNow() : sendOrder();
    if (e.target.id === 'customForm') sendCustom();
    if (e.target.id === 'searchForm') goSearch($('#q').value);
    if (e.target.id === 'codeForm') applyCode();
    if (e.target.id === 'trackForm') findOrder();
    if (e.target.id === 'nameForm') saveName(e.target);
    if (e.target.id === 'addrForm') saveAddress(e.target);
  });

  addEventListener('keydown', e => {
    if ($('.lb')) {
      if (e.key === 'Escape') closeLightbox();
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') pdpGo(pdpIndex() + (e.key === 'ArrowRight' ? 1 : -1));
      return;
    }
    if ((e.key === 'Enter' || e.key === ' ') && document.activeElement?.id === 'pdpMainImg' && pdp) { e.preventDefault(); openLightbox(); return; }
    /* without this, Enter in the sign-in box would send the order around it */
    if (e.key === 'Enter' && e.target.matches?.('[data-signemail],[data-signcode],[data-wacode]')) {
      e.preventDefault();
      if (e.target.matches('[data-wacode]')) return waCheck(e.target.value);
      return e.target.matches('[data-signcode]') ? checkCode(e.target.value) : askCode(e.target.value);
    }
    /* on an open dropdown Escape shuts the list, not the form behind it */
    if (e.key === 'Escape' && e.target.tagName !== 'OPTION') closePanels();
    if (e.key === '/' && !/input|textarea|select/i.test(document.activeElement.tagName)) { e.preventDefault(); openSearch(); }
  });
}

document.readyState === 'loading'
  ? document.addEventListener('DOMContentLoaded', boot)
  : boot();
})();
