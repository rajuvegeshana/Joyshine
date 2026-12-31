/* ============================================================
   CATALOGUE — categories, shared variants, product art, products.

   Art is inline SVG so there are zero image files to host and
   every product recolours itself with the theme and with the
   colour variant the customer picks.
   To use a photo instead, add  photo: 'assets/img/foo.jpg'
   to a product; it wins over the drawn art.
   ============================================================ */

/* ---------- categories ------------------------------------- */
window.CATEGORIES = [
  { id: 'home',     name: 'Home & Living',  note: 'Decor, organisers, things that earn their shelf.' },
  { id: 'puja',     name: 'Puja & Spiritual', note: 'Incense holders, agarbatti stands and wall pieces for the puja corner.' },
  { id: 'desk',     name: 'Desk & Office',  note: 'Organisers, stands, cable wrangling.' },
  { id: 'kids',     name: 'Kids',           note: 'Toys, animals, puzzles, small adventures.' },
  { id: 'gifts',    name: 'Gifts',          note: 'Birthdays, return gifts, festivals, corporate.' },
  { id: 'keys',     name: 'Keychains',      note: 'Animals, characters, your name.' },
  { id: 'light',    name: 'Lighting',       note: 'Lamps and ambient light, printed thin.' },
  { id: 'custom',   name: 'Custom',         note: 'Your name, your design, your STL.' },
];

/* ---------- shared variant options -------------------------- */
/* l, b, h are length, breadth and height in millimetres. They are
   shown on the product page so nobody has to guess what "Large" means. */
const SIZES = [
  { k: 'S',  label: 'Small',   delta: -150, l: 60,  b: 60,  h: 80 },
  { k: 'M',  label: 'Medium',  delta: 0,    l: 90,  b: 90,  h: 120 },
  { k: 'L',  label: 'Large',   delta: 250,  l: 130, b: 130, h: 170 },
  { k: 'XL', label: 'X-Large', delta: 550,  l: 180, b: 180, h: 230 },
];
/* stock: a number to track it, or null for made to order */
const MATERIALS = [
  { k: 'PLA',  label: 'PLA',  delta: 0,   stock: null, note: 'Plant-derived, matte finish. Indoor use.' },
  { k: 'PGLA', label: 'PGLA', delta: 120, stock: null, note: 'Tougher and glossier than PLA.' },
  { k: 'ABS',  label: 'ABS',  delta: 220, stock: null, note: 'Heat-tolerant. Best where it gets handled.' },
];
const COLOURS = [
  { k: 'white',  label: 'Pearl white', hex: '#f4f1ea' },
  { k: 'pink',   label: 'Blush pink',  hex: '#ff9fc4' },
  { k: 'lilac',  label: 'Lilac',       hex: '#b79bff' },
  { k: 'yellow', label: 'Marigold',    hex: '#ffc93d' },
  { k: 'green',  label: 'Sage',        hex: '#8fd6b4' },
  { k: 'blue',   label: 'Sky',         hex: '#7fc4ff' },
  { k: 'gold',   label: 'Antique gold',hex: '#d4a13c' },
  { k: 'black',  label: 'Matte black', hex: '#4a4458' },
];
window.VARIANT_OPTIONS = { SIZES, MATERIALS, COLOURS };

/* ---------- drawing helpers -------------------------------- */
const base = (r = 62) => `<ellipse cx="100" cy="176" rx="${r}" ry="9" fill="var(--art-4)" opacity=".22"/>`;
const lay = (x, y, w, h, r = 6) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="url(#layerlines)" opacity=".5"/>`;
const horn = (x, y, h = 48, w = 20) =>
  `<path d="M${x} ${y} L${x + w / 2} ${y - h} L${x + w} ${y}z" fill="var(--art-3)"/>`;

const ART = {

  /* --- lighting ------------------------------------------- */
  lamp: `${base()}
    <circle cx="100" cy="86" r="48" fill="var(--art-glow)" opacity=".55"/>
    <path d="M100 40c-26 0-42 18-42 42 0 20 12 33 22 40h40c10-7 22-20 22-40 0-24-16-42-42-42z" fill="var(--art-1)"/>
    ${horn(89, 40, 28, 22)}
    <circle cx="86" cy="84" r="4" fill="var(--art-4)"/><circle cx="114" cy="84" r="4" fill="var(--art-4)"/>
    <path d="M92 100q8 7 16 0" stroke="var(--art-4)" stroke-width="3" fill="none" stroke-linecap="round"/>
    <rect x="76" y="122" width="48" height="10" rx="5" fill="var(--art-4)" opacity=".7"/>
    <rect x="66" y="132" width="68" height="34" rx="12" fill="var(--art-2)"/>
    ${lay(58, 40, 84, 126, 22)}`,

  moon: `${base(52)}
    <circle cx="100" cy="82" r="50" fill="var(--art-glow)" opacity=".5"/>
    <circle cx="100" cy="82" r="42" fill="var(--art-1)"/>
    <circle cx="84" cy="70" r="7" fill="var(--art-4)" opacity=".18"/>
    <circle cx="112" cy="94" r="10" fill="var(--art-4)" opacity=".15"/>
    <circle cx="116" cy="64" r="5" fill="var(--art-4)" opacity=".18"/>
    <path d="M70 132h60l-8 34H78z" fill="var(--art-2)"/>
    ${lay(58, 40, 84, 126, 26)}`,

  cloud: `${base(50)}
    <circle cx="100" cy="88" r="46" fill="var(--art-glow)" opacity=".45"/>
    <path d="M62 104q-14 0-14-14t16-14q2-20 22-20t24 16q18-2 22 12t-12 20z" fill="var(--art-1)"/>
    <path d="M78 112l-6 22M100 114l-6 26M122 112l-6 22" stroke="var(--art-3)" stroke-width="5" stroke-linecap="round"/>
    <rect x="86" y="146" width="28" height="20" rx="6" fill="var(--art-2)"/>
    ${lay(48, 56, 104, 58, 24)}`,

  /* --- puja ------------------------------------------------ */
  barni: `${base(54)}
    <path d="M62 84h76l-8 82H70z" fill="var(--art-1)"/>
    ${lay(62, 84, 76, 82, 10)}
    <rect x="54" y="72" width="92" height="16" rx="8" fill="var(--art-2)"/>
    <path d="M70 72q6-26 30-26t30 26z" fill="var(--art-2)"/>
    <circle cx="100" cy="40" r="9" fill="var(--art-3)"/>
    <path d="M78 110h44M82 128h36" stroke="var(--art-4)" stroke-width="4" stroke-linecap="round" opacity=".35"/>`,

  diya: `${base(56)}
    <path d="M100 52q-9 18 0 26 9-8 0-26z" fill="var(--art-3)"/>
    <ellipse cx="100" cy="86" rx="8" ry="5" fill="var(--art-4)" opacity=".4"/>
    <path d="M52 96h96q-6 46-48 46T52 96z" fill="var(--art-1)"/>
    ${lay(52, 96, 96, 46, 16)}
    <rect x="72" y="144" width="56" height="22" rx="8" fill="var(--art-2)"/>
    <path d="M64 108h72" stroke="var(--art-4)" stroke-width="4" stroke-linecap="round" opacity=".3"/>`,

  agarbatti: `${base(48)}
    <path d="M86 30v54M100 22v62M114 30v54" stroke="var(--art-3)" stroke-width="4" stroke-linecap="round"/>
    <circle cx="86" cy="28" r="4" fill="var(--art-2)"/><circle cx="100" cy="20" r="4" fill="var(--art-2)"/><circle cx="114" cy="28" r="4" fill="var(--art-2)"/>
    <path d="M58 92h84l-10 74H68z" fill="var(--art-1)"/>
    ${lay(58, 92, 84, 74, 12)}
    <rect x="50" y="84" width="100" height="14" rx="7" fill="var(--art-2)"/>
    <circle cx="100" cy="128" r="12" fill="var(--art-4)" opacity=".28"/>`,

  bell: `${base(46)}
    <rect x="94" y="22" width="12" height="20" rx="6" fill="var(--art-3)"/>
    <path d="M60 130q0-56 40-56t40 56z" fill="var(--art-1)"/>
    ${lay(60, 74, 80, 56, 20)}
    <rect x="52" y="128" width="96" height="14" rx="7" fill="var(--art-2)"/>
    <circle cx="100" cy="156" r="11" fill="var(--art-3)"/>`,

  toran: `<path d="M20 34h160" stroke="var(--art-4)" stroke-width="5" stroke-linecap="round" opacity=".5"/>
    <g fill="var(--art-1)">
      <path d="M36 36h28l-14 44zM86 36h28l-14 56zM136 36h28l-14 44z"/>
    </g>
    <g fill="var(--art-2)">
      <path d="M60 36h28l-14 52zM112 36h28l-14 52z"/>
    </g>
    <g fill="var(--art-3)">
      <circle cx="50" cy="88" r="6"/><circle cx="74" cy="96" r="6"/><circle cx="100" cy="100" r="7"/>
      <circle cx="126" cy="96" r="6"/><circle cx="150" cy="88" r="6"/>
    </g>
    ${lay(36, 36, 128, 60, 6)}`,

  /* --- gopuram / temple tower ----------------------------- */
  /* Tiered South-Indian gopuram silhouette. All fills use CSS custom
     props so the art recolours when the customer picks a variant. */
  gopuram: `${base(58)}
    <ellipse cx="100" cy="172" rx="52" ry="7" fill="var(--art-4)" opacity=".18"/>
    <rect x="68" y="148" width="64" height="26" rx="3" fill="var(--art-2)"/>
    <rect x="60" y="130" width="80" height="22" rx="3" fill="var(--art-1)"/>
    <rect x="66" y="112" width="68" height="22" rx="3" fill="var(--art-2)"/>
    <rect x="72" y="96" width="56" height="20" rx="3" fill="var(--art-1)"/>
    <rect x="78" y="82" width="44" height="18" rx="3" fill="var(--art-2)"/>
    <rect x="84" y="68" width="32" height="18" rx="3" fill="var(--art-1)"/>
    <rect x="88" y="56" width="24" height="16" rx="3" fill="var(--art-2)"/>
    <rect x="92" y="44" width="16" height="16" rx="3" fill="var(--art-1)"/>
    <circle cx="100" cy="38" r="6" fill="var(--art-3)"/>
    <circle cx="84" cy="44" r="4" fill="var(--art-3)"/><circle cx="116" cy="44" r="4" fill="var(--art-3)"/>
    <circle cx="72" cy="54" r="3" fill="var(--art-3)"/><circle cx="128" cy="54" r="3" fill="var(--art-3)"/>
    <rect x="86" y="156" width="28" height="18" rx="2" fill="var(--art-4)" opacity=".4"/>
    <path d="M62 130h76M68 112h64M74 96h52M80 82h40M86 68h28M90 56h20"
      stroke="var(--art-4)" stroke-width="1.5" stroke-linecap="round" opacity=".25"/>
    ${lay(60, 96, 80, 78, 3)}`,

  gopurambox: `${base(62)}
    <rect x="52" y="90" width="96" height="84" rx="4" fill="var(--art-1)"/>
    ${lay(52, 90, 96, 84, 4)}
    <line x1="100" y1="90" x2="100" y2="174" stroke="var(--art-4)" stroke-width="2.5" opacity=".3"/>
    <rect x="54" y="92" width="44" height="40" rx="2" fill="var(--art-2)" opacity=".35"/>
    <rect x="102" y="92" width="44" height="40" rx="2" fill="var(--art-2)" opacity=".35"/>
    <rect x="52" y="84" width="96" height="10" rx="3" fill="var(--art-2)"/>
    <rect x="58" y="68" width="84" height="20" rx="3" fill="var(--art-1)"/>
    <rect x="66" y="56" width="68" height="16" rx="3" fill="var(--art-2)"/>
    <rect x="74" y="44" width="52" height="16" rx="3" fill="var(--art-1)"/>
    <circle cx="100" cy="38" r="6" fill="var(--art-3)"/>
    <circle cx="82" cy="44" r="3" fill="var(--art-3)"/><circle cx="118" cy="44" r="3" fill="var(--art-3)"/>
    ${lay(58, 68, 84, 20, 3)}`,

  /* --- home ------------------------------------------------ */
  planter: `${base()}
    <path d="M70 46q10-22 30-10M100 40q6-26 26-20" stroke="var(--art-2)" stroke-width="7" fill="none" stroke-linecap="round"/>
    <circle cx="68" cy="42" r="9" fill="var(--art-3)"/><circle cx="128" cy="24" r="9" fill="var(--art-3)"/>
    <path d="M56 70h88l-10 96H66z" fill="var(--art-1)"/>
    ${lay(56, 70, 88, 96, 10)}
    <rect x="50" y="60" width="100" height="16" rx="8" fill="var(--art-2)"/>
    <circle cx="82" cy="110" r="5" fill="var(--art-4)"/><circle cx="118" cy="110" r="5" fill="var(--art-4)"/>
    <path d="M88 126q12 10 24 0" stroke="var(--art-4)" stroke-width="4" fill="none" stroke-linecap="round"/>`,

  bookends: `${base(64)}
    <path d="M36 166V78h20v70h44v18z" fill="var(--art-1)"/>${lay(36, 78, 64, 88, 6)}
    <path d="M164 166V78h-20v70h-44v18z" fill="var(--art-2)"/>${lay(100, 78, 64, 88, 6)}
    ${horn(46, 78, 46, 18)}${horn(136, 78, 46, 18)}
    <rect x="72" y="96" width="56" height="52" rx="4" fill="var(--art-4)" opacity=".38"/>`,

  tray: `${base(64)}
    <path d="M40 104h120l-12 58H52z" fill="var(--art-1)"/>
    ${lay(40, 104, 120, 58, 12)}
    <path d="M40 104q30-40 60-40t60 40z" fill="var(--art-2)" opacity=".55"/>
    <circle cx="100" cy="86" r="10" fill="var(--art-3)"/>
    <circle cx="72" cy="96" r="5" fill="var(--art-3)" opacity=".7"/><circle cx="128" cy="96" r="5" fill="var(--art-3)" opacity=".7"/>`,

  vase: `${base(46)}
    <path d="M78 40h44l-6 34q26 22 26 52t-42 40q-42-10-42-40t26-52z" fill="var(--art-1)"/>
    ${lay(64, 40, 72, 126, 22)}
    <rect x="72" y="32" width="56" height="14" rx="7" fill="var(--art-2)"/>
    <path d="M100 32V10M100 18l14-10M100 18 86 8" stroke="var(--art-3)" stroke-width="5" stroke-linecap="round" fill="none"/>`,

  hooks: `<rect x="30" y="52" width="140" height="34" rx="12" fill="var(--art-1)"/>
    ${lay(30, 52, 140, 34, 12)}
    <g fill="var(--art-2)">
      <path d="M56 86h16v34q0 14-14 14t-14-14h16z"/><path d="M92 86h16v34q0 14-14 14t-14-14h16z"/>
      <path d="M128 86h16v34q0 14-14 14t-14-14h16z"/>
    </g>
    <circle cx="44" cy="69" r="5" fill="var(--art-3)"/><circle cx="156" cy="69" r="5" fill="var(--art-3)"/>`,

  /* --- desk ------------------------------------------------ */
  organizer: `${base(64)}
    <path d="M58 20l8 40M100 14v44M142 20l-8 40" stroke="var(--art-3)" stroke-width="7" stroke-linecap="round"/>
    <rect x="44" y="60" width="112" height="106" rx="14" fill="var(--art-1)"/>
    ${lay(44, 60, 112, 106, 14)}
    <rect x="56" y="74" width="40" height="80" rx="8" fill="var(--art-4)" opacity=".5"/>
    <rect x="104" y="74" width="40" height="36" rx="8" fill="var(--art-4)" opacity=".5"/>
    <rect x="104" y="118" width="40" height="36" rx="8" fill="var(--art-2)" opacity=".85"/>`,

  stand: `${base(58)}
    <path d="M44 166h112l-18-34H62z" fill="var(--art-4)" opacity=".75"/>
    <path d="M62 132h76L110 46H90z" fill="var(--art-1)"/>
    ${lay(62, 46, 76, 86, 8)}
    <path d="M118 52q26 6 26 34t-26 34" stroke="var(--art-2)" stroke-width="11" fill="none" stroke-linecap="round"/>
    ${horn(90, 46, 22, 20)}
    <rect x="56" y="158" width="88" height="10" rx="5" fill="var(--art-2)"/>`,

  penpot: `${base(48)}
    <path d="M70 26v46M86 18v54M100 30v42M116 20v52M130 28v44" stroke="var(--art-3)" stroke-width="6" stroke-linecap="round"/>
    <path d="M60 74h80l-8 92H68z" fill="var(--art-1)"/>
    ${lay(60, 74, 80, 92, 12)}
    <rect x="52" y="66" width="96" height="14" rx="7" fill="var(--art-2)"/>
    <circle cx="86" cy="116" r="4" fill="var(--art-4)"/><circle cx="114" cy="116" r="4" fill="var(--art-4)"/>
    <path d="M90 132q10 8 20 0" stroke="var(--art-4)" stroke-width="3.5" fill="none" stroke-linecap="round"/>`,

  cable: `${base(56)}
    <g fill="var(--art-1)">
      <path d="M40 92h36v56H40z" rx="8"/><path d="M82 92h36v56H82z"/><path d="M124 92h36v56h-36z"/>
    </g>
    ${lay(40, 92, 120, 56, 8)}
    <g stroke="var(--art-2)" stroke-width="7" fill="none" stroke-linecap="round">
      <path d="M58 92V64q0-14 14-14"/><path d="M100 92V56q0-14 14-14"/><path d="M142 92V72q0-14-14-14"/>
    </g>
    <circle cx="72" cy="50" r="6" fill="var(--art-3)"/><circle cx="114" cy="42" r="6" fill="var(--art-3)"/><circle cx="128" cy="58" r="6" fill="var(--art-3)"/>`,

  notecube: `${base(56)}
    <rect x="52" y="76" width="96" height="90" rx="10" fill="var(--art-1)"/>
    ${lay(52, 76, 96, 90, 10)}
    <rect x="62" y="56" width="76" height="30" rx="6" fill="var(--art-2)"/>
    <rect x="70" y="46" width="60" height="26" rx="6" fill="var(--art-3)"/>
    <path d="M78 110h44M78 126h32" stroke="var(--art-4)" stroke-width="4" stroke-linecap="round" opacity=".35"/>`,

  /* --- kids ------------------------------------------------ */
  minis: `${base(64)}
    <g fill="var(--art-1)"><path d="M34 166v-40q0-18 16-18t16 18v40z"/><path d="M134 166v-40q0-18 16-18t16 18v40z"/></g>
    <g fill="var(--art-2)"><path d="M72 166v-54q0-20 18-20t18 20v54z"/></g>
    ${horn(48, 108, 24, 14)}${horn(148, 108, 24, 14)}${horn(88, 92, 30, 16)}
    ${lay(34, 64, 132, 102, 10)}
    <circle cx="44" cy="132" r="3" fill="var(--art-4)"/><circle cx="144" cy="132" r="3" fill="var(--art-4)"/>
    <circle cx="84" cy="118" r="3.5" fill="var(--art-4)"/>`,

  tractor: `${base(64)}
    <rect x="46" y="94" width="72" height="38" rx="8" fill="var(--art-1)"/>
    <rect x="80" y="62" width="40" height="36" rx="8" fill="var(--art-2)"/>
    <rect x="88" y="70" width="24" height="20" rx="4" fill="var(--art-4)" opacity=".35"/>
    ${lay(46, 62, 74, 70, 8)}
    <circle cx="66" cy="140" r="22" fill="var(--art-4)"/><circle cx="66" cy="140" r="9" fill="var(--art-3)"/>
    <circle cx="134" cy="146" r="16" fill="var(--art-4)"/><circle cx="134" cy="146" r="6" fill="var(--art-3)"/>
    <rect x="118" y="112" width="34" height="20" rx="6" fill="var(--art-1)"/>
    <rect x="52" y="52" width="10" height="44" rx="5" fill="var(--art-3)"/>`,

  dino: `${base(62)}
    <path d="M44 150q-4-46 30-58t56 10q20 16 14 48z" fill="var(--art-1)"/>
    ${lay(44, 82, 100, 68, 24)}
    <path d="M132 100q22-6 26 14t-20 26" stroke="var(--art-1)" stroke-width="16" fill="none" stroke-linecap="round"/>
    <g fill="var(--art-3)"><path d="M62 92l8-18 8 18zM84 82l8-18 8 18zM106 80l8-18 8 18z"/></g>
    <circle cx="66" cy="112" r="5" fill="var(--art-4)"/>
    <rect x="52" y="148" width="20" height="18" rx="6" fill="var(--art-2)"/>
    <rect x="112" y="148" width="20" height="18" rx="6" fill="var(--art-2)"/>`,

  penguin: `${base(48)}
    <path d="M62 116q0-56 38-56t38 56-38 50-38-50z" fill="var(--art-4)"/>
    <path d="M78 122q0-40 22-40t22 40-22 38-22-38z" fill="var(--art-1)"/>
    ${lay(62, 60, 76, 106, 30)}
    <circle cx="90" cy="96" r="4" fill="var(--art-4)"/><circle cx="110" cy="96" r="4" fill="var(--art-4)"/>
    <path d="M100 104l10 8-10 8-10-8z" fill="var(--art-3)"/>
    <path d="M84 166h14M102 166h14" stroke="var(--art-3)" stroke-width="9" stroke-linecap="round"/>`,

  /* --- gifts / keys / custom ------------------------------- */
  giftbox: `${base(58)}
    <rect x="46" y="86" width="108" height="80" rx="10" fill="var(--art-1)"/>
    ${lay(46, 86, 108, 80, 10)}
    <rect x="38" y="68" width="124" height="26" rx="8" fill="var(--art-2)"/>
    <rect x="90" y="68" width="20" height="98" fill="var(--art-3)"/>
    <path d="M100 68q-22-4-22-20t22 4q0-20 22-4t-22 20z" fill="var(--art-3)"/>`,

  frame: `${base(56)}
    <rect x="44" y="44" width="112" height="112" rx="12" fill="var(--art-1)"/>
    ${lay(44, 44, 112, 112, 12)}
    <rect x="60" y="60" width="80" height="80" rx="6" fill="var(--art-4)" opacity=".25"/>
    <path d="M66 132l24-30 16 18 14-16 18 28z" fill="var(--art-2)"/>
    <circle cx="80" cy="82" r="8" fill="var(--art-3)"/>
    <path d="M100 156v10h-20" stroke="var(--art-4)" stroke-width="5" fill="none" stroke-linecap="round" opacity=".5"/>`,

  keys: `${base(58)}
    <g><circle cx="58" cy="62" r="13" fill="none" stroke="var(--art-3)" stroke-width="5"/><path d="M58 76l16 62H42z" fill="var(--art-1)"/>${lay(42, 76, 32, 62, 4)}</g>
    <g><circle cx="100" cy="46" r="13" fill="none" stroke="var(--art-3)" stroke-width="5"/><path d="M100 60l18 82H82z" fill="var(--art-2)"/>${lay(82, 60, 36, 82, 4)}</g>
    <g><circle cx="142" cy="62" r="13" fill="none" stroke="var(--art-3)" stroke-width="5"/><path d="M142 76l16 62h-32z" fill="var(--art-3)"/>${lay(126, 76, 32, 62, 4)}</g>`,

  animalkey: `${base(54)}
    <circle cx="100" cy="40" r="12" fill="none" stroke="var(--art-3)" stroke-width="5"/>
    <path d="M66 118q0-44 34-44t34 44-34 44-34-44z" fill="var(--art-1)"/>
    ${lay(66, 74, 68, 88, 26)}
    <path d="M72 82q-10-22 4-28t18 16zM128 82q10-22-4-28t-18 16z" fill="var(--art-2)"/>
    <circle cx="88" cy="110" r="4.5" fill="var(--art-4)"/><circle cx="112" cy="110" r="4.5" fill="var(--art-4)"/>
    <path d="M94 128q6 6 12 0" stroke="var(--art-4)" stroke-width="3.5" fill="none" stroke-linecap="round"/>`,

  plaque: `${base(62)}
    <rect x="30" y="52" width="140" height="94" rx="18" fill="var(--art-1)"/>
    ${lay(30, 52, 140, 94, 18)}
    <rect x="44" y="66" width="112" height="66" rx="12" fill="none" stroke="var(--art-4)" stroke-width="3" opacity=".45"/>
    ${horn(88, 52, 28, 24)}
    <path d="M60 98h80" stroke="var(--art-2)" stroke-width="8" stroke-linecap="round"/>
    <path d="M70 116h60" stroke="var(--art-2)" stroke-width="6" stroke-linecap="round" opacity=".6"/>
    <circle cx="56" cy="80" r="5" fill="var(--art-3)"/><circle cx="144" cy="80" r="5" fill="var(--art-3)"/>`,

  bust: `${base(56)}
    <rect x="62" y="140" width="76" height="26" rx="6" fill="var(--art-4)"/>
    <path d="M76 140q-8-46 14-66t44 4q12 16 4 36l-8 26z" fill="var(--art-1)"/>
    ${lay(70, 60, 74, 80, 18)}
    <path d="M114 76l18-50 6 54z" fill="var(--art-3)"/>
    <path d="M94 76q-15-14-7-28 13 4 18 22z" fill="var(--art-2)"/>
    <path d="M136 92q18 4 16 24t-22 22" stroke="var(--art-2)" stroke-width="10" fill="none" stroke-linecap="round"/>
    <circle cx="106" cy="100" r="5" fill="var(--art-4)"/>
    <path d="M82 116q10 8 18 2" stroke="var(--art-4)" stroke-width="3.5" fill="none" stroke-linecap="round"/>`,

  upload: `${base(54)}
    <rect x="46" y="72" width="108" height="94" rx="14" fill="var(--art-1)"/>
    ${lay(46, 72, 108, 94, 14)}
    <path d="M100 138V88M100 88l-18 18M100 88l18 18" stroke="var(--art-4)" stroke-width="7" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    ${horn(88, 72, 30, 24)}
    <circle cx="62" cy="52" r="5" fill="var(--art-3)"/><circle cx="142" cy="44" r="6" fill="var(--art-3)"/>`,
};
window.ART = ART;

/* ---------- the catalogue ----------------------------------
   The database is the real catalogue. This is a copy of the listings that
   were on show on 24 December 2026, used only when the database cannot be
   reached in time. It used to hold thirty-odd invented products, which a
   customer on a slow connection could see and order at made-up prices, so
   nothing belongs here that is not really for sale.
   tags drive the homepage rails and badges:
   new · bestseller · trending · limited · gift · festival
   quirky · personalised · madeinindia
   ----------------------------------------------------------- */
window.PRODUCTS = [
  { art: ART["upload"], "id": "tractor-tyre-keychain", "cat": "keys", "bulk": true, "name": "Tractor Tyre Keychain", "tags": ["bestseller", "personalised", "gift", "quirky"], "blurb": "A miniature tractor tyre on a split ring. Printed with your business name or any text — front and back.", "photo": "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/mutxc2t5-l2cjr8.jpg", "price": 99, "quote": false, "specs": {"Size": "58 mm diameter", "Layer": "0.16 mm", "Print": "55 m", "Material": "Dual PLA"}, "story": "Tyre shops, farm equipment dealers and automobile enthusiasts order these by the box. The deep tread pattern is printed at 0.16 mm layers so every lug is sharp. Your name wraps the sidewall in raised dual-colour lettering — readable from across the room.", "custom": [{"max": 30, "type": "text", "label": "Text for the sidewall", "required": true, "placeholder": "e.g. PRASANTHI TYRES · 9876543210"}], "details": {"care": "Wipe with a dry or slightly damp cloth. Keep away from direct sunlight and parked cars — PLA softens above 50 C.", "shipping": "Dispatched in 2-4 working days. Tracked courier across India. Free shipping above ₹999.", "materials": "Dual-colour PLA with a steel split ring and chain.", "dimensions": "58 mm outer diameter, 22 mm wide. Fits standard key rings.", "production": "Printed to order in our studio, then de-supported, sanded and inspected by hand. No two prints are identical."}, "bulkOptions": {"bulk": false, "tiers": [], "bulkMin": 10, "enquiry": false, "individual": true, "bulkCombined": false}, "productImages": ["https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/mutxc2t5-l2cjr8.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/muuvat0x-e98fv6.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/muuvat0x-1dseq7.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/muuvat0x-3g2elp.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/muuvat0w-c60ibw.jpg"], "reviews": [] },
  { art: ART["upload"], "id": "JH001", "cat": "desk", "bulk": false, "name": "Phone Stand", "tags": ["new"], "blurb": "Compact 3D printed phone stand for desks and bedside tables.", "photo": "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/muxsf49j-tulo46.webp", "price": 749, "quote": false, "specs": {"Layer": "0.2 mm", "Print": "", "Material": "PLA"}, "story": "A simple everyday stand for keeping your phone visible while working, watching or charging.", "details": {"care": "Wipe clean gently. Avoid high heat.", "dims": [{"B": "56", "H": "76", "L": "76", "label": "L"}], "shipping": "Secure domestic packaging.", "materials": "Designed for most smartphones. Fit can vary with thick cases.", "production": "Made to order using 3D printing."}, "variants": {"options": [{"name": "Colour", "type": "colour", "values": [{"k": "BLACK", "hex": "#141414", "label": "Black"}, {"k": "WHITE", "hex": "#ffffff", "label": "White"}]}, {"name": "Size", "type": "text", "values": [{"k": "L", "label": "L"}, {"k": "XL", "label": "XL"}]}]}, "bulkOptions": {"bulk": false, "tiers": [], "bulkMin": 10, "enquiry": false, "individual": true, "bulkCombined": false}, "productImages": ["https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/muxsf49j-tulo46.webp", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/muxsf49i-1poutd.webp", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/muxsf49j-zdwm20.webp", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/muxsf49h-gr2d17.webp", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/muxsf49i-njn7ii.webp"], "variantMatrix": [{"combo": {"Size": "L", "Colour": "BLACK"}}, {"combo": {"Size": "XL", "Colour": "BLACK"}}, {"combo": {"Size": "L", "Colour": "WHITE"}}, {"combo": {"Size": "XL", "Colour": "WHITE"}}], "reviews": [] },
  { art: ART["agarbatti"], "id": "samurai-incense-holder", "cat": "puja", "bulk": true, "name": "Samurai Incense Holder", "tags": ["incense", "agarbatti", "decor", "new"], "blurb": "A samurai in a fighting stance holds the incense stick like a spear; the long tray catches the ash.", "photo": "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/samurai-incense-holder-mw-1.jpg", "price": 549, "quote": false, "specs": {"Size": "", "Layer": "", "Print": "", "Material": "PLA"}, "story": "For a desk, a reading corner or a gaming shelf. Design by Milan Design Studio on MakerWorld, printed under licence.", "details": {"care": "Wipe with a dry or damp cloth. Keep out of strong sun and hot cars.", "shipping": "Dispatched in 2-4 working days. Tracked courier across India. Free shipping above ₹999.", "materials": "PLA.", "dimensions": "", "production": "Made to order on our own printer."}, "variants": {"options": [{"name": "Material", "type": "text", "values": [{"k": "PLA", "label": "PLA"}]}]}, "productImages": ["https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/samurai-incense-holder-mw-1.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/samurai-incense-holder-mw-2.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/samurai-incense-holder-mw-3.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/samurai-incense-holder-mw-4.jpg"], "reviews": [] },
  { art: ART["minis"], "id": "butterfly-magnets", "cat": "home", "bulk": true, "name": "Butterfly Fridge Magnets, Set of 3", "tags": ["magnet", "fridge", "kitchen", "gift", "new"], "blurb": "Three butterflies with magnets set in the back.", "photo": "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/butterfly-magnets-g1.jpg", "price": 199, "quote": false, "specs": {"Size": "", "Layer": "", "Print": "", "Material": "PLA"}, "story": "Hold notes and photos on the fridge or any steel surface. Design by seanliang00 on MakerWorld, printed under licence.", "details": {"care": "Wipe with a dry or damp cloth. Keep out of strong sun and hot cars.", "shipping": "Dispatched in 2-4 working days. Tracked courier across India. Free shipping above ₹999.", "materials": "PLA.", "dimensions": "", "production": "Made to order on our own printer."}, "variants": {"options": [{"name": "Material", "type": "text", "values": [{"k": "PLA", "label": "PLA"}]}]}, "productImages": ["https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/butterfly-magnets-g1.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/butterfly-magnets-g2.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/butterfly-magnets-d.jpg"], "reviews": [] },
  { art: ART["agarbatti"], "id": "buddha-incense-holder", "cat": "puja", "bulk": true, "name": "Buddha Incense Holder", "tags": ["incense", "agarbatti", "buddha", "new"], "blurb": "A seated Buddha with a tray that keeps the ash in one place.", "photo": "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/buddha-incense-holder-g1.jpg", "price": 349, "quote": false, "specs": {"Size": "", "Layer": "", "Print": "", "Material": "PLA"}, "story": "Calm and simple, for a puja shelf or a quiet table. Design by Katona Gábor on MakerWorld, printed under licence.", "details": {"care": "Wipe with a dry or damp cloth. Keep out of strong sun and hot cars.", "dims": [{"B": 80, "H": 140, "L": 240, "label": ""}], "shipping": "Dispatched in 2-4 working days. Tracked courier across India. Free shipping above ₹999.", "materials": "PLA.", "dimensions": "", "production": "Made to order on our own printer."}, "variants": {"options": [{"name": "Colour", "type": "colour", "values": [{"k": "skin", "hex": "#e8c4a0", "label": "Skin"}, {"k": "ivory", "hex": "#f2ead3", "label": "Ivory"}, {"k": "beige-brown", "hex": "#a88464", "label": "Beige brown"}]}, {"name": "Material", "type": "text", "values": [{"k": "PLA", "label": "PLA"}]}]}, "productImages": ["https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/buddha-incense-holder-g1.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/buddha-incense-holder-g2.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/buddha-incense-holder-d.jpg"], "reviews": [] },
  { art: ART["tray"], "id": "banana-bowl", "cat": "home", "bulk": true, "name": "Banana Fruit Bowl", "tags": ["bowl", "kitchen", "fruit", "new"], "blurb": "A fruit bowl made of bananas, with a smooth bowl inside.", "photo": "assets/img/products/banana-bowl-n1.jpg", "price": 2099, "quote": false, "specs": {"Size": "", "Layer": "", "Print": "", "Material": "PLA"}, "story": "Large for fruit, medium for snacks, small for keys or wrapped sweets. Sixteen bananas make up the outside, and no two are the same. Our own design. The pictures are previews made from the print file. Yours is printed after you approve the design, so the colours can look a little different.", "details": {"care": "For whole fruit, not cut or wet food. Wipe with a dry or damp cloth. Keep out of strong sun and hot cars.", "dims": [{"H": 121, "L": 221, "label": "Large"}, {"H": 90, "L": 166, "label": "Medium"}, {"H": 60, "L": 111, "label": "Small"}], "shipping": "Dispatched in 2-4 working days. Tracked courier across India. Free shipping above ₹999.", "materials": "PLA.", "dimensions": "", "production": "Made to order on our own printer."}, "variants": {"options": [{"name": "Size", "type": "text", "values": [{"k": "large", "label": "Large, 22.1 cm wide"}, {"k": "medium", "label": "Medium, 16.6 cm wide"}, {"k": "small", "label": "Small, 11.1 cm wide"}]}, {"name": "Material", "type": "text", "values": [{"k": "PLA", "label": "PLA"}]}]}, "productImages": ["assets/img/products/banana-bowl-n1.jpg", "assets/img/products/banana-bowl-n2.jpg", "assets/img/products/banana-bowl-size.jpg"], "reviews": [], "variantMatrix": [{"combo": {"Size": "large"}, "price": 2099}, {"combo": {"Size": "medium"}, "price": 999}, {"combo": {"Size": "small"}, "price": 499}] },
  { art: ART["penpot"], "id": "hoodie-pen-holder", "cat": "desk", "bulk": true, "name": "Hoodie Pen Holder", "tags": ["pen", "holder", "desk", "gift", "new"], "blurb": "A pen pot shaped like a hoodie with the hood up.", "photo": "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/hoodie-pen-holder-g1.jpg", "price": 449, "quote": false, "specs": {"Size": "", "Layer": "", "Print": "", "Material": "PLA"}, "story": "Pens go where the head would be. Design by Morganja on MakerWorld, printed under licence.", "details": {"care": "Wipe with a dry or damp cloth. Keep out of strong sun and hot cars.", "dims": [{"B": 110, "H": 120, "label": ""}], "shipping": "Dispatched in 2-4 working days. Tracked courier across India. Free shipping above ₹999.", "materials": "PLA.", "dimensions": "", "production": "Made to order on our own printer."}, "variants": {"options": [{"name": "Colour", "type": "colour", "values": [{"k": "grass-green", "hex": "#5cb83c", "label": "Grass green"}, {"k": "red", "hex": "#d42a2a", "label": "Red"}, {"k": "orange", "hex": "#ff6a13", "label": "Orange"}, {"k": "blue", "hex": "#1f6fd1", "label": "Blue"}, {"k": "forest-green", "hex": "#2e5e3a", "label": "Forest green"}, {"k": "lemon-yellow", "hex": "#f5dc3a", "label": "Lemon yellow"}, {"k": "black", "hex": "#222222", "label": "Black"}, {"k": "white", "hex": "#f7f7f7", "label": "White"}, {"k": "dark-blue", "hex": "#1d2b5c", "label": "Dark blue"}, {"k": "ivory", "hex": "#f2ead3", "label": "Ivory"}]}, {"name": "Material", "type": "text", "values": [{"k": "PLA", "label": "PLA"}]}]}, "productImages": ["https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/hoodie-pen-holder-g1.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/hoodie-pen-holder-g2.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/hoodie-pen-holder-d.jpg"], "reviews": [] },
  { art: ART["agarbatti"], "id": "lotus-om-agarbatti", "cat": "puja", "bulk": true, "name": "Lotus Om Agarbatti Stand", "tags": ["agarbatti", "incense", "puja", "diwali", "new"], "blurb": "A lotus with Om at its centre, and a dish around it for the ash.", "photo": "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/lotus-om-agarbatti-1.jpg", "price": 0, "quote": true, "specs": {"Size": "", "Layer": "", "Print": "", "Material": "PLA"}, "story": "Keeps the puja shelf clean through the day.", "details": {"care": "Wipe with a dry or damp cloth. Keep out of strong sun and hot cars.", "dims": [{"H": 110, "L": 145, "label": ""}], "shipping": "Dispatched in 2-4 working days. Tracked courier across India. Free shipping above ₹999.", "materials": "PLA.", "dimensions": "", "production": "Made to order on our own printer."}, "variants": {"options": [{"name": "Colour", "type": "colour", "values": [{"k": "skin", "hex": "#e8c4a0", "label": "Skin", "images": ["https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/lotus-om-agarbatti-c-skin.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/lotus-om-agarbatti-2.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/lotus-om-agarbatti-x-room.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/lotus-om-agarbatti-x-hand.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/lotus-om-agarbatti-x-detail.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/lotus-om-agarbatti-x-side.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/lotus-om-agarbatti-size.jpg"]}, {"k": "orange", "hex": "#ff6a13", "label": "Orange", "images": ["https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/lotus-om-agarbatti-c-orange.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/lotus-om-agarbatti-2.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/lotus-om-agarbatti-x-room.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/lotus-om-agarbatti-x-hand.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/lotus-om-agarbatti-x-detail.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/lotus-om-agarbatti-x-side.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/lotus-om-agarbatti-size.jpg"]}, {"k": "ivory", "hex": "#f2ead3", "label": "Ivory", "images": ["https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/lotus-om-agarbatti-c-ivory.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/lotus-om-agarbatti-2.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/lotus-om-agarbatti-x-room.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/lotus-om-agarbatti-x-hand.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/lotus-om-agarbatti-x-detail.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/lotus-om-agarbatti-x-side.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/lotus-om-agarbatti-size.jpg"]}]}, {"name": "Material", "type": "text", "values": [{"k": "PLA", "label": "PLA"}]}]}, "productImages": ["https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/lotus-om-agarbatti-1.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/lotus-om-agarbatti-2.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/lotus-om-agarbatti-x-room.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/lotus-om-agarbatti-x-hand.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/lotus-om-agarbatti-x-detail.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/lotus-om-agarbatti-x-side.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/lotus-om-agarbatti-size.jpg"], "reviews": [] },
  { art: ART["plaque"], "id": "radha-krishna-jharokha", "cat": "puja", "bulk": true, "name": "Radha Krishna Jharokha", "tags": ["wall", "puja", "decor", "gift", "new"], "blurb": "Radha and Krishna framed in a carved window.", "photo": "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/radha-krishna-jharokha-1.jpg", "price": 0, "quote": true, "specs": {"Size": "", "Layer": "", "Print": "", "Material": "PLA"}, "story": "For the puja room, a living-room wall or a housewarming gift.", "details": {"care": "Wipe with a dry or damp cloth. Keep out of strong sun and hot cars.", "dims": [{"B": 65, "H": 300, "L": 110, "label": ""}], "shipping": "Dispatched in 2-4 working days. Tracked courier across India. Free shipping above ₹999.", "materials": "PLA.", "dimensions": "", "production": "Made to order on our own printer."}, "variants": {"options": [{"name": "Material", "type": "text", "values": [{"k": "PLA", "label": "PLA"}]}]}, "productImages": ["https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/radha-krishna-jharokha-1.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/radha-krishna-jharokha-2.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/radha-krishna-jharokha-size.jpg"], "reviews": [] },
  { art: ART["planter"], "id": "legged-planters", "cat": "home", "bulk": true, "name": "Planters on Legs, Set of 2", "tags": ["planter", "plant", "desk", "new"], "blurb": "Two small pots standing on legs.", "photo": "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/legged-planters-g1.jpg", "price": 549, "quote": false, "specs": {"Size": "", "Layer": "", "Print": "", "Material": "PLA"}, "story": "For succulents and small plants on a desk or shelf. Design by FrSo on MakerWorld, printed under licence.", "details": {"care": "Wipe with a dry or damp cloth. Keep out of strong sun and hot cars.", "dims": [{"H": 90, "L": 90, "label": "Small"}, {"H": 135, "L": 135, "label": "Large"}], "shipping": "Dispatched in 2-4 working days. Tracked courier across India. Free shipping above ₹999.", "materials": "PLA.", "dimensions": "", "production": "Made to order on our own printer."}, "variants": {"options": [{"name": "Material", "type": "text", "values": [{"k": "PLA", "label": "PLA"}]}]}, "productImages": ["https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/legged-planters-g1.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/legged-planters-g2.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/legged-planters-d.jpg"], "reviews": [] },
  { art: ART["organizer"], "id": "pencil-box", "cat": "desk", "bulk": true, "name": "Pencil-Shaped Pencil Case", "tags": ["pencil", "box", "school", "kids", "new"], "blurb": "A pencil case shaped like a big pencil, with a cap that comes off.", "photo": "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/pencil-box-1.jpg", "price": 549, "quote": false, "specs": {"Size": "", "Layer": "", "Print": "", "Material": "PLA"}, "story": "Pens and pencils go inside the hollow body.", "details": {"care": "Wipe with a dry or damp cloth. Keep out of strong sun and hot cars.", "dims": [{"B": 55, "H": 55, "L": 270, "label": ""}], "shipping": "Dispatched in 2-4 working days. Tracked courier across India. Free shipping above ₹999.", "materials": "PLA.", "dimensions": "", "production": "Made to order on our own printer."}, "variants": {"options": [{"name": "Colour", "type": "colour", "values": [{"k": "blue", "hex": "#1f6fd1", "label": "Blue", "images": ["https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/pencil-box-c-blue.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/pencil-box-motion.webp", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/pencil-box-5.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/pencil-box-6.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/pencil-box-x-room.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/pencil-box-x-hand.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/pencil-box-x-detail.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/pencil-box-x-side.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/pencil-box-size.jpg"]}, {"k": "yellow", "hex": "#f5c518", "label": "Yellow", "images": ["https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/pencil-box-c-yellow.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/pencil-box-motion.webp", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/pencil-box-5.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/pencil-box-6.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/pencil-box-x-room.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/pencil-box-x-hand.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/pencil-box-x-detail.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/pencil-box-x-side.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/pencil-box-size.jpg"]}, {"k": "pink", "hex": "#f27fae", "label": "Pink", "images": ["https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/pencil-box-c-pink.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/pencil-box-motion.webp", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/pencil-box-5.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/pencil-box-6.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/pencil-box-x-room.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/pencil-box-x-hand.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/pencil-box-x-detail.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/pencil-box-x-side.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/pencil-box-size.jpg"]}]}, {"name": "Material", "type": "text", "values": [{"k": "PLA", "label": "PLA"}]}]}, "productImages": ["https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/pencil-box-1.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/pencil-box-motion.webp", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/pencil-box-5.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/pencil-box-6.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/pencil-box-2.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/pencil-box-3.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/pencil-box-4.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/pencil-box-x-room.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/pencil-box-x-hand.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/pencil-box-x-detail.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/pencil-box-x-side.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/pencil-box-size.jpg"], "reviews": [] },
  { art: ART["notecube"], "id": "fridge-calendar", "cat": "home", "bulk": true, "name": "Fridge Magnet Calendar", "tags": ["calendar", "magnet", "fridge", "new"], "blurb": "A month calendar on the fridge, made of magnetic tiles you move.", "photo": "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/fridge-calendar-g1.jpg", "price": 599, "quote": false, "specs": {"Size": "", "Layer": "", "Print": "", "Material": "PLA"}, "story": "Set the date each morning. Design by Michele on MakerWorld, printed under licence.", "details": {"care": "Wipe with a dry or damp cloth. Keep out of strong sun and hot cars.", "dims": [{"H": 120, "L": 170, "label": ""}], "shipping": "Dispatched in 2-4 working days. Tracked courier across India. Free shipping above ₹999.", "materials": "PLA.", "dimensions": "", "production": "Made to order on our own printer."}, "variants": {"options": [{"name": "Material", "type": "text", "values": [{"k": "PLA", "label": "PLA"}]}]}, "productImages": ["https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/fridge-calendar-g1.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/fridge-calendar-g2.jpg"], "reviews": [] },
  { art: ART["penpot"], "id": "dress-pen-holder", "cat": "desk", "bulk": true, "name": "Dress Pen Holder", "tags": ["pen", "holder", "desk", "gift", "new"], "blurb": "A pen pot shaped like a dress.", "photo": "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/dress-pen-holder-g1.jpg", "price": 549, "quote": false, "specs": {"Size": "", "Layer": "", "Print": "", "Material": "PLA"}, "story": "For a dressing table, a desk or a studio. Design by HOUBARY Production on MakerWorld, printed under licence.", "details": {"care": "Wipe with a dry or damp cloth. Keep out of strong sun and hot cars.", "shipping": "Dispatched in 2-4 working days. Tracked courier across India. Free shipping above ₹999.", "materials": "PLA.", "dimensions": "", "production": "Made to order on our own printer."}, "variants": {"options": [{"name": "Colour", "type": "colour", "values": [{"k": "red", "hex": "#d42a2a", "label": "Red"}, {"k": "orange", "hex": "#ff6a13", "label": "Orange"}, {"k": "forest-green", "hex": "#2e5e3a", "label": "Forest green"}, {"k": "grass-green", "hex": "#5cb83c", "label": "Grass green"}, {"k": "black", "hex": "#222222", "label": "Black"}, {"k": "ivory", "hex": "#f2ead3", "label": "Ivory"}]}, {"name": "Material", "type": "text", "values": [{"k": "PLA", "label": "PLA"}]}]}, "productImages": ["https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/dress-pen-holder-g1.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/dress-pen-holder-g2.jpg"], "reviews": [] },
  { art: ART["lamp"], "id": "mushroom-lamp", "cat": "light", "bulk": true, "name": "Mushroom Lamp", "tags": ["lamp", "light", "kids", "new"], "blurb": "A red-capped mushroom that glows from inside.", "photo": "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/mushroom-lamp-g1.jpg", "price": 849, "quote": false, "specs": {"Size": "", "Layer": "", "Print": "", "Material": "PLA"}, "story": "A soft light for a bedroom or a reading corner. Design by wuguigui on MakerWorld, printed under licence.", "details": {"care": "Wipe with a dry or damp cloth. Keep out of strong sun and hot cars.", "dims": [{"H": 254, "L": 190, "label": ""}], "shipping": "Dispatched in 2-4 working days. Tracked courier across India. Free shipping above ₹999.", "materials": "PLA.", "dimensions": "", "production": "Made to order on our own printer."}, "variants": {"options": [{"name": "Material", "type": "text", "values": [{"k": "PLA", "label": "PLA"}]}]}, "productImages": ["https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/mushroom-lamp-g1.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/mushroom-lamp-g2.jpg"], "reviews": [] },
  { art: ART["lamp"], "id": "ice-cream-lamp", "cat": "light", "bulk": true, "name": "Ice Cream Cone Lamp", "tags": ["lamp", "light", "kids", "gift", "new"], "blurb": "A scoop on a cone that glows.", "photo": "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/ice-cream-lamp-g1.jpg", "price": 899, "quote": false, "specs": {"Size": "", "Layer": "", "Print": "", "Material": "PLA"}, "story": "For a desk or a child's room. Design by KA10Design on MakerWorld, printed under licence.", "details": {"care": "Wipe with a dry or damp cloth. Keep out of strong sun and hot cars.", "shipping": "Dispatched in 2-4 working days. Tracked courier across India. Free shipping above ₹999.", "materials": "PLA.", "dimensions": "", "production": "Made to order on our own printer."}, "variants": {"options": [{"name": "Light", "type": "text", "values": [{"k": "white", "delta": 0, "label": "Warm and cool white LED"}, {"k": "rgb", "delta": 100, "label": "Colour LED with remote"}]}, {"name": "Material", "type": "text", "values": [{"k": "PLA", "label": "PLA"}]}]}, "productImages": ["https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/ice-cream-lamp-g1.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/ice-cream-lamp-g2.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/ice-cream-lamp-d.jpg"], "reviews": [] },
  { art: ART["keys"], "id": "weight-plate-keychain", "cat": "keys", "bulk": true, "name": "Weight Plate Keychain, Pack of 2", "tags": ["keychain", "gym", "gift", "new"], "blurb": "Two small gym weight plates on key rings.", "photo": "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/weight-plate-keychain-g1.jpg", "price": 149, "quote": false, "specs": {"Size": "", "Layer": "", "Print": "", "Material": "PLA"}, "story": "For someone who never misses leg day. Design by egitoni on MakerWorld, printed under licence.", "details": {"care": "Wipe with a dry or damp cloth. Keep out of strong sun and hot cars.", "shipping": "Dispatched in 2-4 working days. Tracked courier across India. Free shipping above ₹999.", "materials": "PLA.", "dimensions": "", "production": "Made to order on our own printer."}, "variants": {"options": [{"name": "Colour", "type": "colour", "values": [{"k": "green", "hex": "#3fae49", "label": "Green"}, {"k": "blue", "hex": "#1f6fd1", "label": "Blue"}, {"k": "black", "hex": "#222222", "label": "Black"}, {"k": "red", "hex": "#d42a2a", "label": "Red"}, {"k": "yellow", "hex": "#f5c518", "label": "Yellow"}, {"k": "purple", "hex": "#7b3fb5", "label": "Purple"}, {"k": "orange", "hex": "#ff6a13", "label": "Orange"}, {"k": "forest-green", "hex": "#2e5e3a", "label": "Forest green"}]}, {"name": "Material", "type": "text", "values": [{"k": "PLA", "label": "PLA"}]}]}, "productImages": ["https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/weight-plate-keychain-g1.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/weight-plate-keychain-g2.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/weight-plate-keychain-d.jpg"], "reviews": [] },
  { art: ART["keys"], "id": "houseplant-keychains", "cat": "keys", "bulk": true, "name": "Houseplant Keychains, Set of 6", "tags": ["keychain", "plant", "gift", "new"], "blurb": "Six tiny potted plants on key rings.", "photo": "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/houseplant-keychains-1.jpg", "price": 0, "quote": true, "specs": {"Size": "", "Layer": "", "Print": "", "Material": "PLA"}, "story": "Share them out, or keep one per set of keys.", "details": {"care": "Wipe with a dry or damp cloth. Keep out of strong sun and hot cars.", "shipping": "Dispatched in 2-4 working days. Tracked courier across India. Free shipping above ₹999.", "materials": "PLA.", "dimensions": "", "production": "Made to order on our own printer."}, "variants": {"options": [{"name": "Material", "type": "text", "values": [{"k": "PLA", "label": "PLA"}]}]}, "productImages": ["https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/houseplant-keychains-1.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/houseplant-keychains-2.jpg"], "reviews": [] },
  { art: ART["keys"], "id": "heart-keychains", "cat": "keys", "bulk": true, "name": "Heart Keychains, Set of 7", "tags": ["keychain", "heart", "valentine", "gift", "new"], "blurb": "Seven heart key rings.", "photo": "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/heart-keychains-1.jpg", "price": 0, "quote": true, "specs": {"Size": "", "Layer": "", "Print": "", "Material": "PLA"}, "story": "For a couple, a group of friends, or Valentine's Day.", "details": {"care": "Wipe with a dry or damp cloth. Keep out of strong sun and hot cars.", "shipping": "Dispatched in 2-4 working days. Tracked courier across India. Free shipping above ₹999.", "materials": "PLA.", "dimensions": "", "production": "Made to order on our own printer."}, "variants": {"options": [{"name": "Material", "type": "text", "values": [{"k": "PLA", "label": "PLA"}]}]}, "productImages": ["https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/heart-keychains-1.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/heart-keychains-2.jpg"], "reviews": [] },
  { art: ART["tray"], "id": "crocodile-tray", "cat": "home", "bulk": true, "name": "Crocodile Catch-All Tray", "tags": ["tray", "keys", "gift", "new"], "blurb": "A crocodile with an open back for keys, coins and rings.", "photo": "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/crocodile-tray-g1.jpg", "price": 499, "quote": false, "specs": {"Size": "", "Layer": "", "Print": "", "Material": "PLA"}, "story": "For the hallway or the bedside. Design by CheapScape Studios on MakerWorld, printed under licence.", "details": {"care": "Wipe with a dry or damp cloth. Keep out of strong sun and hot cars.", "dims": [{"B": 170, "L": 170, "label": "Small"}, {"B": 200, "L": 200, "label": "Medium"}, {"B": 250, "L": 250, "label": "Large"}, {"B": 300, "L": 300, "label": "Extra large"}], "shipping": "Dispatched in 2-4 working days. Tracked courier across India. Free shipping above ₹999.", "materials": "PLA.", "dimensions": "", "production": "Made to order on our own printer."}, "variants": {"options": [{"name": "Size", "type": "text", "values": [{"k": "small", "delta": 0, "label": "Small, 17 × 17 cm"}, {"k": "medium", "delta": 150, "label": "Medium, 20 × 20 cm"}, {"k": "large", "delta": 450, "label": "Large, 25 × 25 cm"}, {"k": "xl", "delta": 800, "label": "Extra large, 30 × 30 cm"}]}, {"name": "Material", "type": "text", "values": [{"k": "PLA", "label": "PLA"}]}]}, "productImages": ["https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/crocodile-tray-g1.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/crocodile-tray-g2.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/crocodile-tray-d.jpg"], "reviews": [] },
  { art: ART["giftbox"], "id": "cake-jewellery-box", "cat": "gifts", "bulk": true, "name": "Cake Jewellery Box", "tags": ["box", "jewellery", "gift", "birthday", "new"], "blurb": "A box that looks like a cake, with storage inside.", "photo": "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/cake-jewellery-box-g1.jpg", "price": 799, "quote": false, "specs": {"Size": "", "Layer": "", "Print": "", "Material": "PLA"}, "story": "For rings, earrings or a gift hidden inside. Design by Studiodily on MakerWorld, printed under licence.", "details": {"care": "Wipe with a dry or damp cloth. Keep out of strong sun and hot cars.", "shipping": "Dispatched in 2-4 working days. Tracked courier across India. Free shipping above ₹999.", "materials": "PLA.", "dimensions": "", "production": "Made to order on our own printer."}, "variants": {"options": [{"name": "Colour", "type": "colour", "values": [{"k": "pink-ivory-red", "hex": "#f4a6c0", "label": "Pink, ivory and red"}, {"k": "yellow-pink-red", "hex": "#f7d35b", "label": "Yellow, pink and red"}]}, {"name": "Size", "type": "text", "values": [{"k": "small", "delta": 0, "label": "Small"}, {"k": "medium", "delta": 300, "label": "Medium"}, {"k": "large", "delta": 700, "label": "Large"}]}, {"name": "Material", "type": "text", "values": [{"k": "PLA", "label": "PLA"}]}]}, "productImages": ["https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/cake-jewellery-box-g1.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/cake-jewellery-box-g2.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/cake-jewellery-box-d.jpg"], "reviews": [] },
  { art: ART["dino"], "id": "dinosaur-piggy-bank", "cat": "kids", "bulk": true, "name": "Dinosaur Piggy Bank", "tags": ["piggy bank", "kids", "gift", "new"], "blurb": "A dinosaur gullak for coins.", "photo": "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/dinosaur-piggy-bank-g1.jpg", "price": 599, "quote": false, "specs": {"Size": "", "Layer": "", "Print": "", "Material": "PLA"}, "story": "For a child saving up. Design by Maroni on MakerWorld, printed under licence.", "details": {"care": "Wipe with a dry or damp cloth. Keep out of strong sun and hot cars.", "dims": [{"H": 210, "label": ""}], "shipping": "Dispatched in 2-4 working days. Tracked courier across India. Free shipping above ₹999.", "materials": "PLA.", "dimensions": "", "production": "Made to order on our own printer."}, "variants": {"options": [{"name": "Colour", "type": "colour", "values": [{"k": "grass-green", "hex": "#5cb83c", "label": "Grass green"}, {"k": "pink", "hex": "#f27fae", "label": "Pink"}, {"k": "forest-green", "hex": "#2e5e3a", "label": "Forest green"}, {"k": "blue", "hex": "#1f6fd1", "label": "Blue"}, {"k": "red", "hex": "#d42a2a", "label": "Red"}, {"k": "yellow", "hex": "#f5c518", "label": "Yellow"}]}, {"name": "Material", "type": "text", "values": [{"k": "PLA", "label": "PLA"}]}]}, "productImages": ["https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/dinosaur-piggy-bank-g1.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/dinosaur-piggy-bank-g2.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/dinosaur-piggy-bank-d.jpg"], "reviews": [] },
  { art: ART["tractor"], "id": "tyre-pen-holder", "cat": "desk", "bulk": true, "name": "Tyre Stack Pen Holder", "tags": ["pen", "holder", "desk", "car", "gift", "new"], "blurb": "A pen holder made of stacked tyres.", "photo": "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/tyre-pen-holder-g1.jpg", "price": 549, "quote": false, "specs": {"Size": "", "Layer": "", "Print": "", "Material": "PLA"}, "story": "Pairs with our tractor tyre keychain. Design by Davewilhelm on MakerWorld, printed under licence.", "details": {"care": "Wipe with a dry or damp cloth. Keep out of strong sun and hot cars.", "shipping": "Dispatched in 2-4 working days. Tracked courier across India. Free shipping above ₹999.", "materials": "PLA.", "dimensions": "", "production": "Made to order on our own printer."}, "variants": {"options": [{"name": "Material", "type": "text", "values": [{"k": "PLA", "label": "PLA"}]}]}, "productImages": ["https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/tyre-pen-holder-g1.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/tyre-pen-holder-g2.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/tyre-pen-holder-d.jpg"], "reviews": [] },
  { art: ART["agarbatti"], "id": "ganesha-agarbatti", "cat": "puja", "bulk": true, "name": "Ganesha and Mushak Agarbatti Stand", "tags": ["agarbatti", "ganesha", "puja", "new"], "blurb": "Ganesha with Mushak, holding the stick over an ash tray.", "photo": "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/ganesha-agarbatti-1.jpg", "price": 0, "quote": true, "specs": {"Size": "", "Layer": "", "Print": "", "Material": "PLA"}, "story": "For the puja shelf.", "details": {"care": "Wipe with a dry or damp cloth. Keep out of strong sun and hot cars.", "shipping": "Dispatched in 2-4 working days. Tracked courier across India. Free shipping above ₹999.", "materials": "PLA.", "dimensions": "", "production": "Made to order on our own printer."}, "variants": {"options": [{"name": "Material", "type": "text", "values": [{"k": "PLA", "label": "PLA"}]}]}, "productImages": ["https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/ganesha-agarbatti-1.jpg", "https://fofjkevcrzxlaqbetqhq.supabase.co/storage/v1/object/public/product-images/ganesha-agarbatti-2.jpg"], "reviews": [] },
  { art: ART["plaque"], "id": "road-trip-plate-basic", "cat": "gifts", "bulk": false, "name": "Road Trip Plate, Basic", "tags": ["personalised", "gift", "travel", "new", "desk", "couple"], "blurb": "Your names, your cities and your route on a plate for the desk.", "photo": "assets/img/products/road-trip-plate-basic-1.jpg", "price": 699, "quote": false, "specs": {"Size": "120 x 160 mm plate, with a 96 mm wide stand", "Layer": "", "Print": "", "Material": "PLA"}, "story": "Upload your travel timeline, or write 5 to 8 cities in the order you visited them. It comes with a stand. Distances are in straight lines. The pictures are previews made from the print file. Yours is printed after you approve the design, so the colours can look a little different.", "custom": [{"type": "text", "label": "Names to print", "required": true, "max": 24, "placeholder": "e.g. Rahul & Priya"}, {"type": "text", "label": "Line under the names", "required": false, "max": 24, "placeholder": "e.g. Our 2026 journey"}, {"type": "image", "label": "Your travel timeline", "required": false, "either": true, "hint": "A screenshot or photo that shows your trips. We pick the cities from it. More pictures? Add them in WhatsApp."}, {"type": "textarea", "label": "Your cities, in order", "required": false, "either": true, "hint": "Skip this if you uploaded your timeline.", "max": 160, "placeholder": "e.g. Bangalore, Goa, Jaipur, Manali, Varanasi"}], "orderBy": "design", "details": {"care": "Wipe with a dry or damp cloth. Keep out of strong sun and hot cars.", "shipping": "Dispatched in 2-4 working days. Tracked courier across India. Free shipping above ₹999.", "materials": "PLA.", "dimensions": "120 x 160 mm plate, with a 96 mm wide stand", "production": "Made to order on our own printer."}, "variants": {"options": [{"name": "Colour", "type": "colour", "values": [{"k": "black-gold", "label": "Black and gold", "hex": "#1b1b1d", "images": ["assets/img/products/road-trip-plate-basic-1.jpg", "assets/img/products/road-trip-plate-basic-2.jpg", "assets/img/products/road-trip-plate-basic-flat.jpg", "assets/img/products/road-trip-plate-basic-detail.jpg", "assets/img/products/road-trip-plate-basic-evening.jpg", "assets/img/products/road-trip-plate-basic-colours.jpg"]}, {"k": "silver-black", "label": "Silver and black", "hex": "#b9bbc0", "images": ["assets/img/products/road-trip-plate-basic-c-silver-black.jpg", "assets/img/products/road-trip-plate-basic-c-silver-black-2.jpg"]}, {"k": "blue-white", "label": "Blue and white", "hex": "#1f55b5", "images": ["assets/img/products/road-trip-plate-basic-c-blue-white.jpg", "assets/img/products/road-trip-plate-basic-c-blue-white-2.jpg"]}]}]}, "productImages": ["assets/img/products/road-trip-plate-basic-1.jpg", "assets/img/products/road-trip-plate-basic-2.jpg", "assets/img/products/road-trip-plate-basic-flat.jpg", "assets/img/products/road-trip-plate-basic-detail.jpg", "assets/img/products/road-trip-plate-basic-evening.jpg", "assets/img/products/road-trip-plate-basic-colours.jpg"], "reviews": [] },
];
