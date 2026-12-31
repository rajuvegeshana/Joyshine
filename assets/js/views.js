/* ===========================================================
   VIEWS — every screen, rendered as a string. No state here.
   =========================================================== */
window.V = (() => {
'use strict';

const CFG = window.JOYSHINE;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
const money = n => S.money(n);

/* ---------- icons ----------------------------------------
   The set lives in assets/js/icons.js so the panel can show
   the same pictures while you swap them. */
const I = window.ICONS;

/* ---------- small pieces --------------------------------- */
const BADGES = [
  ['limited', 'Limited'], ['bestseller', 'Best Seller'], ['new', 'New'],
  ['trending', 'Trending'], ['personalised', 'Personalised'], ['madeinindia', 'Made in India'],
];
const badgeOf = p => { const b = BADGES.find(([t]) => S.has(p, t)); return b ? b[1] : ''; };

function art(p, hex, cls = '') {
  const imgs = S.variantImages ? S.variantImages(p, {}) : [];
  if (imgs.length) return `<img src="${esc(imgs[0])}" alt="${esc(p.name)}" loading="lazy">`;
  if (p.photo) return `<img src="${esc(p.photo)}" alt="${esc(p.name)}" loading="lazy">`;
  const style = hex ? ` style="--art-1:${esc(hex)}"` : '';
  return `<svg class="${cls}" viewBox="0 0 200 200" role="img" aria-label="${esc(p.name)}"${style}>${p.art}</svg>`;
}

/* the second photo, faded in on hover so a shopper sees another angle
   without opening the product. Only when there really is a second photo. */
function altPic(p) {
  const imgs = S.variantImages ? S.variantImages(p, {}) : [];
  return imgs.length > 1
    ? `<img class="card__alt" src="${esc(imgs[1])}" alt="" aria-hidden="true" loading="lazy">`
    : '';
}

/* "90 x 90 x 120 mm" when we know it, the old text if we only have that */
function dims(o) {
  if (o.l && o.b && o.h) return `${o.l} \u00d7 ${o.b} \u00d7 ${o.h} mm`;
  if (o.dim) return esc(o.dim);
  return esc(o.label || '');
}

/* what the customer has chosen, in words */
function selNow(p, v) {
  const opts = p.variants?.options || [];
  const bits = [];
  for (const opt of opts) {
    const chosen = v?.[opt.name];
    if (!chosen) continue;
    const val = opt.values.find(o => o.k === chosen);
    if (!val) continue;
    if (opt.type === 'colour') {
      bits.push(`Colour <b>${esc(val.label)}</b>`);
    } else if (val.l && val.b && val.h) {
      bits.push(`${esc(opt.name)} <b>${esc(val.label)}</b> &nbsp;${val.l} \u00d7 ${val.b} \u00d7 ${val.h} mm`);
    } else {
      bits.push(`${esc(opt.name)} <b>${esc(val.label)}</b>`);
    }
  }
  return bits.join(' &nbsp;\u00b7&nbsp; ');
}

const priceBlock = p => {
  if (p.quote) return `<div class="price price--ask"><b>Price on request</b></div>`;
  const from = S.fromPrice ? S.fromPrice(p) : null;
  const show = from || p.price;
  return `<div class="price"><b class="num">${from ? 'From ' : ''}${money(show)}</b>${!from && p.was
      ? `<s class="num">${money(p.was)}</s><em>${Math.round((1 - p.price / p.was) * 100)}% off</em>` : ''}</div>`;
};

const swatches = p => {
  const opts = p.variants?.options || [];
  const colOpt = opts.find(o => o.type === 'colour');
  if (!colOpt) return '';
  return `<div class="dots" aria-hidden="true">${colOpt.values.slice(0, 5)
    .map(c => `<i style="background:${c.hex || '#ccc'}"></i>`).join('')}${colOpt.values.length > 5
    ? `<u>+${colOpt.values.length - 5}</u>` : ''}</div>`;
};

function card(p, i = 0) {
  const b = badgeOf(p);
  return `<article class="card r" style="--d:${(i % 6) * 55}ms" data-id="${p.id}">
    ${b ? `<span class="card__tag">${esc(b)}</span>` : ''}
    <div class="card__acts">
      <button class="heart" data-share="${p.id}" aria-label="Share ${esc(p.name)}">${ico('share')}</button>
      <button class="heart${S.inWish(p.id) ? ' on' : ''}" data-wish="${p.id}"
        aria-label="${S.inWish(p.id) ? 'Remove from' : 'Save to'} wishlist">${S.inWish(p.id) ? I.heartOn : I.heart}</button>
    </div>
    <div class="card__art">${art(p)}${altPic(p)}</div>
    <div class="card__body">
      <span class="card__cat">${esc(S.catName(p.cat))}</span>
      <h3><a class="card__link" href="#/p/${p.id}">${esc(p.name)}</a></h3>
      ${(() => { const n = soldCount(p.id); const rv = reviewsFor(p.id);
        if (!n && !rv.length) return '';
        const avg = rv.length ? (rv.reduce((t, r) => t + (+r.rating || 0), 0) / rv.length).toFixed(1) : '';
        return `<p class="card__social">${rv.length ? `${stars(Math.round(+avg))} <b>${avg}</b>` : ''}${
          rv.length && n ? '<span class="social__dot">·</span>' : ''}${n ? `${n} sold` : ''}</p>`;
      })()}
      <div class="card__swatch">${swatches(p)}</div>
      <div class="card__foot">
        ${priceBlock(p)}
        ${p.personalise ? `<span class="hint">${I.spark}${esc(p.personalise.label)}</span>` : ''}
        <div class="card__buys">
          ${/* one row of controls on every card, so a row of cards lines up; Buy now
               lives on the product page, where colour and size are chosen first */ p.quote
            ? `<button class="btn btn--wa btn--sm" data-quote="${p.id}">${ico('wa')}Ask for price</button>`
            : S.byDesign(p) ? `<button class="btn btn--pay btn--sm" data-quote="${p.id}">Make it yours</button>`
            : `<button class="btn btn--pay btn--sm" data-add="${p.id}">Add to cart</button>${!S.byWhatsApp(p) ? '' : `
               <button class="btn btn--wa btn--sm card__wa" data-wa="${p.id}" aria-label="Order ${esc(p.name)} on WhatsApp" title="Order on WhatsApp">${ico('wa')}</button>`}`}
        </div>
      </div>
    </div>
  </article>`;
}

const grid = list => `<div class="grid">${list.map(card).join('')}</div>`;

function railBlock(title, note, list, href) {
  if (!list.length) return '';
  return `<section class="band band--tight">
    <div class="wrap">
      <div class="headrow headrow--rail">
        <div><h2 class="r">${esc(title)}</h2>${note ? `<p class="quiet r" style="--d:60ms">${esc(note)}</p>` : ''}</div>
        ${href ? `<a class="linky r" href="${href}" style="--d:90ms">See all</a>` : ''}
      </div>
    </div>
    <div class="rail" tabindex="0" aria-label="${esc(title)}">
      <div class="rail__track">${list.map(card).join('')}</div>
    </div>
  </section>`;
}

/* the Custom shelf holds bespoke work, not stock, so its tile opens the
   custom-print page rather than an empty product grid */
const catHref = id => (id === 'custom' ? '#/custom' : `#/c/${id}`);
const catCard = (c, i) => `<a class="catcard r" style="--d:${i * 50}ms" href="${catHref(c.id)}">
    <span class="catcard__art">${art({ name: c.name, art: window.ART[({
      home:'planter', puja:'barni', desk:'organizer', kids:'minis',
      gifts:'giftbox', keys:'keys', light:'lamp', custom:'upload' })[c.id]] })}</span>
    <span class="catcard__t"><b>${esc(c.name)}</b><span>${esc(c.note)}</span></span>
  </a>`;

/* every icon the panel is allowed to replace is wrapped, so a new
   one can be dropped in without touching any of this */
const ico = name => `<span data-ico="${name}">${I[name] || ''}</span>`;

const W = (k, fallback) => (window.KIT ? window.KIT.word(k, fallback) : fallback);

const empty = (title, line, cta) => `<div class="empty"><span data-spark>${I.horn}</span>
  <h4>${esc(title)}</h4><p>${esc(line)}</p>${cta || ''}</div>`;

/* the first moment, before the settings and catalogue land */
const booting = () => `<div class="booting" aria-busy="true" aria-live="polite">
  <div class="booting__art">${I.horn}</div>
  <p class="quiet">Warming the print bed…</p>
</div>`;

/* ---------- HOME ----------------------------------------- */
const RAIL_MIN = 4;
/* The homepage only shows shelves with enough on them to be worth a click.
   A shelf with one piece, or the Custom shelf (it has its own hero button),
   stays reachable from the shop filters and comes back here by itself once
   it holds two or more. */
function homeCats() {
  const live = window.PRODUCTS.filter(p => !p.hidden);
  return window.CATEGORIES.filter(c => c.id !== 'custom' && live.filter(p => p.cat === c.id).length >= 2);
}

/* A new product, announced above everything else on the home page. */
function launchBanner() {
  const b = CFG.marketing?.launch, p = b?.on && S.byId(b.product);
  if (!p || p.hidden) return '';
  const art = b.art?.for === p.id ? b.art : null;
  const pic = art ? '' : S.variantImages(p, {})[0], to = `#/p/${esc(p.id)}`;
  return `<section class="launch${art ? ' launch--' + esc(art.style) : pic ? '' : ' launch--plain'}" aria-label="New product">
    ${art ? `<picture class="launch__scene" aria-hidden="true"><source media="(min-width: 480px)" srcset="${esc(art.wide)}" width="2600" height="520"><img src="${esc(art.phone)}" alt="" width="1040" height="480" fetchpriority="high"></picture>` : ''}
    <a class="launch__all" href="${to}" tabindex="-1" aria-hidden="true"></a>
    <div class="wrap launch__copy">
      <p class="launch__tag">${esc(b.eyebrow || 'Just launched')}</p>
      <h2>${esc(b.title || p.name)}</h2>
      <p class="lede">${esc(b.body || p.blurb || '')}</p>
      <div class="launch__go">
        <a class="btn btn--pay" href="${to}">${esc(b.cta || 'Shop now')}</a>
        <p><span>${esc(p.name)}</span>${p.quote || !p.price ? '' : `<b class="num">${S.fromPrice(p) ? 'From ' : ''}${money(S.fromPrice(p) || p.price)}</b>`}</p>
      </div>
    </div>
    ${pic ? `<div class="launch__pic" aria-hidden="true"><img src="${esc(pic)}" alt="" width="1200" height="1200" fetchpriority="high"></div>` : ''}
  </section>`;
}
/* drawn first, then taken over by hero3d.js */
const printerBox = () => `<div class="printer r" style="--d:120ms" aria-hidden="true">
        <div class="printer__glow"></div><div class="printer__bed"></div>
        <div class="sparkles" id="sparkles"></div>
        <div class="printer__art"><svg viewBox="0 0 200 200"><g class="build">
          <ellipse cx="100" cy="182" rx="54" ry="7" fill="var(--art-4)" opacity=".18"/>
          <rect x="62" y="156" width="76" height="24" rx="8" fill="var(--art-4)" opacity=".85"/>
          <rect x="68" y="150" width="64" height="8" rx="4" fill="var(--art-4)" opacity=".55"/>

          <!-- the mane, behind the neck -->
          <path d="M132 52c14 6 20 20 16 32 10 8 10 24 1 32 8 10 4 26-6 32-4 3-9 4-13 4l-4-14c8-2 12-10 8-16-3-5-9-6-13-4l-3-13c9-2 13-10 10-16-3-5-9-7-14-5l-2-13c8-2 12-9 10-15-2-5-7-8-13-7z"
                fill="var(--art-2)" opacity=".92"/>

          <!-- head and neck: one silhouette, facing left -->
          <path d="M118 152c0-22 2-36-4-48-7-15-24-20-39-13-9 4-17 0-19-8-2-9 4-17 13-19 8-2 13-7 16-14 6-15 20-24 36-21 18 3 29 17 31 35 2 21-5 38-9 53-4 14-5 24-4 35z"
                fill="var(--art-1)"/>
          <!-- the lit side -->
          <path d="M118 152c0-22 2-36-4-48-5-11-16-17-28-16l-4-36c6-9 16-15 28-13 18 3 29 17 31 35 2 21-5 38-9 53-4 14-5 24-4 35z"
                fill="var(--art-3)" opacity=".28"/>

          <!-- ear -->
          <path d="M124 40l6-20 12 17z" fill="var(--art-1)"/>
          <path d="M127 38l3-11 6 9z" fill="var(--art-4)" opacity=".25"/>

          <!-- horn -->
          <path d="M100 42 112 2l14 42z" fill="var(--art-3)"/>
          <path d="M106 34h15M109 26h13M112 18h10M114 11h7" stroke="var(--art-4)" stroke-width="2.4"
                stroke-linecap="round" opacity=".35" fill="none"/>

          <!-- face -->
          <circle cx="104" cy="62" r="4" fill="var(--art-4)"/>
          <circle cx="105.6" cy="60.6" r="1.3" fill="#fff" opacity=".85"/>
          <ellipse cx="88" cy="78" rx="9" ry="6" fill="var(--art-2)" opacity=".45"/>
          <circle cx="66" cy="72" r="2.6" fill="var(--art-4)" opacity=".7"/>
          <path d="M60 80q8 5 15 1" stroke="var(--art-4)" stroke-width="3" fill="none" stroke-linecap="round" opacity=".55"/>

          <!-- printed layers over the whole build -->
          <path d="M118 152c0-22 2-36-4-48-7-15-24-20-39-13-9 4-17 0-19-8-2-9 4-17 13-19 8-2 13-7 16-14 6-15 20-24 36-21 18 3 29 17 31 35 2 21-5 38-9 53-4 14-5 24-4 35z"
                fill="url(#layerlines)" opacity=".5"/>
          <rect x="62" y="156" width="76" height="24" rx="8" fill="url(#layerlines)" opacity=".4"/>
        </g></svg></div>
        <div class="printer__nozzle"></div>
        <div class="printer__hud"><span>Now printing · <b data-hud>Unicorn</b></span><span>Bed <b>60°C</b></span></div>
      </div>`;

function home() {
  const bright = window.BRIGHT?.on();
  /* at New Year the new pieces come first, straight under the banner */
  const fresh = bright && window.NEWYEAR?.on() ? railBlock('New for the New Year', 'Our newest pieces, printed after you order.', window.NEWYEAR.fresh(), '#/shop?tag=new') : '';
  return `
  ${bright ? window.BRIGHT.top({ fresh, launch: launchBanner(), printer: printerBox(), cats: homeCats() }) : `${launchBanner()}
  <section class="hero wrap">
    <div class="hero__grid">
      <div class="hero__copy">
        <p class="eyebrow r"><span data-origin>${esc(CFG.brand.origin)}</span><span class="chip chip--theme" data-themenote></span></p>
        <h1 class="r" style="--d:70ms">Creative things<br>for a brighter<em>everyday.</em></h1>
        <p class="lede r" style="--d:140ms">${esc(CFG.brand.blurb)}</p>
        <div class="hero__cta r" style="--d:210ms">
          <a class="btn btn--pay" href="#/shop">${ico('bolt')}Shop products</a>
          <a class="btn btn--ghost" href="#/custom"><span data-spark>${I.spark}</span>Create something custom</a>
        </div>
        <dl class="hero__facts r" style="--d:280ms">
          <div class="fact"><b class="num">${window.PRODUCTS.filter(p => !p.hidden).length}</b><span>things to print</span></div>
          <div class="fact"><b class="num">0.05<span style="font-size:.6em">mm</span></b><span>finest layer</span></div>
          <div class="fact"><b class="num">2-4</b><span>days to dispatch</span></div>
          <div class="fact"><b>Your design</b><span>printed too</span></div>
        </dl>
      </div>
      ${printerBox()}
    </div>
  </section>

  <div class="strip" aria-hidden="true"><div class="strip__track" id="stripTrack"><span>${esc(W('strip', 'Hand finished'))}</span><span>Hand finished</span><span>Made to order</span><span>Free shipping over <i data-freeabove></i></span>${S.canPay() ? '<span>UPI, card, netbanking</span>' : ''}<span>Or just WhatsApp us</span><span>Your design printed too</span></div></div>

  <section class="band band--tight wrap" id="cats">
    <div class="headrow"><div><p class="eyebrow r">Browse</p><h2 class="r" style="--d:60ms">${esc(W('browse', 'Shop by shelf.'))}</h2></div></div>
    <div class="cats">${homeCats().map(catCard).join('')}</div>
  </section>

  ${occasionBanner()}`}

  ${CFG.rails.map(r => {
    if (fresh && (r.kind === 'new' || r.kind === 'festival')) return '';   /* the gifts have a row of their own */
    const list = S.rail(r);
    /* a rail of one or two cards fills a whole band with the same few pieces
       already shown above, which made the page long and repetitive */
    if (r.kind !== 'recent' && list.length < RAIL_MIN) return '';
    const o = window.OCC_NOW;
    const title = r.kind === 'festival' ? (o ? o.name : '') : r.title;
    const note  = r.kind === 'festival' ? (o ? o.banner.note : '') : r.note;
    const href  = r.kind === 'cat' ? `#/c/${r.cat}`
                : r.kind === 'under' ? `#/shop?max=${r.max}`
                : r.kind === 'recent' ? '' : `#/shop?tag=${r.badge || r.kind}`;
    return railBlock(title, note, list, href);
  }).join('')}

  ${bright ? window.BRIGHT.make() : ''}

  <section class="band wrap" id="how">
    <div class="headrow"><div><p class="eyebrow r">How it's made</p>
      <h2 class="r" style="--d:60ms">From file to doorstep.</h2>
      <p class="lede r" style="--d:120ms">Nothing sits in a warehouse. Each piece is printed after you order it, in the colour you chose, then finished by hand and posted from our studio.</p></div></div>
    <div class="how">
      ${[
        ['1-pick',  'Pick or ask', 'Buy off the shelf, or send a photo, an STL or a MakerWorld link and we quote it.'],
        ['2-slice', 'We slice it', 'Layer height, walls and infill chosen per piece. Lamps get thin walls, bookends get thick ones.'],
        ['3-print', 'It prints', 'Filament pieces come off the bed warm. Resin is washed, UV cured, then sanded by hand.'],
        ['4-pack',  'Packed and posted', `Recycled fill, boxed, tracked. Dispatch in ${esc(CFG.legal?.dispatchDays || '2-4')} working days.`],
      ].map(([pic, h, p]) => `<div class="how__row">
        <div class="how__art r" aria-hidden="true"><img src="assets/img/how/${pic}.jpg" alt="" loading="lazy" decoding="async"></div>
        <div class="how__text r" style="--d:90ms"><h3>${h}</h3><p>${p}</p></div>
      </div>`).join('')}
    </div>
    <a class="linky r" href="#/about" style="margin-top:2.5rem;display:inline-block">More about the studio</a>
  </section>

  <div id="homeRevs">${pinnedReviews()}</div>
  ${reviewsBlock()}
  ${trustStrip()}`;
}

/* Every line here is read from settings the owner controls, so the strip can
   never promise something the shop does not do. Returns only appear once the
   policy pages are published; card payment only once a live Razorpay key is set. */
function trustItems() {
  const L = CFG.legal || {};
  return [
    [esc(CFG.brand.origin), 'Designed and printed here'],
    ['Made to order', L.dispatchDays ? `Dispatched in ${esc(L.dispatchDays)} working days` : 'Printed after you order'],
    [`Free over ${money(CFG.shipping.freeAbove)}`, S.shipWords().short],
    L.published && L.returnDays ? [`${esc(L.returnDays)}-day returns`, 'On unused shelf items'] : null,
    S.canPay() ? ['UPI, card, netbanking', 'Checkout by Razorpay'] : null,
    ['Ask us on WhatsApp', '<span id="waNumber2"></span>'],
  ].filter(Boolean);
}
const trustGrid = (items, cls = '') => `<div class="trust${cls} r">
    ${items.map(([b, s]) => `<div><b>${b}</b><span>${s}</span></div>`).join('')}
  </div>`;
function trustStrip() {
  return `<section class="band band--tight wrap">${trustGrid(trustItems())}</section>`;
}

/* what happens when the design comes first, on the product page and after sending */
const designSteps = () => `<ol class="nexts">
  <li><b>Send us your details</b><span>WhatsApp opens with everything filled in. You press send.</span></li>
  <li><b>We send you the design</b><span>You see a picture of it on WhatsApp and tell us if anything should change.</span></li>
  <li><b>You approve it and pay</b><span>We send a payment link. Sign in, add your address and pay on this website.</span></li>
  <li><b>We print and send it</b><span>You can follow the order in your account.</span></li></ol>`;

/* ---------- PAYING FOR AN APPROVED DESIGN -----------------
   `l` is what the server said about the link. The price shown is only a
   copy: the server uses its own when the payment is opened. */
function payPage(l, user) {
  const wrap = body => `<section class="band band--tight wrap" id="payPage">${body}</section>`;
  if (!l) return wrap('<p class="quiet" role="status">Opening your payment link…</p>');
  if (l.state !== 'open') {
    const [h, t] = { paid: ['This has been paid', 'There is nothing more to pay. The order is in the account that paid for it.'],
      old: ['This link has expired', 'Message us and we will send you a new one.'], off: ['This link was withdrawn', 'Message us and we will tell you what changed.'],
      gone: ['This link does not work', 'Check that the whole link was copied, or ask us for a new one.'] }[l.state]
      || ['We could not open this link', l.error || 'Please try again.'];
    return wrap(`<div class="done done--big">${l.state === 'paid' ? I.check : I.info}<h2>${h}</h2><p class="lede">${esc(t)}</p>
      <div class="hero__cta">${l.state === 'paid' ? '<a class="btn btn--pay" href="#/account">See your orders</a>'
        : l.state === 'error' ? '<button class="btn btn--pay" type="button" data-payretry>Try again</button>'
        : `<button class="btn btn--wa" type="button" data-payask>${I.wa}Message us</button>`}</div></div>`);
  }
  return wrap(`<div class="headrow"><div><p class="eyebrow">Your design is ready</p><h2>Pay for your order</h2></div></div>
    <div class="receipt">
      <div class="receipt__side"><article class="order">
        <h3>${esc(l.title)}</h3>
        ${l.picture ? `<img class="paypic" src="${esc(safeLink(l.picture))}" alt="The design you approved">` : ''}
        ${l.note ? `<p class="paynote">${esc(l.note)}</p>` : ''}
        <div class="totals"><div><span>Price</span><span class="num">${money(l.price)}</span></div>
          <div><span>Shipping</span><span>${l.delivered ? 'Included' : 'From your PIN code'}</span></div></div>
        <p class="quiet">Please read the names and spellings once more. We print exactly this.</p>
      </article></div>
      <div class="receipt__side"><article class="order">
        ${user ? `<h3>Address and payment</h3><p class="quiet">Signed in as ${esc(user.label)}. Next, tell us where it goes and pay by UPI, card or netbanking.</p>
          <button class="btn btn--pay btn--block" type="button" data-paygo>${ico('bolt')}Add address and pay</button>`
        : `<h3>Sign in to pay</h3><p class="quiet">It takes a minute, and it is how you follow the order afterwards. New here? The same box makes your account.</p>
          <div data-signplace></div>`}
      </article></div>
    </div>`);
}

/* An arrival window built only from the dispatch and courier days the owner
   set. Sundays are skipped because neither the studio nor most couriers
   move parcels on them. Quoted, unavailable and per-variant-timed pieces get
   no window: their timing is not known until someone says so. */
function arrivalLine(p, status, pt) {
  if (p.quote || S.byDesign(p) || pt || status === 'out-of-stock' || status === 'coming-soon') return '';
  const span = s => String(s || '').split('-').map(n => parseInt(n, 10)).filter(n => n >= 0);
  const [d0, d1 = d0] = span(CFG.legal?.dispatchDays), [c0, c1 = c0] = span(CFG.legal?.deliveryDays);
  if (d0 == null || c0 == null) return '';
  const after = n => { const d = new Date(); while (n > 0) { d.setDate(d.getDate() + 1); if (d.getDay() !== 0) n--; } return d; };
  const fmt = d => d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
  return `<p class="pdp__eta">Order today and it should reach you between <b>${fmt(after(d0 + c0))}</b> and <b>${fmt(after(d1 + c1))}</b>.</p>`;
}

/* the occasion banner — empty when nothing is running today */
function occasionBanner() {
  const o = window.OCC_NOW;
  if (!o) return '';
  const b = o.banner || {};
  const pic = { puja: 'diya', festival: 'toran', gift: 'giftbox', personalised: 'plaque',
                quirky: 'minis', keys: 'keys', desk: 'organizer', madeinindia: 'bust' }[o.tag] || 'giftbox';
  return `<section class="band band--tight wrap"><div class="promo r">
    <div>
      <p class="eyebrow">${esc(b.eyebrow || o.name)}</p>
      <h2>${esc(b.title || o.name)}</h2>
      <p class="lede">${esc(b.note || '')}</p>
      <a class="btn btn--pay" href="#/shop?tag=${esc(o.tag)}" style="margin-top:1.2rem">See the collection</a>
    </div>
    <div class="promo__art" aria-hidden="true">${art({ name: o.name, art: window.ART[pic] })}</div>
  </div></section>`;
}

/* reviews: real ones only. Add them to a product's reviews[] array. */
function reviewsBlock() {
  const all = window.PRODUCTS.flatMap(p => (p.reviews || []).map(r => ({ ...r, p })));
  if (!all.length) return '';
  return `<section class="band wrap"><div class="headrow"><div>
    <p class="eyebrow r">What our customers say</p><h2 class="r" style="--d:60ms">In their words.</h2></div></div>
    <div class="grid grid--rev">${all.slice(0, 6).map(r => `<blockquote class="rev r">
      <div class="stars" aria-label="${r.rating} out of 5">${'★'.repeat(r.rating)}${'☆'.repeat(5 - r.rating)}</div>
      <p>${esc(r.text)}</p><cite>${esc(r.name)} · ${esc(r.p.name)}</cite></blockquote>`).join('')}</div></section>`;
}

/* ---------- SHOP ----------------------------------------- */
function shop(q) {
  const cat = q.cat || '';
  const tag = q.tag || '';
  const max = q.max ? +q.max : 0;
  const mat = q.mat || '';
  const sort = q.sort || 'featured';

  let list = window.PRODUCTS.filter(p => !p.hidden);
  if (cat) list = list.filter(p => p.cat === cat);
  if (tag) list = list.filter(p => S.has(p, tag));
  if (max) list = list.filter(p => p.price > 0 && p.price <= max);
  if (mat) list = list.filter(p => (p.variants?.material || []).some(m => m.k === mat) || p.specs.Material.includes(mat));
  /* quoted items have no price, so they sit at the end of either sort */
  const q9 = p => p.quote ? Infinity : p.price;
  if (sort === 'low')  list = [...list].sort((a, b) => q9(a) - q9(b));
  if (sort === 'high') list = [...list].sort((a, b) => (b.quote ? -1 : b.price) - (a.quote ? -1 : a.price));
  if (sort === 'new')  list = [...list].sort((a, b) => (S.has(b, 'new') ? 1 : 0) - (S.has(a, 'new') ? 1 : 0));

  const c = window.CATEGORIES.find(x => x.id === cat);
  const heading = c ? c.name : tag ? ({ gift: 'Gift Ideas', festival: window.OCC_NOW?.name || 'Festival picks',  /* CFG.festival is gone; reading .name off it crashed every ?tag= link */
      personalised: 'Personalised',
      quirky: 'Cute & Quirky', bestseller: 'Best Sellers', trending: 'Trending', new: 'New Arrivals' }[tag] || 'Shop')
    : max ? `Under ${money(max)}` : 'Everything';

  return `<section class="band band--tight wrap">
    <div class="headrow">
      <div><p class="eyebrow r">${c ? 'Category' : 'Shop'}</p><h2 class="r" style="--d:60ms">${esc(heading)}</h2>
        ${c ? `<p class="quiet r" style="--d:100ms">${esc(c.note)}</p>` : ''}</div>
    </div>
  </section>

  <nav class="catbar" aria-label="Categories">
    <div class="catbar__in wrap">
      <a class="chip${!cat && !tag && !max ? ' on' : ''}" href="#/shop">All</a>
      ${window.CATEGORIES.map(x => `<a class="chip${cat === x.id ? ' on' : ''}" href="${catHref(x.id)}">${esc(x.name)}</a>`).join('')}
    </div>
  </nav>

  <section class="band band--tight wrap">
    <div class="filters">
      <span class="filters__n num">${list.length} product${list.length === 1 ? '' : 's'}</span>
      <div class="filters__g">
        <label class="sel"><span>Price</span>
          <select data-f="max">
            <option value="">Any</option>
            <option value="299"${max === 299 ? ' selected' : ''}>Under ${money(299)}</option>
            <option value="499"${max === 499 ? ' selected' : ''}>Under ${money(499)}</option>
            <option value="999"${max === 999 ? ' selected' : ''}>Under ${money(999)}</option>
          </select></label>
        <label class="sel"><span>Material</span>
          <select data-f="mat"><option value="">Any</option>
            ${['PLA', 'PGLA', 'ABS'].map(m => `<option${mat === m ? ' selected' : ''}>${m}</option>`).join('')}
          </select></label>
        <label class="sel"><span>Sort</span>
          <select data-f="sort">
            <option value="featured"${sort === 'featured' ? ' selected' : ''}>Featured</option>
            <option value="new"${sort === 'new' ? ' selected' : ''}>Newest</option>
            <option value="low"${sort === 'low' ? ' selected' : ''}>Price: low to high</option>
            <option value="high"${sort === 'high' ? ' selected' : ''}>Price: high to low</option>
          </select></label>
      </div>
    </div>
    ${list.length ? grid(list) : empty('Nothing on this shelf yet',
      'Try another category, or tell us what you were hoping to find.',
      '<a class="btn btn--wa btn--sm" href="#/custom">Ask Joyshine</a>')}
  </section>`;
}

/* ---------- PRODUCT -------------------------------------- */
function product(id, sel) {
  const p = S.byId(id);
  if (!p) return notFound();
  const v = sel || S.defaults(p);
  const hex = S.colourHex(p, v);
  const unit = S.unitPrice(p, v);
  const vp = S.variantPrice(p, v);
  const imgs = S.variantImages(p, v);
  const status = S.variantStatus ? S.variantStatus(p, v) : 'available';
  const pt = S.variantProcessingTime ? S.variantProcessingTime(p, v) : null;
  const related = window.PRODUCTS.filter(x => x.cat === p.cat && x.id !== p.id).slice(0, 6);
  const alsoLike = window.PRODUCTS.filter(x => x.cat !== p.cat && S.has(x, 'bestseller')).slice(0, 6);
  const opts = p.variants?.options || [];

  /* build option rows — each option becomes one row */
  const optRows = opts.map(opt => {
    const chosen = v[opt.name];
    if (opt.type === 'colour') {
      return `<div class="opt"><span class="opt__l">${esc(opt.name)}</span>
        <div class="opt__r" role="group">
          ${opt.values.map(o => {
            const gone = o.status === 'out-of-stock' || (o.stock != null && o.stock <= 0);
            return `<button class="sw${chosen === o.k ? ' on' : ''}${gone ? ' pill--gone' : ''}"
              data-v="${esc(opt.name)}" data-val="${esc(o.k)}" title="${esc(o.label)}"
              aria-label="${esc(o.label)}"${gone ? ' disabled' : ''}><i style="background:${o.hex || '#ccc'}"></i></button>`;
          }).join('')}
        </div></div>`;
    }
    return `<div class="opt"><span class="opt__l">${esc(opt.name)}${opt.name === 'Material'
      ? ` <button class="qmark" data-tip="PLA is the everyday choice. PGLA is tougher and glossier. ABS handles heat." aria-label="Material help">?</button>` : ''}</span>
      <div class="opt__r" role="group">
        ${opt.values.map(o => {
          const gone = o.status === 'out-of-stock' || (o.stock != null && o.stock <= 0);
          return `<button class="pill${chosen === o.k ? ' on' : ''}${gone ? ' pill--gone' : ''}"
            data-v="${esc(opt.name)}" data-val="${esc(o.k)}"${gone ? ' disabled' : ''}>
            <b>${esc(o.label || o.k)}</b>
            <span>${gone ? 'Out of stock' : (o.delta ? `+${money(o.delta)}` : (o.note || ''))}</span>
            ${o.stock != null && o.stock > 0 && o.stock <= 5 ? `<i class="pill__low">only ${o.stock} left</i>` : ''}
          </button>`;
        }).join('')}
      </div></div>`;
  }).join('');

  const mainImg = imgs.length
    ? `<img src="${esc(imgs[0])}" alt="${esc(p.name)}, open full screen" id="pdpMainImg" tabindex="0" loading="eager">`
    : (p.art ? `<svg class="pdp__art" viewBox="0 0 200 200"${hex ? ` style="--art-1:${esc(hex)}"` : ''}>${p.art}</svg>` : '');

  const thumbList = imgs.length > 1
    ? `<div class="pdp__thumbrow" id="pdpThumbs" role="list">
        ${imgs.map((url, i) => `<button class="thumb${i === 0 ? ' on' : ''}" data-gi="${i}" aria-label="Image ${i+1}">
          <img src="${esc(url)}" alt="" loading="lazy"></button>`).join('')}
      </div>`
    : '';

  return `<nav class="crumbs wrap"><a href="#/shop">Shop</a><i>/</i><a href="#/c/${p.cat}">${esc(S.catName(p.cat))}</a><i>/</i><span>${esc(p.name)}</span></nav>

  <section class="pdp wrap" data-id="${p.id}">
    <div class="pdp__media">
      <div class="pdp__stage" id="pdpStage">${mainImg}
        ${badgeOf(p) ? `<span class="card__tag">${esc(badgeOf(p))}</span>` : ''}
        <div class="pdp__acts">
          <button class="heart" data-share="${p.id}" aria-label="Share this">${ico('share')}</button>
          <button class="heart${S.inWish(p.id) ? ' on' : ''}" data-wish="${p.id}" aria-label="Save to wishlist">${S.inWish(p.id) ? I.heartOn : I.heart}</button>
        </div>
      </div>
      ${thumbList}
    </div>

    <div class="pdp__info">
      <span class="card__cat">${esc(S.catName(p.cat))}</span>
      <h1>${esc(p.name)}</h1>
      ${socialLine(p)}
      <p class="lede">${esc(p.blurb)}</p>
      ${p.story ? `<p class="story">${esc(p.story)}</p>` : ''}

      <div class="pdp__price">
        ${p.quote ? `<b>Quoted on WhatsApp</b>`
          : `<b class="num" id="pdpPrice">${money(unit)}</b>
             ${vp.was ? `<s class="num" id="pdpWas">${money(vp.was)}</s><em id="pdpOff">${Math.round((1 - vp.price / vp.was) * 100)}% off</em>` : `<s class="num" id="pdpWas" hidden></s><em id="pdpOff" hidden></em>`}`}
        <span class="quiet">${p.quote ? (p.cat === 'custom' ? 'Send the file, we price it' : 'Price on request') : S.byDesign(p) ? 'Inclusive of taxes. You see the design before you pay.' : 'Inclusive of taxes'}</span>
      </div>
      ${status === 'out-of-stock' ? `<p class="pdp__status pdp__status--oos">Out of stock</p>` : ''}
      ${status === 'made-to-order' ? `<p class="pdp__status pdp__status--mto">Made to order${pt ? ` &middot; ${esc(pt)}` : ''}</p>` : ''}
      ${status === 'coming-soon' ? `<p class="pdp__status pdp__status--cs">Coming soon</p>` : ''}
      <p class="pdp__proctime" id="pdpProcTime"${pt && status !== 'made-to-order' ? '' : ' hidden'}>${pt ? `Ships in ${esc(pt)}` : ''}</p>

      <div class="opts" id="pdpOpts">${optRows}</div>
      <p class="quiet sel__now">${selNow(p, v)}</p>

      ${window.CUSTOM.render(p)}
      ${S.byDesign(p) ? `<div class="cust">
        <p class="cust__h">Where we send your design</p>
        <label class="field"><span>Your name <i>*</i></span><input id="d_name" type="text" maxlength="80" autocomplete="name"><u></u></label>
        <label class="field"><span>WhatsApp number <i>*</i></span><input id="d_phone" type="tel" inputmode="tel" maxlength="16" autocomplete="tel" placeholder="98765 43210"><u></u></label>
      </div>` : ''}

      <div class="qtyrow">
        <div class="qty" data-pdpqty>
          <button data-pq="-1" aria-label="One fewer">&minus;</button>
          <span class="num" id="pdpQty">1</span>
          <button data-pq="1" aria-label="One more">+</button>
        </div>
        <span class="quiet" id="pdpBulk"></span>
      </div>

      <div class="pdp__buys">
        ${p.quote && p.cat === 'custom'
          ? `<a class="btn btn--wa btn--block" href="#/custom?p=${p.id}">${ico('wa')}Send your file for a quote</a>`
          /* a shelf piece without a price yet: ask about this exact item and
             options on WhatsApp, rather than the custom-file form */
          : p.quote
          ? `<button class="btn btn--wa btn--block" id="pdpAsk">${ico('wa')}Ask for a price on WhatsApp</button>`
          : S.byDesign(p)
          ? `<button class="btn btn--wa btn--block" id="pdpDesign"${status === 'out-of-stock' ? ' disabled' : ''}>${ico('wa')}Send my details on WhatsApp</button>`
          : S.byWhatsApp(p)
          ? `<button class="btn btn--pay btn--block" id="pdpAdd"${status === 'out-of-stock' ? ' disabled' : ''}>Add to cart</button>
             <button class="btn btn--wa btn--block" id="pdpWa">${ico('wa')}Order on WhatsApp</button>`
          : `<button class="btn btn--pay btn--block" id="pdpBuy"${status === 'out-of-stock' ? ' disabled' : ''}>${ico('bolt')}${S.canPay() ? 'Buy now' : 'Order now'}</button>
             <button class="btn btn--ghost btn--block" id="pdpAdd"${status === 'out-of-stock' ? ' disabled' : ''}>Add to cart</button>`}
      </div>
      ${S.byDesign(p) ? `<div class="pdp__how"><p><b>You see your design before you pay</b></p>${designSteps()}</div>` : ''}
      ${!p.quote && S.shipNote() ? `<p class="shipnote">${I.info}<span>${esc(S.shipNote())}</span></p>` : ''}
      ${arrivalLine(p, status, pt)}
      ${trustGrid(trustItems().filter(([b]) => !/WhatsApp/.test(b)), ' trust--pdp')}

      ${p.bulk ? `<details class="bulk">
        <summary><b>Need ${CFG.bulk.askAbove}+ pieces?</b></summary>
        <table><tbody>${CFG.bulk.tiers.map(t => `<tr><td>${t.min}${t.max ? `–${t.max}` : '+'}</td>
          <td class="num">${t.off ? `${t.off}% off` : 'list price'}</td></tr>`).join('')}</tbody></table>
        <button class="btn btn--wa btn--block" id="pdpBulk2">${ico('wa')}Request quote</button>
      </details>` : ''}

      <div class="acc">
        ${(() => {
          const d = p.details || {};
          const ship = (d.shipping || '').trim();
          /* build dimensions string — supports both new dims[] array and old scalar fields */
          let dimStr = '';
          if (d.dims && d.dims.length) {
            dimStr = d.dims.map(row => {
              const parts = [row.L && `L ${row.L} mm`, row.B && `B ${row.B} mm`, row.H && `H ${row.H} mm`].filter(Boolean);
              return (row.label ? row.label + ': ' : '') + parts.join(' × ');
            }).filter(Boolean).join('\n');
          } else {
            const dimParts = [d.dimL && `L ${d.dimL} mm`, d.dimB && `B ${d.dimB} mm`, d.dimH && `H ${d.dimH} mm`].filter(Boolean);
            dimStr = d.sizePreset ? (dimParts.length ? `${d.sizePreset} — ${dimParts.join(' × ')}` : d.sizePreset) : dimParts.join(' × ');
          }
          const rows = [
            ['Description', [p.blurb, p.story].filter(Boolean).join(' ')],
            ['Materials', d.materials],
            ['Dimensions', dimStr || d.dimensions],
            ['Care', d.care],
            ['Production', d.production],
            ['Shipping & returns', ship && ship + ' Unused shelf items can be returned within 7 days. Personalised and custom pieces cannot be returned once printed.'],
            p.personalise ? ['Customisation', `We print exactly what you type. ${p.personalise.max} characters max. Check spelling — a reprint is a new order.`] : null,
          ].filter(r => r && String(r[1] || '').trim());
          return rows.map(([t, b], i) => `<details${i === 0 ? ' open' : ''}>
            <summary>${esc(t)}</summary><div>${esc(b)}</div></details>`).join('');
        })()}
      </div>

      <div class="pdp__share">
        <span class="quiet">${esc(CFG.brand.origin)}</span>
      </div>

      <div class="revs" id="revs">${reviewBlock(p)}</div>
    </div>
  </section>

  ${railBlock('More from ' + S.catName(p.cat), '', related, `#/c/${p.cat}`)}
  ${railBlock('You may also like', '', alsoLike, '#/shop')}`;
}

/* ---------- reviews --------------------------------------
   Whatever came back from the database, plus anything written
   into the product itself, plus the form to add one.          */
function reviewsFor(id) {
  const fromDb = (window.REVIEWS || []).filter(r => r.product_id === id)
    .map(r => ({ name: r.name, rating: r.rating, text: r.body, title: r.title,
                 verified: r.verified, when: r.created_at }));
  const p = S.byId(id);
  const inline = (p && p.reviews || []).map(r => ({ name: r.name, rating: r.rating, text: r.text }));
  return fromDb.concat(inline);
}

const stars = n => `<span class="stars" aria-label="${n} out of 5">${'★'.repeat(n)}${'☆'.repeat(5 - n)}</span>`;

/* Only ever the real count, straight from the orders table. No
   number at all until somebody has actually bought one. */
function soldCount(id) {
  const s = (window.SALES || {})[id];
  return s && s.sold > 0 ? s.sold : 0;
}

function socialLine(p) {
  const n = soldCount(p.id);
  const revs = reviewsFor(p.id);
  const avg = revs.length ? revs.reduce((t, r) => t + (+r.rating || 0), 0) / revs.length : 0;
  const bits = [];
  if (revs.length) bits.push(`<a href="#revs" class="social__rev">${stars(Math.round(avg))}
    <b>${avg.toFixed(1)}</b> <i>(${revs.length})</i></a>`);
  if (n) bits.push(`<span class="social__sold">${n} ${n === 1 ? 'person has' : 'people have'} bought this</span>`);
  return bits.length ? `<p class="social" data-social="${esc(p.id)}">${bits.join('<span class="social__dot">·</span>')}</p>` : '<p class="social" data-social="' + esc(p.id) + '" hidden></p>';
}

function reviewOne(r) {
  return `<blockquote class="rev">
    <div class="rev__top">${stars(r.rating)}${r.verified ? '<span class="rev__ok">verified buyer</span>' : ''}</div>
    ${r.title ? `<b>${esc(r.title)}</b>` : ''}
    <p>${esc(r.text)}</p>
    <cite>${esc(r.name)}${r.when ? ` · ${new Date(r.when).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })}` : ''}</cite>
  </blockquote>`;
}

/* the ones the owner pinned in the panel, on the homepage */
function pinnedReviews() {
  const list = (window.REVIEWS || []).filter(r => r.pinned).slice(0, 6);
  if (!list.length) return '';
  return `<section class="band band--tight wrap">
    <div class="headrow"><div><p class="eyebrow r">In their words</p>
      <h2 class="r" style="--d:60ms">What came back to us.</h2></div></div>
    <div class="revwall">
      ${list.map((r, i) => `<figure class="rev rev--card r" style="--d:${i * 60}ms">
        <div class="rev__top">${stars(r.rating)}${r.verified ? '<span class="rev__ok">verified buyer</span>' : ''}</div>
        ${r.title ? `<b>${esc(r.title)}</b>` : ''}
        <p>${esc(r.body)}</p>
        <figcaption>${esc(r.name)}${r.product_id && S.byId(r.product_id)
          ? ` · <a href="#/p/${esc(r.product_id)}">${esc(S.byId(r.product_id).name)}</a>` : ''}</figcaption>
      </figure>`).join('')}
    </div>
  </section>`;
}

function reviewBlock(p) {
  const list = reviewsFor(p.id);
  const avg = list.length ? (list.reduce((n, r) => n + (+r.rating || 0), 0) / list.length) : 0;
  return `
    <div class="revs__head">
      <h3>Reviews</h3>
      ${list.length ? `<span class="revs__avg">${stars(Math.round(avg))} <b>${avg.toFixed(1)}</b>
        <i>from ${list.length} ${list.length === 1 ? 'review' : 'reviews'}</i></span>` : ''}
    </div>
    ${list.length ? list.map(reviewOne).join('')
      : '<p class="quiet">Nobody has written about this one yet. If you have it, you could be the first.</p>'}

    <details class="revform" id="revForm">
      <summary><span class="btn btn--ghost btn--sm">Write a review</span></summary>
      <div class="revform__in">
        <div class="row2">
          <label class="field"><span>Your name <i>*</i></span><input id="rv_name" type="text" placeholder="Aarohi M."><u></u></label>
          <label class="field"><span>Rating <i>*</i></span>
            <select id="rv_rating">
              <option value="5">5 — loved it</option><option value="4">4 — very good</option>
              <option value="3">3 — fine</option><option value="2">2 — not great</option>
              <option value="1">1 — no</option>
            </select></label>
        </div>
        <label class="field"><span>Headline</span><input id="rv_title" type="text" placeholder="Sturdier than it looks"><u></u></label>
        <label class="field"><span>Your review <i>*</i></span><textarea id="rv_body" placeholder="What you got, how it printed, how it has held up."></textarea><u></u></label>
        <button class="btn btn--pay btn--block" id="rv_send" type="button" data-rev="${esc(p.id)}">Send it in</button>
        <p class="quiet" style="font-size:.78rem;margin-top:.6rem">We read every one before it goes up, and we do not edit them.</p>
      </div>
    </details>`;
}

/* ---------- CUSTOM PRINT --------------------------------- */
/* Three small choices in one row, so the thing you came to do is on
   the first screen of a phone. Photos and 3D files share one choice:
   the form can tell them apart, so the customer should not have to. */
function custom(q) {
  const c = CFG.custom;
  const picks = [['file', I.up, 'Upload a file'], ['link', I.link, 'Paste a link'], ['idea', I.chat, 'Describe it']];
  /* these lists sit folded away, so they must start on "not sure":
     nobody should send us a size or colour they never saw */
  const opts = list => {
    const unsure = list.findIndex(s => /not sure|choose/i.test(s));
    return (unsure < 0 ? '<option value="">Not sure yet</option>' : '')
      + list.map((s, i) => `<option${i === unsure ? ' selected' : ''}>${esc(s)}</option>`).join('');
  };
  return `<section class="band band--tight wrap custom">
    <div class="headrow"><div>
      <p class="eyebrow r">Custom print</p>
      <h2 class="r" style="--d:60ms">Bring us something that doesn't exist yet.</h2>
      <p class="lede r" style="--d:120ms">Send a file, a link or an idea. We come back with a price in two to three days.</p>
    </div></div>

    <form class="cform r" id="customForm" novalidate>
      <div class="picks" role="group" aria-label="How would you like to start">
        ${picks.map(([k, ic, t]) => `<button class="pick" type="button" data-path="${k}" aria-pressed="false">${ic}<span>${t}</span></button>`).join('')}
      </div>

      <div id="pathFields" class="stack"></div>

      <div class="row2">
        <label class="field"><span>Name <i>*</i></span><input id="c_name" type="text" autocomplete="name" placeholder="Aarohi Menon"><u></u></label>
        <label class="field"><span>Mobile <i>*</i></span><input id="c_phone" type="tel" inputmode="numeric" autocomplete="tel" placeholder="98765 43210"><u></u></label>
      </div>

      <details class="fold">
        <summary>Size, colour and more <small>Optional</small></summary>
        <div class="stack">
          <div class="row3">
            <label class="field"><span>Size</span><select id="c_size">${opts(c.sizes)}</select></label>
            <label class="field"><span>Colour</span><select id="c_col">${opts(c.colours)}</select></label>
            <label class="field"><span>Material</span><select id="c_mat">${opts(c.materials)}</select></label>
          </div>
          <div class="row2 row2--keep">
            <label class="field"><span>Quantity</span><input id="c_qty" type="number" min="${c.minQty}" value="1"><u></u></label>
            <label class="field"><span>Needed by</span><input id="c_by" type="date"><u></u></label>
          </div>
          <label class="field"><span>Email</span><input id="c_email" type="email" autocomplete="email" placeholder="you@example.com"><u></u></label>
          <label class="field"><span>Notes</span><textarea id="c_notes" placeholder="Anything that helps: where it goes, how it is used, a size you have measured."></textarea><u></u></label>
        </div>
      </details>

      <button class="btn btn--wa btn--block" id="cSend" type="button">${ico('wa')}Send on WhatsApp</button>
      <p class="quiet cform__say">WhatsApp opens with your message ready. ${esc(c.turnaround)}.</p>

      <details class="fold fold--plain">
        <summary>See the message first</summary>
        <div class="preview" id="cPreview" aria-live="polite"></div>
      </details>
    </form>
  </section>`;
}

/* ---------- WISHLIST / FAQ / ABOUT ----------------------- */
function wishlist() {
  const list = S.wish.map(S.byId).filter(Boolean);
  return `<section class="band band--tight wrap">
    <div class="headrow"><div><p class="eyebrow r">Saved</p><h2 class="r" style="--d:60ms">Your wishlist</h2></div></div>
    ${list.length ? grid(list) : empty('Nothing saved yet',
      'Tap the heart on anything you like and it waits for you here.',
      '<a class="btn btn--pay btn--sm" href="#/shop">Explore products</a>')}
  </section>`;
}

/* ---------- ACCOUNT --------------------------------------- */
const STEPS = [['new', 'Received'], ['printing', 'Printing'], ['packed', 'Packed'], ['shipped', 'Shipped'], ['delivered', 'Delivered']];
const day = d => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

/* Used on the account page and inside the order form. It is not a
   <form> because the order form already is one and they cannot nest. */
function signBox(s = {}) {
  const A = window.ACCOUNT, busy = s.busy ? ' disabled' : '', bad = s.error ? ' aria-invalid="true"' : '';
  if (s.wa) return `<div class="signbox">
      <p><b>1.</b> Open WhatsApp and press send. The message is already written.</p>
      <a class="btn btn--wa" href="${esc(s.wa.link)}" target="_blank" rel="noopener">${I.wa}Open WhatsApp</a>
      <p><b>2.</b> We answer with a six-digit code. Type it here.</p>
      <label class="field"><span>Code</span><input data-wacode type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="8"${bad}${busy}><u role="alert">${esc(s.error || '')}</u></label>
      <button class="btn btn--pay" type="button" data-wacheck${busy}>${s.busy ? 'Checking…' : 'Sign in'}</button>
      <p class="signbox__more"><button class="linky" type="button" data-wastart${busy}>Start again</button>
        <button class="linky" type="button" data-signother${busy}>Sign in another way</button></p></div>`;
  const wa = A.by('whatsapp') && !s.sent
    ? `<button class="btn btn--wa" type="button" data-wastart${busy}>${I.wa}Continue with WhatsApp</button>${A.by('email') ? '' : `<u role="alert">${esc(s.error || '')}</u>`}` : '';
  const email = !A.by('email') ? '' : s.sent
    ? `<p>We sent a code to <b>${esc(s.email)}</b>. If it is not there in a minute, look in spam.</p>
       <label class="field"><span>Code</span><input data-signcode type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="12"${bad}${busy}><u role="alert">${esc(s.error || '')}</u></label>
       <button class="btn btn--pay" type="button" data-signcheck${busy}>${s.busy ? 'Checking…' : 'Sign in'}</button>
       <p class="signbox__more"><button class="linky" type="button" data-signagain${busy}>Send a new code</button>
         <button class="linky" type="button" data-signother${busy}>Use another email</button></p>`
    : `<label class="field"><span>Email</span><input data-signemail type="email" autocomplete="email" maxlength="254" placeholder="you@example.com" value="${esc(s.email || '')}"${bad}${busy}><u role="alert">${esc(s.error || '')}</u></label>
       <button class="btn ${wa ? 'btn--ghost' : 'btn--pay'}" type="button" data-signsend${busy}>${s.busy ? 'One moment…' : 'Email me a code'}</button>`;
  const google = A.by('google') && !s.sent
    ? `<button class="btn ${email ? 'btn--ghost' : 'btn--pay'}" type="button" data-signin>Continue with Google</button>` : '';
  return `<div class="signbox">${wa}${email}${google}</div>`;
}

/* the lines of an address, as they would be written on a parcel */
const addrText = a => [[a.flat, a.bldg, a.floor && a.floor + ' floor'].filter(Boolean).join(', '),
  [a.addr, a.area].filter(Boolean).join(', '), a.mark && 'Landmark: ' + a.mark,
  [a.city, a.pin].filter(Boolean).join(' '), a.state].filter(Boolean);

/* `edit` is '' to read, 'hello' on a first visit, 'name', 'new', or the id of an address */
function profileBox(p, edit = '') {
  const field = (id, label, val, more = '', req = false) =>
    `<label class="field"><span>${label}${req ? ' <i>*</i>' : ''}</span><input id="${id}" type="text" value="${esc(val || '')}" ${more}><u></u></label>`;
  const a = edit === 'new' ? { name: p.name, phone: p.phone } : p.addresses.find(x => x.id === edit);
  const names = ['Home', 'Work', 'Other'];
  const label = a?.label || names.find(n => !p.addresses.some(x => x.label === n)) || 'Other';

  return `
    ${edit === 'name' || edit === 'hello' ? `<form class="order" id="nameForm" novalidate>
        ${edit === 'hello' ? '<p><b>A little about you</b></p>' : ''}
        <p class="quiet">We fill these in for you when you order. Both are optional.</p>
        <div class="row2">
          ${field('a_myname', 'Your name', p.name, 'maxlength="80" autocomplete="name"')}
          ${field('a_myphone', 'Mobile number (optional)', p.phone, 'maxlength="16" inputmode="tel" autocomplete="tel" placeholder="98765 43210"')}
        </div>
        <div class="you__acts"><button class="btn btn--pay btn--sm" type="submit">Save details</button>
          <button class="btn btn--ghost btn--sm" type="button" data-you="">${edit === 'hello' ? 'Skip for now' : 'Cancel'}</button></div>
      </form>`
    : `<article class="order"><header><div><span class="quiet">Name</span><b>${esc(p.name) || 'Not added yet'}</b></div>
        <div><span class="quiet">Mobile</span><b>${esc(p.phone) || 'Not added yet'}</b></div>
        <button class="linky" type="button" data-you="name">${p.name || p.phone ? 'Change' : 'Add'} details</button></header></article>`}

    <h3 class="you__h">Saved addresses</h3>
    ${a ? `<form class="order" id="addrForm" novalidate>
        <div class="segs segs--3">${names.map(n => `<input type="radio" name="a_label" id="a_l${n}" value="${n}"${n === label ? ' checked' : ''}><label for="a_l${n}">${n}</label>`).join('')}</div>
        <div class="row2">
          ${field('a_name', 'Name', a.name, 'maxlength="80" autocomplete="name" placeholder="Who receives it"', true)}
          ${field('a_phone', 'Mobile', a.phone, 'maxlength="16" inputmode="tel" autocomplete="tel" placeholder="98765 43210"', true)}
        </div>
        <div class="row2">
          ${field('a_pin', 'PIN code', a.pin, 'maxlength="6" inputmode="numeric" autocomplete="postal-code" placeholder="560001"', true)}
          <label class="field"><span>Area / locality</span><select id="a_area"${a.area ? '' : ' disabled'}>${a.area ? `<option>${esc(a.area)}</option>` : '<option value="">Type your PIN first</option>'}</select><u></u></label>
        </div>
        <div class="row2">
          ${field('a_city', 'City / district', a.city, 'maxlength="60" autocomplete="address-level2"', true)}
          ${field('a_state', 'State', a.state, 'maxlength="60" autocomplete="address-level1"', true)}
        </div>
        <div class="row3">
          ${field('a_flat', 'Flat / house no.', a.flat, 'maxlength="40"', true)}
          ${field('a_bldg', 'Building', a.bldg, 'maxlength="80"')}
          ${field('a_floor', 'Floor', a.floor, 'maxlength="20"')}
        </div>
        ${field('a_addr', 'Street / road', a.addr, 'maxlength="200" autocomplete="street-address"', true)}
        ${field('a_mark', 'Landmark', a.mark, 'maxlength="120"')}
        <div class="you__acts"><button class="btn btn--pay btn--sm" type="submit">Save address</button>
          <button class="btn btn--ghost btn--sm" type="button" data-you="">Cancel</button></div>
      </form>`
    : `<div class="you__addrs">${p.addresses.map(x => `<article class="order">
          <header><b>${esc(x.label)}</b></header>
          <address>${[x.name, ...addrText(x), x.phone].filter(Boolean).map(esc).join('<br>')}</address>
          <div class="you__acts"><button class="linky" type="button" data-you="${esc(x.id)}" aria-label="Edit ${esc(x.label)} address">Edit</button>
            <button class="linky" type="button" data-rmaddr="${esc(x.id)}" aria-label="Delete ${esc(x.label)} address">Delete</button></div>
        </article>`).join('')}</div>
      ${p.addresses.length ? '' : '<p class="quiet">Save an address here and pick it with one tap when you order.</p>'}
      ${p.addresses.length < 2 ? `<button class="btn btn--ghost btn--sm you__add" type="button" data-you="new">Add ${p.addresses.length ? 'another' : 'an'} address</button>`
        : '<p class="quiet">You can save two addresses. Delete one to add another.</p>'}`}`;
}

/* one tap in the order form instead of typing it all again */
const savedPicks = (list, on) => `<span class="saved__h">Deliver to</span>${list.map(a =>
  `<button class="saved__b" type="button" data-useaddr="${esc(a.id)}" aria-pressed="${a.id === on}">
     <b>${esc(a.label)}</b><small>${esc([a.flat, a.bldg, a.addr, a.city].filter(Boolean).join(', '))}</small></button>`).join('')}`;

function account(sign) {
  const u = window.ACCOUNT.user();
  return `<section class="band band--tight wrap">
    <div class="headrow"><div><p class="eyebrow r">Your account</p><h2 class="r" style="--d:60ms">Your profile</h2>
      ${u ? `<p class="quiet">Signed in as ${esc(u.label)}</p>` : ''}</div>
      ${u ? '<button class="btn btn--ghost btn--sm" id="acSignOut">Sign out</button>' : ''}</div>
    ${u ? `<div id="acYou" class="you"></div>
      <h3 class="you__h">Your orders</h3>
      <div id="acOrders" class="orders" aria-live="polite"><p class="quiet">Looking up your orders…</p></div>`
      : `<div class="empty"><span data-spark>${I.user}</span><h4>Sign in to your profile</h4>
         <p>Follow your orders, and save your address so you only type it once.</p>
         <div data-signplace>${signBox(sign)}</div>
         <p class="quiet" style="margin-top:1.2rem">Orders placed while signed in appear here. ${CFG.tracking?.guest
           ? 'For any other order, <a class="linky" href="#/track">use its order number</a>.' : 'For anything earlier, ask us on WhatsApp.'}</p></div>`}
  </section>`;
}

/* ---------- TRACK AN ORDER WITHOUT SIGNING IN ------------- */
function track(q = {}) {
  return `<section class="band band--tight wrap">
    <div class="headrow"><div><p class="eyebrow r">Your order</p><h2 class="r" style="--d:60ms">Track an order</h2>
      <p class="quiet">Use the order number we gave you and the mobile number you ordered with.</p></div></div>
    <form class="order trackform" id="trackForm" novalidate>
      <div class="row2">
        <label class="field"><span>Order number</span><input id="t_ref" type="text" maxlength="20" autocapitalize="characters" autocomplete="off" placeholder="JS-7K2M9Q" value="${esc(q.o || '')}"><u></u></label>
        <label class="field"><span>Mobile</span><input id="t_phone" type="tel" inputmode="tel" maxlength="16" autocomplete="tel" placeholder="98765 43210"><u></u></label>
      </div>
      <button class="btn btn--pay" type="submit">Find my order</button>
    </form>
    <div id="trackOut" class="orders" aria-live="polite"></div>
  </section>`;
}

/* The courier's own updates, newest first. Only the last few are open. */
const clock = d => new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });
function journey(o) {
  const all = [...(o.journey || [])].reverse(); if (!all.length) return '';
  const li = e => `<li><b>${esc(e.say)}</b><span>${[clock(e.at), e.place].filter(Boolean).map(esc).join(' · ')}</span></li>`;
  const eta = o.eta && !['delivered', 'cancelled'].includes(o.status) && +new Date(o.eta + 'T23:59:59+05:30') > Date.now();
  return `<div class="journey">${eta ? `<p class="journey__eta">The courier expects to deliver by <b>${day(o.eta + 'T12:00:00+05:30')}</b></p>` : ''}
    <ol>${all.slice(0, 3).map(li).join('')}</ol>
    ${all.length > 3 ? `<details><summary>${all.length - 3} earlier ${all.length === 4 ? 'update' : 'updates'}</summary><ol>${all.slice(3).map(li).join('')}</ol></details>` : ''}</div>`;
}

/* only an https link is ever made clickable */
const safeLink = u => { try { return new URL(u).protocol === 'https:' ? u : ''; } catch { return ''; } };

function orderCard(o) {
  const steps = o.pickup ? STEPS.filter(([k]) => k !== 'shipped').map(([k, l]) => [k, k === 'packed' ? 'Ready to collect' : k === 'delivered' ? 'Collected' : l]) : STEPS;
  const at = steps.findIndex(([k]) => k === o.status);
  const when = Object.fromEntries((o.history || []).map(h => [h.status, h.at]));
  const link = safeLink(o.tracking_url);
  return `<article class="order">
    <header><div><b class="num">${esc(o.ref)}</b><span class="quiet">${day(o.created_at)}</span></div>
      <span class="order__pay${o.paid_at ? ' on' : ''}">${o.paid_at ? 'Paid' : o.channel === 'whatsapp' ? 'Ordered on WhatsApp' : 'Order placed'}</span></header>
    ${at < 0 ? `<p class="order__off">${o.status === 'cancelled' ? 'This order was cancelled.' : esc(o.status)}</p>`
      : `<ol class="steps${o.pickup ? ' steps--4' : ''}">${steps.map(([k, label], i) => `<li class="${i <= at ? 'on' : ''}"${i === at ? ' aria-current="step"' : ''}>
          <span>${label}</span>${i <= at && when[k] ? `<small class="num">${day(when[k])}</small>` : ''}</li>`).join('')}</ol>`}
    ${o.courier || o.tracking_no || link ? `<p class="order__ship">${[esc(o.courier), o.tracking_no ? `<b class="num">${esc(o.tracking_no)}</b>` : ''].filter(Boolean).join(' · ')}
      ${link ? `<a class="btn btn--ghost btn--sm" href="${esc(link)}" target="_blank" rel="noopener noreferrer">Track parcel</a>` : ''}</p>` : ''}
    ${journey(o)}
    <ul>${(o.items || []).map(i => `<li><span>${esc(i.name)} × ${esc(i.qty)}${i.variant ? `<small>${esc(i.variant)}</small>` : ''}</span><b class="num">${money(i.total)}</b></li>`).join('')}
      <li class="order__tot"><span>Total${o.totals?.ship ? ` with ${money(o.totals.ship)} shipping` : ''}</span><b class="num">${money(o.totals?.grand || 0)}</b></li></ul>
    ${o.channel === 'whatsapp' ? `<button class="linky" data-askorder="${esc(o.ref)}">Ask about this order</button>`
      : `<a class="linky" href="mailto:${esc(CFG.brand.email)}?subject=${encodeURIComponent('Order ' + o.ref)}">Ask about this order</a>`}
  </article>`;
}

const FAQ = [
  ['Orders', [
    /* a function, so it is read after the owner's settings have loaded */
    ['How do I order?', () => (S.canPay() ? 'Here on the website. Press Buy now, or fill your cart, then give us your address and pay by UPI, card or netbanking through Razorpay.'
      : 'Here on the website. Press Order now, or fill your cart, then give us your address and place the order. You pay nothing at that point: we contact you to confirm it and arrange payment.')
      + (window.PRODUCTS.some(S.byWhatsApp) ? ' A few pieces are ordered on WhatsApp instead, and their page says so.' : '')],
    ['How can I track my order?', () => (window.ACCOUNT.on() ? 'If you were signed in when you ordered, open Your orders from the person icon at the top. ' : '') + (CFG.tracking?.guest ? 'Otherwise open Track an order at the foot of the page, with your order number and mobile number. ' : '') + 'We send the courier tracking link on WhatsApp the day it ships. Reply to that thread any time for an update.'],
  ]],
  ['Custom printing', [
    ['Can I upload my own design?', 'Yes. Use the Custom Print page, then attach the image in WhatsApp when it opens. A photo or a rough sketch is enough to start.'],
    ['Can I send an STL?', 'Yes — STL, 3MF or OBJ. We check it slices cleanly before quoting. If it needs repair work we tell you first.'],
    ['Can I share a MakerWorld link?', 'Yes. Paste the model URL and we print it in the colours and size you want. We only print models whose licence allows it.'],
    ['How long does a custom print take?', 'Two to three days to quote, then three to seven days to print, depending on size and what is in the queue.'],
  ]],
  ['Products', [
    ['What materials do you use?', 'PLA for most decor, PGLA where it needs to be tougher and glossier, ABS where it has to handle heat, and resin for fine detail pieces.'],
    ['Can I choose the colour and size?', 'On most products, yes — the options are on the product page. If the combination you want is not listed, ask on WhatsApp.'],
    ['Will I see the layer lines?', 'On some pieces, yes, and that is deliberate. 3D printing builds in layers and fine lines are part of how it looks. We sand where it matters and leave them where they suit the piece.'],
  ]],
  ['Shipping', [
    ['How long does delivery take?', 'Dispatch in 2-4 working days, then two to six days by courier depending on your PIN code.'],
    ['Do you ship free?', () => `Yes, above ${money(CFG.shipping.freeAbove)}. Below that ${S.shipWords().long}.${S.shipWords().limit} Collecting it yourself is always free.`],
    ['How is it packed?', 'Recycled fill inside a rigid box. Lamps and resin pieces get a second inner box.'],
  ]],
  ['Returns', [
    ['Can I return something?', 'Unused shelf items, within 7 days, in their packaging. Message us on WhatsApp and we arrange the pickup.'],
    ['Can customised products be returned?', 'No — once a personalised or custom piece is printed it cannot be resold, so it cannot be returned. Please check spelling before you order.'],
  ]],
];

function faq() {
  return `<section class="band band--tight wrap">
    <div class="headrow"><div><p class="eyebrow r">Help</p><h2 class="r" style="--d:60ms">Questions, answered plainly.</h2></div></div>
    ${FAQ.map(([sec, qs]) => `<div class="faqsec r"><h3>${esc(sec)}</h3><div class="acc">
      ${qs.map(([q, a]) => `<details><summary>${esc(q)}</summary><div>${esc(typeof a === 'function' ? a() : a)}</div></details>`).join('')}
    </div></div>`).join('')}
    <div class="note r" style="margin-top:2rem">${ico('wa')}<span>Still stuck? Message us on WhatsApp — <b id="waNumber"></b> — and a human replies.</span></div>
  </section>`;
}

function about() {
  return `<section class="band band--tight wrap">
    <div class="headrow"><div><p class="eyebrow r">About</p>
      <h2 class="r" style="--d:60ms">Small things. Big joy.</h2>
      <p class="lede r" style="--d:120ms">Joyshine is a small studio in India making 3D-printed and handcrafted things for everyday life — a barni for the puja shelf, a lamp for a child's room, a keychain with your name on it.</p></div></div>
    <div class="steps">
      <div class="step r"><h3>Made to order</h3><p>Nothing sits in a warehouse. Your piece starts printing after you order, which is why it takes a few days and why you can change the colour.</p></div>
      <div class="step r" style="--d:80ms"><h3>Honest about the process</h3><p>3D printing leaves fine layer lines and small variations. We sand where it matters and tell you where it shows. No two pieces are identical.</p></div>
      <div class="step r" style="--d:160ms"><h3>Your ideas too</h3><p>Roughly a third of what leaves the studio is something a customer asked for that we had never made before.</p></div>
    </div>
    <div class="trust r">
      <div><b>${esc(CFG.brand.origin)}</b><span>Designed and printed here</span></div>
      <div><b>Free over ${money(CFG.shipping.freeAbove)}</b><span>${S.shipWords().short}</span></div>
      <div><b>7-day returns</b><span>On unused shelf items</span></div>
      <div><b id="waNumber2"></b><span>WhatsApp us any time</span></div>
    </div>
  </section>`;
}

/* ---------- ENGINEERING & PROTOTYPING -------------------- */
function engineering() {
  const E = CFG.engineering;
  if (!E || !E.active) return notFound();
  return `<section class="eng-hero wrap">
    <p class="eyebrow r">Service line<span class="chip chip--theme" data-themenote></span></p>
    <h1 class="r" style="--d:60ms">${esc(E.name)}</h1>
    <p class="lede r" style="--d:120ms">${esc(E.blurb)}</p>
    <div class="hero__cta r" style="--d:180ms">
      <button class="btn btn--pay" id="engQuote">${ico('bolt')}Get a part quoted</button>
      <a class="btn btn--ghost" href="#/custom?path=stl">${ico('up')}Send an STL</a>
    </div>
    <dl class="hero__facts r" style="--d:240ms">
      <div class="fact"><b class="num">24h</b><span>to quote</span></div>
      <div class="fact"><b class="num">2-7</b><span>days to parts</span></div>
      <div class="fact"><b class="num">1</b><span>minimum order</span></div>
      <div class="fact"><b>±0.3 mm</b><span>typical tolerance</span></div>
    </dl>
  </section>

  <section class="band band--tight wrap">
    <div class="headrow"><div><p class="eyebrow r">What we take on</p>
      <h2 class="r" style="--d:60ms">Parts, not ornaments.</h2></div></div>
    <div class="steps">
      ${E.services.map(([t, d], i) => `<div class="step r" style="--d:${i * 70}ms">
        <h3>${esc(t)}</h3><p>${esc(d)}</p></div>`).join('')}
    </div>
  </section>

  <section class="band band--tight wrap">
    <div class="headrow"><div><p class="eyebrow r">Materials</p>
      <h2 class="r" style="--d:60ms">Pick by what the part has to survive.</h2></div></div>
    <div class="tablewrap r">
      <table class="spectable">
        <thead><tr><th>Material</th><th>Class</th><th>Heat</th><th>Use it when</th></tr></thead>
        <tbody>${E.materials.map(([m, c, h, w]) => `<tr>
          <td><b>${esc(m)}</b></td><td>${esc(c)}</td><td class="num">${esc(h)}</td><td>${esc(w)}</td>
        </tr>`).join('')}</tbody>
      </table>
    </div>
    <p class="quiet r" style="margin-top:1rem;font-size:.82rem">Heat figures are the point the part starts to soften under light load, not a rating. Tell us the working temperature and we will pick for you.</p>
  </section>

  <section class="band band--tight wrap">
    <div class="headrow"><div><p class="eyebrow r">The boring, important numbers</p>
      <h2 class="r" style="--d:60ms">What the machines can hold.</h2></div></div>
    <div class="tablewrap r">
      <table class="spectable">
        <tbody>${E.specs.map(([k, v]) => `<tr><td><b>${esc(k)}</b></td><td>${esc(v)}</td></tr>`).join('')}</tbody>
      </table>
    </div>
  </section>

  <section class="band band--tight wrap">
    <div class="headrow"><div><p class="eyebrow r">How a job runs</p>
      <h2 class="r" style="--d:60ms">Four steps, no purchase order needed.</h2></div></div>
    <div class="steps">
      <div class="step r"><h3>Send the file</h3><p>STEP, STL, 3MF, IGES or a dimensioned drawing. A photo and a measurement works too.</p></div>
      <div class="step r" style="--d:80ms"><h3>We check it prints</h3><p>Wall thickness, overhangs, tolerances and orientation. We tell you what we would change before quoting.</p></div>
      <div class="step r" style="--d:160ms"><h3>Quote in 24 hours</h3><p>Price per part at your quantity, material options and a lead time. No minimum order.</p></div>
      <div class="step r" style="--d:240ms"><h3>Printed and checked</h3><p>Critical dimensions measured with calipers before it ships. We tell you what we measured.</p></div>
    </div>
    <div class="note r" style="margin-top:2rem">${I.info}<span>Your files are used for your job and nothing else. Ask and we will sign an NDA before you send anything.</span></div>
  </section>

  <section class="band band--tight wrap">
    <div class="promo r">
      <div>
        <p class="eyebrow">Ready when you are</p>
        <h2>Send us the part.</h2>
        <p class="lede">A quote costs nothing and takes a day. Bring a file, a sample or a sketch.</p>
        <div class="hero__cta" style="margin-top:1.2rem">
          <button class="btn btn--wa" id="engQuote2">${ico('wa')}Quote on WhatsApp</button>
          <a class="btn btn--ghost" href="#/">Back to the shop</a>
        </div>
      </div>
      <div class="promo__art" aria-hidden="true">${art({ name: 'Part', art: window.ART.organizer })}</div>
    </div>
  </section>`;
}

/* ---------- SEARCH RESULTS ------------------------------- */
function searchPage(q) {
  const res = S.search(q);
  return `<section class="band band--tight wrap">
    <div class="headrow"><div><p class="eyebrow r">Search</p>
      <h2 class="r" style="--d:60ms">${res.length ? `${res.length} result${res.length === 1 ? '' : 's'} for "${esc(q)}"` : `"${esc(q)}"`}</h2></div></div>
    ${res.length ? grid(res) : noResults(q)}
  </section>`;
}

function noResults(q) {
  const e = (CFG.errors || {}).noResults || {};
  return `<div class="dead r">
    <div class="dead__head">${e.art ? `<img src="${esc(e.art)}" alt="" style="width:88px">` : I.horn}
      <h3>${esc(e.title || 'We could not find that yet')}</h3>
      <p>${esc(e.body || '')}${q ? ` <b>You searched for "${esc(q)}".</b>` : ''}</p>
    </div>
    <div class="paths">
      <a class="path" href="#/custom?path=image&q=${encodeURIComponent(q)}"><span class="path__i">${ico('file')}</span><b>Upload your design</b><span class="path__d">A photo or sketch is enough to start.</span></a>
      <a class="path" href="#/custom?path=stl&q=${encodeURIComponent(q)}"><span class="path__i">${ico('up')}</span><b>Upload an STL</b><span class="path__d">STL, 3MF or OBJ. We check it and quote.</span></a>
      <a class="path" href="#/custom?path=link&q=${encodeURIComponent(q)}"><span class="path__i">${ico('link')}</span><b>Share a MakerWorld link</b><span class="path__d">We print it in your colours and size.</span></a>
      <a class="path" href="#/custom?path=idea&q=${encodeURIComponent(q)}"><span class="path__i">${ico('chat')}</span><b>Ask Joyshine</b><span class="path__d">Describe it. We will tell you if we can.</span></a>
    </div>
    <div class="dead__alt"><span class="quiet">Or try</span>
      ${S.POPULAR.slice(0, 5).map(t => `<button class="chip" data-q="${esc(t)}">${esc(t)}</button>`).join('')}</div>
  </div>`;
}

/* ---------- when something is missing --------------------
   A dead end should still be a way out: say what happened, in
   the shop's own voice, and offer the doors that do work.     */
function errorPage(kind = 'notFound', extra = '') {
  const e = (CFG.errors || {})[kind] || {};
  const art = e.art
    ? `<img src="${esc(e.art)}" alt="" class="oops__art">`
    : `<div class="oops__art">${lostUnicorn()}</div>`;
  const cats = (window.CATEGORIES || []).slice(0, 4);
  return `<section class="band wrap oops">
    ${art}
    <h2 class="r">${esc(e.title || 'Something is missing')}</h2>
    <p class="lede r" style="--d:60ms">${esc(e.body || '')}</p>
    ${extra}
    <div class="hero__cta r" style="--d:120ms">
      <a class="btn btn--pay" href="#/">${ico('bolt')}Back to the shop</a>
      <a class="btn btn--ghost" href="#/custom"><span data-spark>${I.spark}</span>Ask for a custom print</a>
      <a class="btn btn--ghost" href="#/faq">${ico('chat')}Help &amp; FAQ</a>
    </div>
    ${cats.length ? `<div class="oops__links">
      <span class="quiet">Or go straight to</span>
      ${cats.map(c => `<a class="chip" href="#/c/${esc(c.id)}">${esc(c.name)}</a>`).join('')}
      <a class="chip" href="#/shop">Everything</a>
      <a class="chip" href="#/wishlist">Your wishlist</a>
    </div>` : ''}
    <p class="quiet oops__ask">Still stuck? <a href="#/faq">Read the FAQ</a>, or
      <button class="linky" data-waask>message us on WhatsApp</button> and we will find it for you.</p>
  </section>`;
}

/* a unicorn that has clearly wandered off: same body, one raised hoof,
   a question mark where the path used to be */
const lostUnicorn = () => `<svg viewBox="0 0 200 200" role="img" aria-label="A unicorn looking for the way back">
  <ellipse cx="100" cy="182" rx="50" ry="6" fill="var(--art-4)" opacity=".15"/>
  <path d="M132 52c14 6 20 20 16 32 10 8 10 24 1 32 8 10 4 26-6 32l-4-14c8-2 12-10 8-16l-3-13c9-2 13-10 10-16l-2-13c8-2 12-9 10-15z" fill="var(--art-2)" opacity=".9"/>
  <path d="M118 158c0-22 2-36-4-48-7-15-24-20-39-13-9 4-17 0-19-8-2-9 4-17 13-19 8-2 13-7 16-14 6-15 20-24 36-21 18 3 29 17 31 35 2 21-5 38-9 53-4 14-5 24-4 35z" fill="var(--art-1)"/>
  <path d="M124 40l6-20 12 17z" fill="var(--art-1)"/>
  <path d="M100 42 112 2l14 42z" fill="var(--art-3)"/>
  <path d="M106 34h15M109 26h13M112 18h10" stroke="var(--art-4)" stroke-width="2.4" stroke-linecap="round" opacity=".35" fill="none"/>
  <circle cx="104" cy="62" r="4" fill="var(--art-4)"/>
  <path d="M60 80q8 5 15 1" stroke="var(--art-4)" stroke-width="3" fill="none" stroke-linecap="round" opacity=".5"/>
  <g opacity=".75">
    <path d="M160 96c0-9 14-9 14-1 0 6-7 6-7 13" stroke="var(--art-4)" stroke-width="5" fill="none" stroke-linecap="round"/>
    <circle cx="167" cy="120" r="3.2" fill="var(--art-4)"/>
  </g>
</svg>`;

function notFound() { return errorPage('notFound'); }

function missingProduct() {
  const picks = window.PRODUCTS.filter(p => !p.hidden).slice(0, 5);
  /* pictures only: a full card here competes with the message, and
     nobody who landed on a dead link wants a price list. */
  return errorPage('noProduct', picks.length ? `<div class="oops__picks">
    ${picks.map(p => `<a class="oops__pick" href="#/p/${esc(p.id)}" title="${esc(p.name)}"
        aria-label="${esc(p.name)}">${art(p)}</a>`).join('')}
  </div>` : '');
}

return { payPage, designSteps, profileBox, savedPicks, track, account, signBox, orderCard, I, esc, art, card, grid, railBlock, empty, badgeOf, occasionBanner, selNow, booting,
         reviewBlock, reviewsFor, reviewOne, stars, socialLine, soldCount, pinnedReviews,
         home, shop, product, custom, wishlist, faq, about, engineering,
         searchPage, noResults, notFound, errorPage, missingProduct, lostUnicorn };
})();
