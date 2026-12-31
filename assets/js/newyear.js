/* ===========================================================
   NEW YEAR — the animation when the shop opens, the first banner,
   the ribbon line and the row of new pieces.

   All of it hangs off the New Year occasion. Switch that off in
   the panel, or let its dates pass, and none of this appears.
   =========================================================== */
window.NEWYEAR = (() => {
'use strict';

const CODES = ['JOY27', 'JOY10'];
const PLAY = 6200;          /* ms, long enough to read it once */
/* These lead the row and the banner. A hidden one drops out by itself, and
   everything else tagged "new" follows. */
const FIRST = ['fridge-calendar', 'road-trip-plate-basic', 'mushroom-lamp', 'cake-jewellery-box', 'ice-cream-lamp', 'dinosaur-piggy-bank'];
/* someone paying, signing in or checking an order is not interrupted */
const QUIET = /^#\/(pay|cart|checkout|account|order|track|review)/;

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const esc = s => window.V.esc(s);
const on = () => window.OCC_NOW?.id === 'new-year';
const year = () => (window.OCC_NOW.window?.on || new Date(Date.now() + 15 * 864e5)).getFullYear();
const pic = p => S.variantImages(p, {})[0] || p.photo || '';

function fresh() {
  const all = window.PRODUCTS.filter(p => !p.hidden && S.has(p, 'new') && pic(p));
  const rank = p => { const i = FIRST.indexOf(p.id); return i < 0 ? FIRST.length + (p.quote ? 1 : 0) : i; };
  return all.map((p, i) => [p, i]).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map(x => x[0]);
}

/* The best code that works right now, in this order. The database says what
   works, so a one day code appears and goes at midnight by itself. */
let asked;
function code() {
  return asked ||= Promise.all(CODES.map(c => window.PROMO.peek(c).then(words, () => null))).then(a => a.find(Boolean) || null);
}
const day = t => new Date(t).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', timeZone: 'Asia/Kolkata' });
function words(o) {
  const off = `${o.kind === 'amount' ? S.money(o.value) : o.value + '%'} off`;
  const oneDay = !!(o.starts && o.ends && new Date(o.ends) - new Date(o.starts) <= 864e5);
  return { ...o, oneDay, short: `${off}${o.min ? ` above ${S.money(o.min)}` : ''}`,
    line: `${off}${o.min ? ` orders of ${S.money(o.min)} or more` : ''}`,
    when: oneDay ? `${day(o.starts)} only` : o.ends ? `Till ${day(o.ends)}` : '' };
}
/* counts to the moment the code really stops */
function countdown(el, ends) {
  const tick = () => {
    const s = Math.floor((new Date(ends) - Date.now()) / 1000);
    if (s < 0) { clearInterval(t); el.textContent = 'ended'; return; }
    el.innerHTML = `<span class="ny-word">ends in </span>${[s / 3600, s / 60 % 60, s % 60].map(n => String(Math.floor(n)).padStart(2, '0')).join(':')}`;
  };
  const t = setInterval(tick, 1000); tick();
}

const horn = cls => `<img class="${cls}" src="assets/img/brand/logo.svg" alt="" width="200" height="200">`;
const digits = () => `<span class="ny2027">${[...String(year())].map(d => `<b data-d="${d}"><i>${d}</i></b>`).join('')}</span>`;

/* ---------- the first banner ------------------------------- */
function slide() {
  if (!on()) return '';
  const two = fresh().slice(0, 2);
  if (two.length < 2) return '';
  return `<div class="slide slide--ny">
    <a class="launch__all" href="#/shop?tag=new" tabindex="-1" aria-hidden="true"></a>
    <i class="nysky" aria-hidden="true"></i>
    <div class="wrap slide__copy">
      <p class="slide__tag">From Joyshine to you</p>
      <h2>Happy New Year <em>${year()}</em></h2>
      <p class="lede">New pieces for a new year, each one printed after you order it.</p>
      <a class="btn btn--pay" href="#/shop?tag=new">See what's new</a>
    </div>
    <div class="slide__pile" aria-hidden="true">${two.map(p => `<i><img src="${esc(pic(p))}" alt="" decoding="async"></i>`).join('')}${horn('slide__horn')}</div></div>`;
}
const shownInBanner = () => (on() ? fresh().slice(0, 2).map(p => p.id) : []);

/* ---------- the welcome ------------------------------------
   A layer over the softly blurred shop. It asks for nothing and removes
   itself; a tap, a scroll or a key skips it, and that tap goes no further,
   because nobody can see what is under a blur. The banner says the same
   words, so a screen reader is not told twice. */
async function welcome() {
  if (!on() || QUIET.test(location.hash) || /[?&](code|error)=/.test(location.search)) return;
  const o = await Promise.race([code(), new Promise(r => setTimeout(r, 1200, null))]);
  /* a tab opened in the background waits until somebody is looking */
  if (document.hidden) await new Promise(r => document.addEventListener('visibilitychange', r, { once: true }));
  const d = document.createElement('div');
  d.className = 'nyw'; d.setAttribute('aria-hidden', 'true');
  d.innerHTML = `<canvas class="nyw__sky"></canvas>
    <div class="nyw__in">
      ${horn('nyw__horn')}
      <p class="nyw__hi">Happy New Year</p>
      ${digits()}
      <p class="nyw__wish">May your year be bright and your ideas big</p>
      ${o ? `<p class="nyw__code"><b>${esc(o.code)}</b> ${esc(o.line)}${o.when ? `<span>${esc(o.when)}</span>` : ''}</p>` : ''}
    </div>`;
  document.body.append(d);
  /* the cookie question waits its turn instead of sitting under the wish */
  document.documentElement.classList.add('ny-playing');
  const stop = still() ? () => {} : fireworks(d.querySelector('canvas'));
  const SKIP = ['click', 'wheel', 'touchmove', 'keydown'];
  const leave = () => {
    clearTimeout(t);
    SKIP.forEach(e => removeEventListener(e, leave));
    d.classList.add('off'); document.documentElement.classList.remove('ny-playing');
    setTimeout(() => dispatchEvent(new Event('ny-land')), still() ? 0 : 640);
    setTimeout(() => { stop(); d.remove(); }, 900);
  };
  const t = setTimeout(leave, PLAY);
  SKIP.forEach(e => addEventListener(e, leave, { passive: true }));
}

/* Rockets that rise and burst. Drawn on one canvas, and stopped when the
   welcome leaves, so it costs nothing afterwards. */
function fireworks(cv) {
  const g = cv.getContext('2d'), tone = getComputedStyle(cv);
  const COL = ['--ny-gold', '--ny-pink', '--ny-mint', '--ny-sky', '--ny-glow'].map(n => tone.getPropertyValue(n).trim() || 'gold');
  let W, H, raf = 0, last = 0, next = 900, t = 0, rockets = [], bits = [];
  const size = () => { const r = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight; cv.width = W * r; cv.height = H * r; g.setTransform(r, 0, 0, r, 0, 0); };
  size(); addEventListener('resize', size);
  const any = l => l[Math.random() * l.length | 0];
  const burst = (x, y, big) => {
    const n = big ? 110 : 54, c = any(COL), c2 = any(COL), v = (big ? 1.9 : 1.15) * Math.max(230, Math.min(W, 1000) / 3);
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2, s = v * (i % 2 ? 1 : .6) * (.85 + Math.random() * .3);
      bits.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 1, fade: .55 + Math.random() * .35, c: i % 3 ? c : c2 });
    }
  };
  const send = () => rockets.push({ x: W * (.12 + Math.random() * .76), y: H + 10, to: H * (.1 + Math.random() * .32), c: any(COL) });
  /* the opening burst goes off behind the unicorn as it lands */
  const first = setTimeout(() => { burst(W / 2, H * .28, true); burst(W * .2, H * .2); burst(W * .8, H * .24); }, 620);

  const step = now => {
    raf = requestAnimationFrame(step);
    const dt = Math.min(.04, (now - (last || now)) / 1000); last = now; t += dt * 1000;
    if (t > next && bits.length < 420) { send(); next = t + (t < 6000 ? 420 : 1100) + Math.random() * 300; }
    g.clearRect(0, 0, W, H); g.lineCap = 'round';
    rockets = rockets.filter(r => {
      r.y -= H * .95 * dt;
      g.globalAlpha = .9; g.strokeStyle = r.c; g.lineWidth = 3.5; g.beginPath(); g.moveTo(r.x, r.y); g.lineTo(r.x, r.y + 22); g.stroke();
      if (r.y > r.to) return true;
      burst(r.x, r.y); return false;
    });
    const drag = Math.pow(.12, dt);
    bits = bits.filter(b => {
      b.vx *= drag; b.vy = b.vy * drag + 95 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.life -= b.fade * dt;
      if (b.life <= 0) return false;
      g.globalAlpha = Math.min(1, b.life * 1.6); g.strokeStyle = b.c; g.lineWidth = 4;
      g.beginPath(); g.moveTo(b.x, b.y); g.lineTo(b.x - b.vx * .045, b.y - b.vy * .045); g.stroke(); return true;
    });
  };
  raf = requestAnimationFrame(step);
  return () => { cancelAnimationFrame(raf); clearTimeout(first); removeEventListener('resize', size); };
}

/* a small unicorn that runs along the ribbon with a trail behind it */
const runner = () => `<span class="nyrun" aria-hidden="true"><i></i>${horn('nyrun__horn')}</span>`;

return { on, year, fresh, code, countdown, runner, slide, shownInBanner, welcome };
})();
