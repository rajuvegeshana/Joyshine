/* ===========================================================
   THE HERO, IN THREE DIMENSIONS
   A small printer that really builds pieces from the catalogue,
   layer by layer, then shows them off.

   It is an upgrade, never a requirement. The drawn hero in
   views.js stays in the page and is what people see when WebGL
   is missing, the library cannot load, or the site is opened
   from a file:// path, where browsers refuse to import modules.

   three.js is served from this site rather than a CDN, so no
   third party learns who visits and nothing breaks if one goes
   away. It is only fetched once the hero is near the screen.
   =========================================================== */
window.HERO3D = (() => {
'use strict';

const LIB = 'assets/vendor/three/three.module.min.js';
const still = matchMedia('(prefers-reduced-motion: reduce)');

const PRINT_S = 12, SHOW_S = 6, SWAP_S = .7;   /* seconds per stage */
const CLEAR = 2.9;                              /* parked height of the nozzle */

let THREE = null, loading = null, rig = null, failed = false;
let host = null, seen = null, visible = false, raf = 0;

/* An uploaded hero picture is the owner's choice and wins. */
const wanted = () => !failed && !(window.JOYSHINE.hero || {}).art
  && location.protocol !== 'file:' && !navigator.connection?.saveData;

/* ---------- mounting --------------------------------------- */
function mount(root) {
  stop();
  seen?.disconnect();
  host = root.querySelector('.hero .printer, .fresh .printer');
  if (!host || !wanted()) { host = null; return; }
  /* keep the drawn piece out of sight while the library arrives, so the
     hero does not show one thing and then swap to another */
  host.classList.add('printer--wait');
  visible = false;
  seen = new IntersectionObserver(es => {
    visible = es[es.length - 1].isIntersecting;
    if (visible) wake(); else stop();
  }, { rootMargin: '120px' });
  seen.observe(host);
}

async function wake() {
  const box = host;
  try {
    loading = loading || import(new URL(LIB, document.baseURI).href);
    THREE = await loading;
    if (box !== host || !visible) return;        /* they moved on meanwhile */
    if (!rig) rig = build();
    if (rig.canvas.parentNode !== host) rig.attach(host);
  } catch (e) {
    /* no WebGL, no library or nothing to print: the drawn hero comes back */
    failed = true;
    document.querySelector('.printer--wait')?.classList.remove('printer--wait');
    return;
  }
  start();
}

function start() {
  if (raf || !rig || !visible || document.hidden) return;
  rig.resume();
  if (still.matches) { rig.pose(); return; }
  const loop = t => { raf = requestAnimationFrame(loop); rig.frame(t); };
  raf = requestAnimationFrame(loop);
}
function stop() { cancelAnimationFrame(raf); raf = 0; }
document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
still.addEventListener?.('change', () => { stop(); start(); });

/* ---------- the scene -------------------------------------- */
function build() {
  const T = THREE;
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.localClippingEnabled = true;

  const canvas = renderer.domElement;
  canvas.className = 'printer__3d';
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'A 3D printer building a piece from the shop. Drag to turn it.');

  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(27, 1, .1, 60);

  /* Soft boxes for the plastic to reflect. Drawn here because the usual
     studio environment lives in an add-on that needs an import map. */
  {
    const env = new T.Scene();
    env.background = new T.Color(0x8d879c);
    const panel = (w, h, x, y, z, power) => {
      const m = new T.Mesh(new T.PlaneGeometry(w, h),
        new T.MeshBasicMaterial({ color: new T.Color(power, power, power), side: T.DoubleSide }));
      m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m);
    };
    panel(9, 9, 0, 9, 0, 3.2); panel(5, 8, -9, 3, 4, 4); panel(5, 8, 9, 2, 2, 1.8); panel(9, 3, 0, 2, 10, 1.4);
    const pm = new T.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(env, .04).texture;
    scene.environmentIntensity = .62;
    pm.dispose();
  }

  const key = new T.DirectionalLight(0xfff2e2, 2.5);
  key.position.set(-4, 8, 5.5);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.radius = 5;
  key.shadow.normalBias = .03;
  Object.assign(key.shadow.camera, { left: -4, right: 4, top: 5, bottom: -3, near: 1, far: 20 });
  scene.add(key);
  const rim = new T.DirectionalLight(0xbfa8ff, 1.1);
  rim.position.set(5, 4, -5);
  scene.add(rim);

  /* ---- materials ---- */
  const cut = new T.Plane(new T.Vector3(0, -1, 0), 0);    /* hides what is not printed yet */
  const heat = { value: 99 };                             /* height of the newest layer */

  /* Printed plastic: the ridges are worked out from height in the shader,
     and fade when they get finer than a pixel so they never shimmer. */
  function pla(color, extra = {}) {
    const m = new T.MeshPhysicalMaterial({
      color, roughness: .5, clearcoat: .22, clearcoatRoughness: .5,
      side: T.DoubleSide, clippingPlanes: [cut], clipShadows: true, ...extra,
    });
    m.onBeforeCompile = s => {
      s.uniforms.uHeat = heat;
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nvarying float vLayer;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLayer = (modelMatrix * vec4(position, 1.)).y;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vLayer;\nuniform float uHeat;')
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          float ph = vLayer * 150.;
          normal = normalize(normal + (viewMatrix * vec4(0., 1., 0., 0.)).xyz
            * cos(ph) * .2 * (1. - smoothstep(.7, 2.4, fwidth(ph))));`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          totalEmissiveRadiance += vec3(1., .42, .12) * .75 * (1. - smoothstep(0., .09, uHeat - vLayer));`);
    };
    return m;
  }
  const plain = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: .55, ...o });

  const shell = plain(0xf6f2fb, { roughness: .42 });
  const dark  = plain(0x322d42, { roughness: .5, metalness: .25 });
  const steel = plain(0xd6d4e0, { roughness: .24, metalness: .92 });
  const brass = plain(0xe0a644, { roughness: .28, metalness: .9 });
  const trim  = plain(0x9a7cf6, { roughness: .4 });
  const reel  = plain(0xff8fb4, { roughness: .45 });

  /* ---- shapes ---- */
  const mesh = (g, m, x = 0, y = 0, z = 0, parent = null) => {
    const o = new T.Mesh(g, m);
    o.position.set(x, y, z);
    o.castShadow = o.receiveShadow = true;
    parent?.add(o);
    return o;
  };
  function block(w, h, d, r = .08) {
    const s = new T.Shape(), a = w / 2 - r, b = h / 2 - r;
    s.moveTo(-a, -b - r); s.lineTo(a, -b - r); s.absarc(a, -b, r, -Math.PI / 2, 0);
    s.lineTo(a + r, b); s.absarc(a, b, r, 0, Math.PI / 2);
    s.lineTo(-a, b + r); s.absarc(-a, b, r, Math.PI / 2, Math.PI);
    s.lineTo(-a - r, -b); s.absarc(-a, -b, r, Math.PI, Math.PI * 1.5);
    const e = Math.min(r * .45, .04);
    const g = new T.ExtrudeGeometry(s, { depth: d - e * 2, bevelSize: e, bevelThickness: e, bevelOffset: -e, bevelSegments: 3, curveSegments: 8 });
    g.translate(0, 0, -d / 2 + e);
    return g;
  }
  const lathe = pts => new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), 96);
  /* a surface of revolution whose radius may also depend on the angle */
  function turned(r, y0, y1, rows, cols = 192) {
    const pos = [], idx = [];
    for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) {
      const y = y0 + (y1 - y0) * i / rows, a = j / cols * Math.PI * 2, q = r(y, a);
      pos.push(Math.cos(a) * q, y, Math.sin(a) * q);
      if (i < rows && j < cols) {
        const k = i * (cols + 1) + j;
        idx.push(k, k + cols + 1, k + 1, k + 1, k + cols + 1, k + cols + 2);
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }
  /* radius at a height, read off a list of [height, radius] */
  const along = table => y => {
    if (y <= table[0][0]) return table[0][1];
    for (let i = 1; i < table.length; i++) if (y <= table[i][0]) {
      const [a, ra] = table[i - 1], [b, rb] = table[i];
      const t = (y - a) / (b - a);
      return ra + (rb - ra) * t * t * (3 - 2 * t);
    }
    return table[table.length - 1][1];
  };

  /* ---- the printer ---- */
  const printer = new T.Group();
  scene.add(printer);
  mesh(block(4.7, .5, 3.5, .16), shell, 0, -.62, 0, printer);
  mesh(block(4.74, .07, 3.54, .03), trim, 0, -.42, 0, printer);
  for (const x of [-1.8, 1.8]) for (const z of [-1.3, 1.3])
    mesh(new T.CylinderGeometry(.2, .24, .14, 24), dark, x, -.93, z, printer);
  /* a picture laid flat on the machine. It is drawn once its font or file has
     arrived; until then the part underneath is simply plain. */
  const sticker = (w, h, x, y, z, parent) => {
    const c = document.createElement('canvas'); c.width = 256 * Math.max(1, w / h); c.height = 256;
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
    const p = mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false }), x, y, z, parent);
    p.castShadow = p.receiveShadow = false;
    return paint => { paint(c.getContext('2d'), c.width, c.height); t.needsUpdate = true; if (still.matches) draw(); };
  };

  /* the name on the lit screen, and the knob beside it */
  const face = mesh(block(1.8, .34, .04, .06), plain(0x1d1830, { emissive: 0x8f6bff, emissiveIntensity: .55, roughness: .2 }), -1.2, -.655, 1.77, printer);
  face.castShadow = false;
  const name = sticker(1.6, .32, -1.2, -.655, 1.795, printer);
  const font = '700 210px "Baloo 2"';
  Promise.resolve(document.fonts?.load(font, 'joyshine')).catch(() => {}).then(() => name((g, w, h) => {
    g.font = font + ', "Nunito", sans-serif'; g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.fillText('joyshine', w / 2, h * .7, w);
  }));
  mesh(new T.CylinderGeometry(.1, .1, .1, 32), trim, -.06, -.655, 1.79, printer).rotation.x = Math.PI / 2;
  for (const x of [-2.12, 2.12]) {
    mesh(block(.26, 4.4, .34, .06), shell, x, 1.62, -.95, printer);
    mesh(new T.CylinderGeometry(.035, .035, 4.1, 12), steel, x * .9, 1.65, -.8, printer);
  }
  mesh(block(4.5, .28, .36, .08), shell, 0, 3.9, -.95, printer);
  /* spool on top */
  const spool = new T.Group();
  spool.position.set(1.05, 4.62, -.95);
  printer.add(spool);
  for (const z of [-.2, .2]) {
    const ring = new T.Shape(); ring.absarc(0, 0, .62, 0, Math.PI * 2);
    const hole = new T.Path(); hole.absarc(0, 0, .15, 0, Math.PI * 2, true); ring.holes.push(hole);
    for (let i = 0; i < 5; i++) {
      const p = new T.Path(), a = i / 5 * Math.PI * 2;
      p.absarc(Math.cos(a) * .38, Math.sin(a) * .38, .1, 0, Math.PI * 2, true); ring.holes.push(p);
    }
    const g = new T.ExtrudeGeometry(ring, { depth: .04, bevelEnabled: false, curveSegments: 48 });
    mesh(g, dark, 0, 0, z - .02, spool);
  }
  mesh(new T.CylinderGeometry(.5, .5, .36, 64), reel, 0, 0, 0, spool).rotation.x = Math.PI / 2;
  mesh(block(.12, .62, .1, .03), shell, 1.05, 4.3, -1.28, printer);

  /* the bed slides back and forth, as on a real machine of this kind */
  const bed = new T.Group();
  printer.add(bed);
  for (const x of [-.8, .8])
    mesh(new T.CylinderGeometry(.05, .05, 3.3, 12), steel, x, -.3, 0, printer).rotation.x = Math.PI / 2;
  mesh(block(3.2, .12, 2.9, .05), dark, 0, -.12, 0, bed);
  {
    const c = document.createElement('canvas'); c.width = c.height = 512;
    const g = c.getContext('2d');
    g.fillStyle = '#4a4360'; g.fillRect(0, 0, 512, 512);
    g.strokeStyle = 'rgba(255,255,255,.13)'; g.lineWidth = 2;
    for (let i = 0; i <= 512; i += 42.6) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 512); g.moveTo(0, i); g.lineTo(512, i); g.stroke(); }
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
    const p = mesh(new T.BoxGeometry(3.06, .05, 2.76), plain(0xffffff, { map: t, roughness: .7 }), 0, -.03, 0, bed);
    p.castShadow = false;
  }

  /* the gantry climbs; the head runs along it */
  const gantry = new T.Group();
  printer.add(gantry);
  for (const y of [.62, .9])
    mesh(new T.CylinderGeometry(.045, .045, 4.1, 12), steel, 0, y, -.66, gantry).rotation.z = Math.PI / 2;
  for (const x of [-2.05, 2.05]) mesh(block(.36, .62, .5, .08), trim, x, .76, -.72, gantry);
  const head = new T.Group();
  gantry.add(head);
  mesh(block(.62, .74, .62, .1), shell, 0, .74, -.22, head);
  mesh(block(.64, .1, .64, .04), trim, 0, .5, -.22, head);
  /* the unicorn, where a real head has its fan. It does not spin: a logo
     should be readable whenever someone looks. */
  mesh(new T.CylinderGeometry(.285, .285, .03, 48), trim, 0, .82, .1, head).rotation.x = Math.PI / 2;
  mesh(new T.CylinderGeometry(.255, .255, .04, 48), shell, 0, .82, .105, head).rotation.x = Math.PI / 2;
  const badge = sticker(.46, .46, 0, .82, .13, head);
  const mark = new Image();
  mark.onload = () => badge((g, w, h) => g.drawImage(mark, 0, 0, w, h));
  mark.src = 'assets/img/brand/icon-256.png';
  mesh(new T.CylinderGeometry(.11, .11, .16, 24), dark, 0, .33, -.06, head);
  mesh(new T.CylinderGeometry(.1, .028, .2, 24), brass, 0, .13, -.06, head);
  head.children.forEach(o => { o.position.z += .06; });       /* tip sits at z = 0 */
  const bead = mesh(new T.SphereGeometry(.04, 12, 12), new T.MeshBasicMaterial({ color: 0xffa257 }), 0, .02, 0, head);
  bead.castShadow = false;

  /* filament from spool to head */
  const feed = mesh(new T.BufferGeometry(), reel, 0, 0, 0, printer);
  feed.frustumCulled = false;

  /* the table it stands on: nothing but a shadow */
  const table = new T.Mesh(new T.PlaneGeometry(30, 30), new T.ShadowMaterial({ opacity: .2 }));
  table.rotation.x = -Math.PI / 2; table.position.y = -1; table.receiveShadow = true;
  scene.add(table);

  /* ---- the pieces: each one is a listing in the shop ---- */
  const TAU = Math.PI * 2;

  function mushroom(g) {
    const stem = pla(0xfff3df, { emissive: 0xffb65c, emissiveIntensity: 0 });
    const cap  = pla(0xe0261f, { emissive: 0xff3a1c, emissiveIntensity: 0 });
    const spot = pla(0xffffff, { emissive: 0xffd9a0, emissiveIntensity: 0 });
    const sr = along([[0, .66], [.14, .74], [.6, .64], [1.02, .5], [1.3, .47]]);
    mesh(turned(sr, 0, 1.3, 40, 96), stem, 0, 0, 0, g);
    const pts = [[.4, 1.22], [.8, 1.1], [1.12, 1.03], [1.2, 1.1]];
    for (let i = 1; i <= 28; i++) { const a = i / 28 * Math.PI / 2; pts.push([Math.max(1.2 * Math.cos(a), 0), 1.1 + 1.15 * Math.sin(a)]); }
    mesh(lathe(pts), cap, 0, 0, 0, g);
    for (const [a, e, s] of [[1.5, .5, .24], [.5, .72, .2], [2.6, .78, .21], [3.7, .45, .23], [4.8, .7, .22], [5.7, .38, .2],
      [1.05, 1.18, .19], [3.1, 1.2, .18], [5.2, 1.22, .19], [.98, .2, .15], [2.1, .22, .14]]) {
      const n = new T.Vector3(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e));
      const o = mesh(new T.SphereGeometry(s, 24, 16), spot, n.x * 1.185, 1.1 + n.y * 1.135, n.z * 1.185, g);
      o.scale.z = .17; o.lookAt(o.position.clone().add(n));
    }
    return { h: 2.28, fill: 0xf5d9c0, light: [0, .9, 0, 0xffa850],
      r: y => (y < 1.05 ? sr(y) : 1.2 * Math.sqrt(Math.max(0, 1 - ((y - 1.1) / 1.15) ** 2))),
      glow: k => { stem.emissiveIntensity = .95 * k; cap.emissiveIntensity = .2 * k; spot.emissiveIntensity = .3 * k; } };
  }

  function icecream(g) {
    const black = pla(0x2a2630), red = pla(0xd92a2a, { emissive: 0xff3a1c, emissiveIntensity: 0 });
    const cream = pla(0xfffaf0, { emissive: 0xffd08a, emissiveIntensity: 0 });
    mesh(lathe([[0, 0], [.62, 0], [.64, .06], [.6, .14], [.42, .2], [.4, .26]]), black, 0, 0, 0, g);
    const cone = y => .4 + (y - .22) / .72 * .17;
    mesh(turned(y => cone(y) - .02, .2, .94, 12, 64), red, 0, 0, 0, g);
    for (let i = 0; i < 10; i++) for (const dir of [1, -1]) {
      const c = [];
      for (let k = 0; k <= 14; k++) {
        const y = .22 + .72 * k / 14, a = i / 10 * TAU + dir * k / 14 * 1.1;
        c.push(new T.Vector3(Math.cos(a) * cone(y), y, Math.sin(a) * cone(y)));
      }
      mesh(new T.TubeGeometry(new T.CatmullRomCurve3(c), 18, .024, 6), red, 0, 0, 0, g);
    }
    mesh(lathe([[.5, .92], [.66, .94], [.72, 1], [.76, 1.24], [.74, 1.3], [.6, 1.3]]), red, 0, 0, 0, g);
    const body = along([[1.26, .7], [1.45, .72], [1.9, .5], [2.25, .27], [2.5, .03]]);
    mesh(turned((y, a) => body(y) * (.8 + .24 * Math.abs(Math.sin(Math.PI * ((y - 1.26) / .29 - a / TAU)))), 1.26, 2.5, 110, 128), cream, 0, 0, 0, g);
    return { h: 2.5, fill: 0xf6d2c8, light: [0, 1.8, 0, 0xffc070],
      r: y => (y < .2 ? .6 : y < .94 ? cone(y) : y < 1.28 ? .72 : body(y) * .9),
      glow: k => { cream.emissiveIntensity = .6 * k; red.emissiveIntensity = .22 * k; } };
  }

  function planter(g) {
    const white = pla(0xf7f5f1), wood = pla(0xc98f55);
    for (let i = 0; i < 4; i++) {
      const a = i / 4 * TAU + .6;
      const l = mesh(new T.CylinderGeometry(.13, .08, .54, 20), wood, Math.cos(a) * .56, .265, Math.sin(a) * .56, g);
      l.rotation.set(Math.sin(a) * -.2, 0, Math.cos(a) * .2);
    }
    const pr = along([[.45, .5], [.62, .8], [1.02, 1.02], [1.4, .92], [1.62, .76]]);
    mesh(turned((y, a) => pr(y) * (1 + .035 * Math.abs(Math.sin(a * 17)) * Math.min(1, (1.66 - y) * 8)), .45, 1.62, 50, 272), white, 0, 0, 0, g);
    mesh(lathe([[0, .45], [.5, .45]]), white, 0, 0, 0, g);
    mesh(lathe([[.76, 1.6], [.78, 1.66], [.72, 1.68], [.68, 1.62], [.68, 1.4]]), white, 0, 0, 0, g);
    /* the plant is not printed: it is put in once the pot is done */
    const plant = new T.Group(); plant.position.y = 1.5; g.add(plant);
    mesh(new T.CylinderGeometry(.7, .7, .06, 48), plain(0x4b3427, { roughness: 1 }), 0, 0, 0, plant);
    const greens = [0x3f8f4f, 0x57a85c, 0x2f7a45].map(c => plain(c, { side: T.DoubleSide, roughness: .5 }));
    for (let i = 0; i < 17; i++) {
      const L = 1.02 + (i * 37 % 10) / 24, w = .19, n = 12, pos = [], idx = [];
      const lean = i < 6 ? .28 : .72;
      for (let k = 0; k <= n; k++) {
        const t = k / n, half = w * Math.sin(Math.PI * Math.min(1, t * .93 + .06)) ** .8;
        const out = L * lean * t ** 1.5, up = L * (t - .34 * lean * t * t);
        for (const s of [-1, 0, 1]) pos.push(out, up + Math.abs(s) * half * .35, s * half);
        if (k < n) for (const s of [0, 1]) { const q = k * 3 + s; idx.push(q, q + 3, q + 1, q + 1, q + 3, q + 4); }
      }
      const lg = new T.BufferGeometry();
      lg.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); lg.setIndex(idx); lg.computeVertexNormals();
      const o = mesh(lg, greens[i % 3], 0, 0, 0, plant);
      o.rotation.y = i * 2.4;
    }
    return { h: 1.68, fill: 0xeae6de, plant, r: y => (y < .45 ? .56 : pr(Math.min(y, 1.62))), hollow: y => y > .5 || y < .45 };
  }

  function cake(g) {
    const cream = pla(0xf6dfb4), white = pla(0xffffff), berry = pla(0xe0322f), choc = pla(0x8a4a32), ink = pla(0x4a2a20);
    mesh(lathe([[0, .1], [.96, .1], [1.02, .16], [1.03, 1.14], [.9, 1.16]]), cream, 0, 0, 0, g);
    for (const x of [-.55, .55]) { const f = mesh(new T.SphereGeometry(.25, 32, 24), choc, x, .24, .98, g); f.scale.set(.95, .96, .8); }
    /* icing with a dripped edge */
    const drip = a => .92 + .1 * Math.sin(a * 9) + .03 * Math.sin(a * 4);
    const ice = turned((u) => 1.08 + .05 * Math.sin(u * Math.PI), 0, 1, 14, 192);
    const p = ice.attributes.position;
    for (let i = 0; i < p.count; i++) { const lo = drip(Math.atan2(p.getZ(i), p.getX(i))); p.setY(i, lo + p.getY(i) * (1.42 - lo)); }
    ice.computeVertexNormals();
    mesh(ice, white, 0, 0, 0, g);
    mesh(lathe([[1.08, 1.4], [1.04, 1.52], [.92, 1.58], [0, 1.6]]), white, 0, 0, 0, g);
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * TAU + .5, o = mesh(new T.SphereGeometry(.22, 28, 20), berry, Math.cos(a) * .68, 1.68, Math.sin(a) * .68, g);
      o.scale.y = 1.12;
    }
    mesh(new T.SphereGeometry(.24, 28, 20), berry, 0, 1.7, 0, g);
    for (const x of [-.3, .3]) mesh(new T.SphereGeometry(.065, 20, 16), ink, x, .72, .99, g);
    const smile = mesh(new T.TorusGeometry(.12, .024, 10, 24, Math.PI), ink, 0, .68, 1.03, g); smile.rotation.z = Math.PI;
    for (const x of [-.48, .48]) { const c = mesh(new T.SphereGeometry(.09, 20, 16), pla(0xff9fa8), x, .6, .91, g); c.scale.set(1, .6, .35); c.rotation.y = x; }
    return { h: 1.95, fill: 0xf3e2c4, r: y => (y < 1.2 ? 1.02 : y < 1.58 ? 1.08 : .68) };
  }

  const PIECES = [['mushroom-lamp', mushroom], ['cake-jewellery-box', cake], ['ice-cream-lamp', icecream], ['legged-planters', planter]];

  /* sparse infill, seen looking down into a half-finished piece */
  const infill = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#b9aaa0'; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = '#fff'; g.lineWidth = 7;
    for (let i = -256; i < 512; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 256, 256); g.moveTo(i + 256, 0); g.lineTo(i, 256); g.stroke(); }
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace;
    const m = new T.Mesh(new T.CircleGeometry(1, 64), plain(0xffffff, { map: t, roughness: .8 }));
    m.rotation.x = -Math.PI / 2; m.receiveShadow = true;
    return m;
  })();
  bed.add(infill);
  const lamp = new T.PointLight(0xffb060, 0, 7, 1.6);
  bed.add(lamp);

  /* ---- the show ---- */
  const made = new Map();
  let list = [], at = 0, piece = null, clock = 0, last = 0, hud = {};
  const ease = t => t * t * (3 - 2 * t);
  const clamp = t => Math.min(1, Math.max(0, t));

  function load(i) {
    if (piece) piece.group.visible = false;
    at = (i + list.length) % list.length;
    const [id, make] = list[at];
    if (!made.has(id)) {
      const group = new T.Group(); bed.add(group);
      made.set(id, { id, group, ...make(group) });
    }
    piece = made.get(id);
    piece.group.visible = true;
    infill.material.color.set(piece.fill);
    if (piece.light) { lamp.position.set(...piece.light); lamp.color.set(piece.light[3]); }
    const p = (window.PRODUCTS || []).find(x => x.id === id);
    if (hud.link) { hud.link.textContent = p.name; hud.link.href = `#/p/${id}`; }
    document.dispatchEvent(new CustomEvent('joyshine:printing', { detail: id }));
  }

  const headAt = new T.Vector2();
  function place(t, dt) {
    const printing = t < PRINT_S;
    const k = clamp(t / PRINT_S);
    const top = printing ? piece.h * k : piece.h + .3;
    cut.constant = printing ? top : 50;
    heat.value = printing ? top : 99;      /* far above: nothing is hot */

    const r = Math.max(0, piece.r(Math.min(top, piece.h)));
    const a = t * 5.2;
    const shown = ease(clamp((t - PRINT_S) / 1.6));
    const leave = ease(clamp((t - PRINT_S - SHOW_S) / SWAP_S));
    headAt.set(printing ? Math.cos(a) * r : -1.45 * shown + headAt.x * (1 - shown), printing ? Math.sin(a) * r : 0);

    head.position.x += (headAt.x - head.position.x) * Math.min(1, dt * 14);
    bed.position.z += (-headAt.y * .8 - bed.position.z) * Math.min(1, dt * 14);
    const up = printing ? top : top + (CLEAR - top) * shown;
    gantry.position.y += (up - gantry.position.y) * Math.min(1, dt * 9);
    bead.visible = printing;

    infill.visible = printing && r > .1 && !piece.hollow?.(top);
    infill.position.y = top - .012;
    infill.scale.setScalar(Math.max(.01, r * .97));

    /* finished: it turns to show its sides, lamps come on, plants go in */
    piece.group.rotation.y = printing ? 0 : Math.sin((t - PRINT_S) * .9) * .7;
    piece.group.scale.setScalar(1 - leave * .999);
    piece.glow?.(shown * (1 - leave));
    lamp.intensity = piece.light ? 9 * shown * (1 - leave) : 0;
    if (piece.plant) { piece.plant.visible = !printing; piece.plant.scale.setScalar(Math.max(.001, shown)); }

    spool.rotation.z -= printing ? dt * .8 : 0;
    if (hud.pct) {
      const s = printing ? `${Math.floor(k * 100)}%` : 'Done';
      if (hud.pct.textContent !== s) {
        hud.pct.textContent = s;
        hud.state.textContent = printing ? 'Now printing' : 'Off the bed';
      }
    }
    thread();
  }

  function thread() {
    const y = gantry.position.y + 1.1, x = head.position.x;
    const c = new T.CatmullRomCurve3([
      new T.Vector3(x, y, -.16), new T.Vector3(x * .9, y + .45, -.2),
      new T.Vector3((x + .55) / 2, Math.max(y + .9, 4.15), -.45), new T.Vector3(.56, 4.62, -.95)]);
    feed.geometry.dispose();
    feed.geometry = new T.TubeGeometry(c, 24, .026, 6);
  }

  /* drag to look round; it drifts gently when left alone */
  const view = { yaw: -.5, pitch: .3, drag: false, x: 0, y: 0, idle: 0 };
  canvas.addEventListener('pointerdown', e => {
    view.drag = true; view.x = e.clientX; view.y = e.clientY; canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', e => {
    if (!view.drag) return;
    view.yaw -= (e.clientX - view.x) * .008;
    view.pitch = Math.min(1.1, Math.max(.04, view.pitch + (e.clientY - view.y) * .005));
    view.x = e.clientX; view.y = e.clientY; view.idle = 0;
    if (still.matches) draw();
  });
  for (const ev of ['pointerup', 'pointercancel']) canvas.addEventListener(ev, () => { view.drag = false; });

  const look = new T.Vector3(0, 1.78, 0);
  function draw() {
    const sway = still.matches ? 0 : Math.sin(clock * .22) * .3;
    const yaw = view.yaw + sway, d = 15.2;
    camera.position.set(
      Math.sin(yaw) * Math.cos(view.pitch) * d, look.y + Math.sin(view.pitch) * d, Math.cos(yaw) * Math.cos(view.pitch) * d);
    camera.lookAt(look);
    renderer.render(scene, camera);
  }

  const size = new ResizeObserver(() => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    draw();
  });

  function attach(box) {
    size.disconnect();
    /* only pieces the shop is actually showing: a hidden listing must not
       be advertised here with a link that goes nowhere */
    const live = new Set((window.PRODUCTS || []).filter(p => !p.hidden).map(p => p.id));
    list = PIECES.filter(p => live.has(p[0]));
    if (!list.length) throw new Error('nothing to print');

    const css = getComputedStyle(box);
    const tint = (m, name) => { const v = css.getPropertyValue(name).trim(); if (/^#[0-9a-f]{3,8}$/i.test(v)) m.color.set(v); };
    tint(trim, '--art-1'); tint(reel, '--art-2');

    box.querySelector('.printer__hud').innerHTML =
      '<span><i data-state>Now printing</i> · <a class="printer__link"></a></span><b data-pct class="num"></b>';
    hud = { state: box.querySelector('[data-state]'), link: box.querySelector('.printer__link'), pct: box.querySelector('[data-pct]') };
    box.prepend(canvas);
    box.removeAttribute('aria-hidden');
    box.classList.remove('printer--wait');
    box.classList.add('printer--3d');
    /* begin part-way through, so the first glance already has something in it */
    clock = 0; time = PRINT_S * .42;
    load(0);
    size.observe(box);
    place(time, 1);
  }

  /* A weak phone or a busy laptop drops frames long before it says so. When
     it does, give up sharpness first and shadows second, never the motion. */
  let slow = 0, grade = 0;
  function pace(gap) {
    /* a gap this long is the browser resting the tab, not a slow machine */
    if (grade > 2 || gap > 300) return;
    slow = gap > 45 ? slow + 1 : Math.max(0, slow - .5);
    if (slow < 24) return;
    slow = 0; grade++;
    if (grade === 1) renderer.setPixelRatio(1);
    else if (grade === 2) renderer.setPixelRatio(.75);
    else { key.castShadow = false; table.visible = false; }
  }

  let time = 0;
  return {
    canvas, attach,
    resume() { last = 0; },
    /* start on a piece the visitor asked for, a little way in */
    show(id) {
      const i = list.findIndex(p => p[0] === id);
      if (i < 0) return;
      load(i); time = PRINT_S * .25;
      if (still.matches) this.pose();
    },
    /* motion turned off: one finished piece, lit, standing still */
    pose() { time = PRINT_S + 1.7; place(time, 1); piece.group.rotation.y = 0; draw(); },
    frame(ms) {
      const gap = last ? ms - last : 16;
      const dt = Math.min(.12, gap / 1000);
      pace(gap);
      last = ms;
      time += dt;
      if (!view.drag) clock += dt;
      if (time > PRINT_S + SHOW_S + SWAP_S) { time = 0; load(at + 1); }
      place(time, dt);
      draw();
    },
  };
}

/* the ids drawn in PIECES, for pages that list them before the library loads */
const pieces = ['mushroom-lamp', 'cake-jewellery-box', 'ice-cream-lamp', 'legged-planters'];
return { mount, pieces, show: id => rig?.show(id) };
})();
