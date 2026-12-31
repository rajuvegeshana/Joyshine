/* ============================================================
   JOYSHINE — one place to change everything business-related.
   Edit this file, reload. No build step, no npm, no server.
   ============================================================ */

window.JOYSHINE = {

  brand: {
    name: 'Joyshine',
    tagline: 'Creative things for a brighter everyday.',
    mission: 'Small things. Big joy.',
    blurb: 'Discover playful, useful and beautifully crafted products made to bring a little more joy into everyday life.',
    origin: 'Made in INDIA with love',
    email: 'joyshine.3d@gmail.com',
    instagram: 'https://www.instagram.com/joyshine3d',
  },

  /* ---- WhatsApp ----------------------------------------------
     Full international format, digits only. No +, no spaces.     */
  whatsapp: {
    number: '917337773186',
    greeting: 'New Joyshine order',
    customGreeting: 'Hi Joyshine! I would like to request a custom print.',
    bulkGreeting: 'Hi Joyshine! I would like bulk pricing.',
  },

  /* ---- Razorpay ----------------------------------------------
     The Key ID is public: every shop's checkout shows it. The Key
     Secret is not, and never goes in a file. Put REPLACE_ME back
     here to turn online payment off everywhere at once.          */
  razorpay: {
    keyId: 'rzp_live_UIaKjYO606GZ8h',
    themeColor: '#9b7bff',
  },

  /* ---- Where an order is placed ------------------------------
     'website' or 'whatsapp', for every product that does not say
     otherwise. One product is changed in the control panel, under
     Products, or in the order_by column of the spreadsheet.      */
  orders: { by: 'website' },

  /* ---- Customer accounts -------------------------------------
     Three ways to sign in; switch on any of them. Leave each off
     until schema-10-accounts.sql has been run and that way has been
     set up in Supabase; see README section 4b.                    */
  accounts: {
    email: true,      /* a code sent to the customer's inbox */
    google: false,
    whatsapp: false,  /* needs schema-14-courier.sql and the `wa` function */
  },

  /* ---- Following an order -------------------------------------
     `guest` is the page where an order number and a phone number are
     enough. `courier` is 'shadowfax', 'shiprocket' or false. It lets the
     panel book parcels and the shop ask for news of them. Leave it false
     until that courier's function is deployed; README section 4c. */
  tracking: { guest: true, courier: 'shadowfax' },

  /* ---- Money & shipping ------------------------------------ */
  currency: 'INR',
  currencySymbol: '₹',
  shipping: {
    flat: 79,
    freeAbove: 999,

    /* Off: everyone pays `flat`. On: the first six digits decide. A zone
       lists how its PIN codes start, the longest match wins, and the zone
       with no digits is everywhere else. `first` is the parcel up to one
       slab, `more` is each further slab. Edited in the control panel.  */
    byPin: true,
    slab: 2000,         /* grams, Shadowfax's first step */
    freeUpTo: 2000,     /* grams; above this a free order pays the extra only. 0 = no limit */
    box: { g: 500, l: 18, b: 14, h: 8 },   /* a parcel nobody has weighed yet; cm */
    /* The zones are Shadowfax's own, read from its rate calculator on
       30 December 2026 for 697 PIN codes. It charged 39, 49, 59 and 69 rupees
       up to 2 kg, plus 18% GST. A few districts straddle two zones, so
       the odd PIN is one step out. `more` is its usual step to 5 kg,
       not the introductory offer that was running then. */
    zones: [
      { name: 'Bangalore', pins: '560', first: 49, more: 15 },
      { name: 'Near Bangalore, up to about 300 km', pins: '515, 516, 561, 562, 563, 570, 571, 572, 573, 631, 632, 635, 636, 637, 643', first: 69, more: 25 },
      { name: 'Kerala, Himachal, Jammu, Kashmir, Ladakh, North East and the islands', pins: '17, 18, 19, 67, 68, 69, 737, 744, 78, 79', first: 99, more: 85 },
      { name: 'Rest of India', pins: '', first: 89, more: 50 },
    ],
  },

  /* ---- Bulk pricing tiers -----------------------------------
     off = percent off the unit price at that quantity.           */
  bulk: {
    askAbove: 20,
    tiers: [
      { min: 1,  max: 4,    off: 0 },
      { min: 5,  max: 9,    off: 5 },
      { min: 10, max: 24,   off: 10 },
      { min: 25, max: 49,   off: 15 },
      { min: 50, max: null, off: 20 },
    ],
  },

  /* ---- Custom print ---------------------------------------- */
  custom: {
    materials: ['PLA', 'PGLA', 'ABS', 'Resin', 'Not sure yet'],
    colours: ['White', 'Black', 'Pink', 'Yellow', 'Green', 'Blue', 'Gold', 'Let Joyshine choose'],
    sizes: ['Small (up to 60 mm)', 'Medium (60-120 mm)', 'Large (120-200 mm)', 'Extra large (200 mm+)', 'Not sure yet'],
    minQty: 1,
    turnaround: '2-3 days to quote, 3-7 days to print',
    fileTypes: '.stl, .3mf, .obj, .jpg, .png, .pdf',
    maxSizeMB: 25,        // storage refuses anything bigger (supabase/schema-4-uploads.sql)
  },

  /* ---- Occasions ---------------------------------------------
     The festival calendar lives in occasions.js and is edited in
     the admin panel (admin.html). This block is the master switch.

     auto          let today's festival re-skin the shop
     forceTheme    pin one look and ignore occasions entirely
     forceOccasion run a specific occasion right now, off-season   */
  occasions: {
    auto: true,
    forceTheme: 'bright',  // 'bright' | 'clay' | 'retro' | 'future' | null
    forceOccasion: null,   // an id from occasions.js, or null
  },

  /* ---- the hero -----------------------------------------------
     animation: print | float | turntable | assemble
     art: leave empty for the drawn unicorn, or an uploaded SVG / PNG */
  hero: { animation: 'print', art: '' },

  /* ---- the icon library ---------------------------------------
     Any of the shop's icons can be replaced from the panel. The key
     is the icon's name; the value is SVG markup or an image URL.
     Anything uploaded is stripped of scripts before it is used.     */
  icons: {},

  /* ---- type, per theme ----------------------------------------
     fonts.<theme> = { display, body, url }
     url is an optional @font-face source for a font you uploaded.   */
  fonts: {},

  /* ---- when something is missing ------------------------------
     Every one of these is editable in the panel under Content.     */
  errors: {
    notFound: {
      title: 'This page has wandered off',
      body: 'The link may be old, or we may have renamed something. Nothing is lost — start from one of these.',
      art: '',        /* leave empty for the drawn unicorn, or paste an image URL */
    },
    noProduct: {
      title: 'That product is not on the shelf',
      body: 'It may have sold out, or been retired. Here is what is on the shelf instead.',
      art: '',
    },
    noResults: {
      title: 'We could not find that yet',
      body: 'Nothing on the shelf matches it — which does not mean we cannot make it. Send us the idea and we will come back with a price.',
      art: '',
    },
    offline: {
      title: 'The shop cannot reach us',
      body: 'Your connection dropped, or we are having a moment. Everything here still works; the newest prices and products may be a few minutes behind.',
      art: '',
    },
  },

  /* ---- Engineering & prototyping service line ----------------
     Same studio, different customer. Wears the futuristic look.  */
  engineering: {
    active: true,
    name: 'Joyshine Engineering',
    tagline: 'Prototypes, jigs and short runs.',
    blurb: 'Functional parts in engineering plastics, printed and measured in our studio. Send a STEP or STL, get a quote and a lead time.',
    theme: 'future',
    /* false: the service page wears whatever the shop is wearing.
       true: it keeps the futuristic look whatever the shop does. */
    ownLook: false,
    whatsappGreeting: 'Hi Joyshine Engineering! I have a part to quote.',
    services: [
      ['Rapid prototyping', 'Form and fit parts in 24-72 hours so you can hold the thing before you commit to tooling.'],
      ['Jigs & fixtures', 'Assembly aids, drill guides and alignment blocks built around your part.'],
      ['Short-run manufacturing', 'Five to five hundred parts. Cheaper than tooling, faster than waiting for it.'],
      ['Replacement parts', 'Discontinued knobs, clips, housings and brackets, remodelled from a sample or a drawing.'],
      ['Enclosures', 'Housings for boards and sensors, with heat-set insert bosses and cable routing.'],
      ['Design for print', 'We fix wall thickness, overhangs and tolerances before it reaches the bed.'],
    ],
    materials: [
      ['PLA',  'Prototyping', '60 C',  'Cheapest and fastest. Form and fit only.'],
      ['PETG', 'Functional',  '75 C',  'Tough and a little flexible. Good general purpose part.'],
      ['ABS',  'Functional',  '95 C',  'Heat tolerant, machinable, solvent smoothable.'],
      ['Nylon','Engineering', '120 C', 'Living hinges, gears, snap fits. Absorbs moisture.'],
      ['Resin','Detail',      '60 C',  'Fifty microns for fine features. Brittle.'],
    ],
    specs: [
      ['Build volume',   '250 x 250 x 250 mm, larger parts printed in sections and bonded'],
      ['Layer height',   '0.05 mm resin, 0.12-0.28 mm filament'],
      ['Tolerance',      'Typically +/- 0.3 mm or +/- 0.3%, whichever is greater'],
      ['Files accepted', 'STEP, STL, 3MF, OBJ, IGES, or a dimensioned drawing'],
      ['Lead time',      'Quote in 24 hours, parts in 2-7 days depending on quantity'],
      ['Minimum order',  'None. One part is a fine order.'],
    ],
  },

  /* ---- Supabase (optional) ------------------------------------
     Fill these in and the control panel saves straight to the
     cloud — no downloading and committing a file. Leave them
     blank and everything falls back to assets/data/site.json.

     The anon key is PUBLIC. It belongs in this file. What keeps
     your shop safe is Row Level Security, set up by running
     supabase/schema.sql. Never paste the service_role key here. */
  supabase: {
    url: 'https://fofjkevcrzxlaqbetqhq.supabase.co',
    anonKey: 'sb_publishable_wXgPdGGVAfiwttCqaEY2tw_mOfYLYep',
    table: 'settings',
    row: 'site',
  },

  /* ---- Marketing: launch banner, ribbon, welcome offer --------
     All of it is editable in the control panel.                  */
  marketing: {
    /* The banner at the top of the home page. It takes its price from the
       product, and disappears if the product is hidden. `art` is a scene drawn
       for one product; choose another in the panel and the banner goes back to
       that product's own photo, so it never shows the wrong thing. */
    launch: {
      on: true, product: 'road-trip-plate-basic',
      eyebrow: 'Just launched', title: 'Your road trip, on a plate for your desk.',
      body: 'Send us 5 to 8 cities in the order you visited them. We print your route and your names on a plate with its own stand.',
      cta: 'Shop now',
      art: { for: 'road-trip-plate-basic', style: 'road',
             wide: 'assets/img/banner/road-trip-wide.webp', phone: 'assets/img/banner/road-trip-phone.webp' },
    },
    /* A free gift once the goods in the cart reach `above`. The customer picks
       one of the products named here; a hidden product drops out by itself, and
       with none left the offer and its ribbon line disappear. */
    gift: { on: true, above: 1999, first: 'butterfly-magnets', second: 'weight-plate-keychain', third: '' },
    ribbon: { on: false, text: '', cta: '', href: '#/shop', dismissible: true },
    welcome: {
      on: false, delay: 6, art: 'giftbox',
      eyebrow: 'Welcome', title: '', body: '',
      code: '', cta: 'Start shopping', href: '#/shop', small: '',
    },
  },

  /* ---- Legal & policies ---------------------------------------
     Razorpay will not activate an account without these pages on
     the site. Fill in the blanks below in the control panel; the
     footer links stay hidden until `published` is true, so the
     shop never shows a half-written policy.

     Everything left empty is something only you know. Nothing
     here is guessed on your behalf.                               */
  legal: {
    published: false,
    entity: '',            // the name you trade and invoice under
    address: '',           // full address, as registered
    gst: '',               // GSTIN, or leave blank if not registered
    email: 'joyshine.3d@gmail.com',
    phone: '+91 73377 73186',
    returnDays: 7,         // days to raise a return on unused shelf items
    refundDays: 7,         // working days to refund once approved
    dispatchDays: '2-4',   // working days before it ships
    deliveryDays: '2-6',   // working days in transit
    cancelHours: 24,       // hours to cancel before printing starts
    jurisdiction: '',      // the city whose courts govern disputes
  },

  /* ---- Analytics ----------------------------------------------
     Google Analytics 4. Nothing loads until the visitor agrees,
     so declining means no Google cookies at all. The shop's own
     visit counter is separate and always on.                     */
  analytics: {
    on: true,
    ga4: 'G-66TDCC1TTN',
  },

  /* ---- SEO ---------------------------------------------------- */
  seo: {
    title: 'Joyshine \u2014 Creative things for a brighter everyday',
    description: 'Joyshine makes 3D-printed and handcrafted things for everyday life \u2014 puja accessories, lamps, desk pieces, kids toys, keychains and custom prints.',
    keywords: '3d printing india, agarbatti stand, mushroom lamp, custom 3d print, return gifts',
    ogImage: '',
  },

  /* ---- Which look loads first: bright | clay | retro | future -------- */
  defaultTheme: 'bright',

  /* ---- Homepage rails: reorder or delete freely -------------
     kind: 'new' | 'trending' | 'bestseller' | 'gift' | 'under'
           | 'festival' | 'cat' | 'badge' | 'recent'             */
  rails: [
    { kind: 'new',        title: 'New Arrivals',      note: 'Fresh off the print bed.' },
    { kind: 'bestseller', title: 'Best Sellers',      note: 'What everyone is buying.' },
    { kind: 'festival',   title: null,                note: null },
    { kind: 'under',      title: 'Under ₹299',   note: 'Small joys, small spends.', max: 299 },
    { kind: 'gift',       title: 'Gift Ideas',        note: 'Wrapped, named, ready to hand over.' },
    { kind: 'trending',   title: 'Trending',          note: 'Moving fast this week.' },
    { kind: 'under',      title: 'Under ₹499',   note: 'Return gifts and little treats.', max: 499 },
    { kind: 'cat',        title: 'Made for Your Home',note: 'Decor that earns its shelf space.', cat: 'home' },
    { kind: 'badge',      title: 'Cute & Quirky',     note: 'Things you did not know you needed.', badge: 'quirky' },
    { kind: 'badge',      title: 'Personalised',      note: 'Your name, your colours, your idea.', badge: 'personalised' },
    { kind: 'recent',     title: 'Continue Exploring',note: 'Where you left off.' },
  ],
};
