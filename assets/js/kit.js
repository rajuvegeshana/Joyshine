/* ===========================================================
   THEME KIT — what makes each look a place rather than a
   palette. Every theme brings its own motif drifting behind
   the page, its own accessory on the unicorn, its own accent
   icon and its own line of atmosphere.

   All of it is decoration: aria-hidden, pointer-events none,
   and still under prefers-reduced-motion. The motion lives in
   assets/css/character.css, keyed off data-theme.
   =========================================================== */
window.KIT = (() => {
'use strict';

/* a motif is one small shape, repeated and drifted by CSS.
   an accessory is drawn on the 200x200 hero unicorn.
   the spark is the accent icon in buttons and empty states. */
const K = {

  bright: {
    words: { browse: 'Shop by shelf.', strip: 'Made to order', empty: 'Nothing here yet. Try another shelf.' },
    note: 'Printed after you order',
    hud: 'Unicorn',
    count: 14,
    motif: '<svg viewBox="0 0 40 40"><path d="M20 2 24 16l14 4-14 4-4 14-4-14L2 20l14-4z" fill="var(--art-3)"/></svg>',
    spark: window.ICONS.spark,
    acc: '',
  },

  clay: {
    words: { browse: 'Every shelf, one little studio.', strip: 'Pressed, sanded, packed by hand', empty: 'Nothing here yet — the shelf is waiting.' },
    note: 'Pressed soft, printed slow',
    hud: 'Unicorn',
    count: 9,
    motif: '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="16" fill="var(--art-2)" opacity=".5"/><circle cx="14" cy="14" r="5" fill="var(--sheen)" opacity=".7"/></svg>',
    spark: window.ICONS.spark,
    acc: '<g class="acc"><ellipse cx="136" cy="44" rx="8" ry="6" fill="var(--art-3)" opacity=".92" transform="rotate(-18 136 44)"/><circle cx="136" cy="44" r="2.4" fill="var(--art-4)" opacity=".5"/><path d="M128 52q4-8 10-8" stroke="var(--art-3)" stroke-width="2.6" fill="none" stroke-linecap="round" opacity=".7"/></g>',
  },

  retro: {
    words: { browse: 'Every shelf, one loud little studio.', strip: 'Airbrushed finish, chrome trim', empty: 'Empty shelf. Cue the tumbleweed.' },
    note: 'Airbrushed and chrome trimmed',
    hud: 'Sunset badge',
    count: 10,
    motif: '<svg viewBox="0 0 40 40"><path d="M20 3 24 16l13 4-13 4-4 13-4-13-13-4 13-4z" fill="var(--art-3)" opacity=".75"/></svg>',
    spark: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2 15 9.2 22.5 10l-5.6 5 1.7 7.4L12 18.6 5.4 22.4 7.1 15 1.5 10l7.5-.8z"/></svg>',
    acc: '<g class="acc"><path d="M86 60h42" stroke="var(--art-4)" stroke-width="6" stroke-linecap="round" opacity=".9"/><circle cx="104" cy="62" r="9" fill="var(--art-4)"/><circle cx="106" cy="59" r="2.6" fill="var(--art-3)"/><circle cx="124" cy="58" r="7" fill="var(--art-4)" opacity=".85"/><path d="M30 172h20l-4 10H34z" fill="var(--art-3)"/><circle cx="36" cy="184" r="4" fill="var(--art-4)"/><circle cx="48" cy="184" r="4" fill="var(--art-4)"/></g>',
  },

  future: {
    words: { browse: 'Every shelf. One calibrated studio.', strip: 'Tolerance ±0.3 mm', empty: 'No results in this sector.' },
    note: 'Calibrated to 0.05 mm',
    hud: 'Bracket v4',
    count: 12,
    motif: '<svg viewBox="0 0 40 40"><path d="M20 4 34 12v16l-14 8-14-8V12z" fill="none" stroke="var(--grid)" stroke-width="2"/><circle cx="20" cy="20" r="2.5" fill="var(--art-2)"/></svg>',
    spark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 2.6 20 7v10l-8 4.4L4 17V7z"/><path d="M12 8.4 16 10.6v4.8L12 17.6 8 15.4v-4.8z" fill="currentColor" stroke="none" opacity=".55"/></svg>',
    acc: '<g class="acc"><rect x="84" y="52" width="52" height="16" rx="6" fill="var(--art-3)" opacity=".26"/><path d="M84 60h52" stroke="var(--art-3)" stroke-width="2.6" stroke-linecap="round" opacity=".95"/><path d="M40 30h10M40 30v10M170 30h-10M170 30v10M40 176h10M40 176v-10M170 176h-10M170 176v-10" stroke="var(--art-3)" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".7"/></g>',
  },

  halloween: {
    words: { browse: 'Every shelf, one haunted studio.', strip: 'Printed after dark', empty: 'Nothing here. Spooky, really.' },
    note: 'Spooky, but make it pastel',
    hud: 'Pumpkin lamp',
    count: 9,
    motif: '<svg viewBox="0 0 40 40"><path d="M4 22q6-8 8 0 4-5 8 0 4-5 8 0 2-8 8 0-6 8-16 8T4 22z" fill="var(--art-4)" opacity=".55"/></svg>',
    spark: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M2 12q4-5 5 0 2.5-3.2 5 0 2.5-3.2 5 0 1-5 5 0-3.6 5-10 5T2 12z"/></svg>',
    acc: '<g class="acc"><path d="M150 14 132 46h26z" fill="var(--art-4)" opacity=".95"/><path d="M124 48h44" stroke="var(--art-4)" stroke-width="6" stroke-linecap="round"/><path d="M134 44h20" stroke="var(--art-2)" stroke-width="4" stroke-linecap="round"/><g><ellipse cx="46" cy="166" rx="16" ry="13" fill="var(--art-1)"/><path d="M46 153v-6" stroke="var(--art-3)" stroke-width="3.4" stroke-linecap="round"/><path d="M40 163l4 4-4 3M52 163l-4 4 4 3" stroke="var(--art-4)" stroke-width="2.4" fill="none" stroke-linecap="round"/></g></g>',
  },

  diwali: {
    words: { browse: 'Every shelf, lit for the season.', strip: 'Lamps, rangoli and little gifts', empty: 'Nothing here yet — light it up another day.' },
    note: 'Lamps lit, rangoli drawn',
    hud: 'Diya set',
    count: 11,
    motif: '<svg viewBox="0 0 40 40"><path d="M20 6q7 9 7 14a7 7 0 0 1-14 0c0-5 7-14 7-14z" fill="var(--art-3)" opacity=".85"/><path d="M20 14q3 4 3 6a3 3 0 0 1-6 0c0-2 3-6 3-6z" fill="var(--art-1)"/></svg>',
    spark: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2q7 9 7 14a7 7 0 0 1-14 0c0-5 7-14 7-14z"/></svg>',
    acc: '<g class="acc"><path d="M34 170q10 8 22 0-2 10-11 10t-11-10z" fill="var(--art-3)"/><path d="M45 160q3 5 3 7a3 3 0 0 1-6 0c0-2 3-7 3-7z" fill="var(--art-1)"/><circle cx="112" cy="60" r="44" fill="none" stroke="var(--art-3)" stroke-width="2" opacity=".45" stroke-dasharray="4 8"/><path d="M150 96l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="var(--art-3)" opacity=".9"/></g>',
  },

  holi: {
    words: { browse: 'Every shelf, every colour going.', strip: 'Colour on everything', empty: 'Nothing here. Go throw some colour instead.' },
    note: 'Colour on everything',
    hud: 'Powder pots',
    count: 14,
    motif: '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="11" fill="var(--art-2)" opacity=".8"/><circle cx="30" cy="12" r="4" fill="var(--art-3)" opacity=".85"/><circle cx="11" cy="28" r="3" fill="var(--art-1)" opacity=".85"/></svg>',
    spark: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="10" cy="13" r="6"/><circle cx="18" cy="7" r="3"/><circle cx="6" cy="5" r="2.2"/><circle cx="19" cy="18" r="2.2"/></svg>',
    acc: '<g class="acc"><circle cx="86" cy="118" r="9" fill="var(--art-3)" opacity=".8"/><circle cx="118" cy="132" r="6" fill="var(--art-2)" opacity=".8"/><circle cx="76" cy="140" r="5" fill="var(--art-1)" opacity=".8"/><circle cx="128" cy="104" r="4" fill="var(--art-3)" opacity=".7"/><path d="M150 150l16-10" stroke="var(--art-2)" stroke-width="7" stroke-linecap="round"/><circle cx="170" cy="138" r="7" fill="var(--art-3)"/></g>',
  },

  christmas: {
    words: { browse: 'Every shelf, wrapped and waiting.', strip: 'Wrapped, named, ready', empty: 'Nothing under this tree yet.' },
    note: 'Snow on the print bed',
    hud: 'Tree topper',
    count: 14,
    motif: '<svg viewBox="0 0 40 40"><path d="M20 4v32M6 12l28 16M34 12 6 28" stroke="var(--sheen)" stroke-width="3" stroke-linecap="round"/></svg>',
    spark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 2v20M3.4 7 20.6 17M20.6 7 3.4 17"/></svg>',
    acc: '<g class="acc"><path d="M124 40q18-20 32-4l-6 14h-24z" fill="var(--art-2)"/><path d="M120 52h38" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity=".94"/><circle cx="158" cy="38" r="6" fill="#fff" opacity=".94"/><path d="M96 130q24 10 44 0" stroke="var(--art-2)" stroke-width="10" fill="none" stroke-linecap="round"/><path d="M116 136v16" stroke="var(--art-2)" stroke-width="7" stroke-linecap="round"/></g>',
  },

  newyear: {
    words: { browse: 'Every shelf, ready for the new year.', strip: 'Midnight, gold and a few fireworks', empty: 'Nothing here yet. A fresh page, then.' },
    note: 'Fireworks over the print bed',
    hud: 'First print of the year',
    count: 12,
    motif: '<svg viewBox="0 0 40 40"><g stroke-width="2.2" stroke-linecap="round"><path d="M20 13V4M20 27v9M13 20H4M27 20h9" stroke="var(--art-3)"/><path d="m15 15-5.5-5.5M25 15l5.5-5.5M15 25l-5.5 5.5M25 25l5.5 5.5" stroke="var(--art-2)"/></g><circle cx="20" cy="20" r="2" fill="var(--art-3)"/></svg>',
    spark: window.ICONS.spark,
    acc: '<g class="acc"><g stroke-width="3" stroke-linecap="round"><path d="M160 34V22M160 50v12M152 42h-12M168 42h12" stroke="var(--art-3)"/><path d="m154 36-8-8M166 36l8-8M154 48l-8 8M166 48l8 8" stroke="var(--art-2)"/><path d="M36 78v-8M36 90v8M30 84h-8M42 84h8" stroke="var(--art-3)"/></g><path d="M46 158l3.5 8.5L58 170l-8.5 3.5L46 182l-3.5-8.5L34 170l8.5-3.5z" fill="var(--art-3)"/></g>',
  },

  navratri: {
    words: { browse: 'Every shelf, nine nights.', strip: 'Nine nights, nine colours', empty: 'Nothing here — the floor is still empty.' },
    note: 'Nine nights, nine colours',
    hud: 'Dandiya pair',
    count: 12,
    motif: '<svg viewBox="0 0 40 40"><rect x="18" y="4" width="4" height="32" rx="2" fill="var(--art-3)"/><circle cx="20" cy="6" r="4" fill="var(--art-2)"/><circle cx="20" cy="34" r="4" fill="var(--art-1)"/></svg>',
    spark: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="10.5" y="3" width="3" height="18" rx="1.5"/><circle cx="12" cy="3.4" r="2.6"/><circle cx="12" cy="20.6" r="2.6"/></svg>',
    acc: '<g class="acc"><path d="M74 118q26 16 52 0l-6 34H80z" fill="var(--art-2)" opacity=".55"/><path d="M78 118q24 14 48 0" stroke="var(--art-3)" stroke-width="3" fill="none"/><rect x="152" y="96" width="5" height="40" rx="2.5" fill="var(--art-3)" transform="rotate(18 154 116)"/><rect x="164" y="96" width="5" height="40" rx="2.5" fill="var(--art-1)" transform="rotate(-18 166 116)"/></g>',
  },

  ganesh: {
    words: { browse: 'Every shelf for the season.', strip: 'Modaks on the print bed', empty: 'Nothing here yet.' },
    note: 'Modaks on the print bed',
    hud: 'Modak tray',
    count: 10,
    motif: '<svg viewBox="0 0 40 40"><path d="M20 5c7 8 12 15 12 20a12 12 0 0 1-24 0c0-5 5-12 12-20z" fill="var(--art-3)" opacity=".8"/><path d="M8 27h24" stroke="var(--art-4)" stroke-width="2" opacity=".3"/></svg>',
    spark: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2c5 6 8 10 8 14a8 8 0 1 1-16 0c0-4 3-8 8-14z"/></svg>',
    acc: '<g class="acc"><path d="M46 150c5 6 8 10 8 13a8 8 0 0 1-16 0c0-3 3-7 8-13z" fill="var(--art-3)"/><path d="M36 172h20" stroke="var(--art-4)" stroke-width="2.6" stroke-linecap="round" opacity=".5"/><path d="M142 40q10 8 0 16-10-8 0-16z" fill="var(--art-2)" opacity=".85"/><path d="M134 44q-12 4-12 12M150 44q12 4 12 12" stroke="var(--art-3)" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".6"/></g>',
  },

  krishna: {
    words: { browse: 'Every shelf, one flute.', strip: 'Feather, flute and butter', empty: 'Nothing here — the pot is empty.' },
    note: 'Feather, flute and butter',
    hud: 'Flute charm',
    count: 10,
    motif: '<svg viewBox="0 0 40 40"><path d="M20 38V14" stroke="var(--art-3)" stroke-width="2.4" stroke-linecap="round"/><ellipse cx="20" cy="12" rx="8" ry="11" fill="var(--art-2)" opacity=".75"/><ellipse cx="20" cy="11" rx="3.4" ry="4.6" fill="var(--art-3)"/></svg>',
    spark: '<svg viewBox="0 0 24 24" fill="currentColor"><ellipse cx="12" cy="8" rx="5.4" ry="7"/><path d="M12 22V10" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
    acc: '<g class="acc"><ellipse cx="144" cy="36" rx="8" ry="11" fill="var(--art-2)" opacity=".9" transform="rotate(24 144 36)"/><ellipse cx="144" cy="34" rx="3.2" ry="4.4" fill="var(--art-3)" transform="rotate(24 144 34)"/><path d="M140 48 130 58" stroke="var(--art-3)" stroke-width="2.4" stroke-linecap="round" opacity=".7"/><rect x="128" y="140" width="44" height="6" rx="3" fill="var(--art-3)" transform="rotate(-12 150 143)"/><circle cx="140" cy="146" r="1.8" fill="var(--art-4)"/><circle cx="150" cy="144" r="1.8" fill="var(--art-4)"/><circle cx="160" cy="142" r="1.8" fill="var(--art-4)"/></g>',
  },

  tiranga: {
    words: { browse: 'Every shelf, made in India.', strip: 'Designed and printed here', empty: 'Nothing here yet.' },
    note: 'Saffron, white and green',
    hud: 'Chakra badge',
    count: 10,
    motif: '<svg viewBox="0 0 40 40"><rect x="4" y="10" width="32" height="6" rx="3" fill="var(--art-1)"/><rect x="4" y="18" width="32" height="6" rx="3" fill="var(--sheen)"/><rect x="4" y="26" width="32" height="6" rx="3" fill="var(--art-2)"/></svg>',
    spark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="8.4"/><circle cx="12" cy="12" r="2" fill="currentColor" stroke="none"/><path d="M12 3.6v16.8M3.6 12h16.8M6 6l12 12M18 6 6 18"/></svg>',
    acc: '<g class="acc"><path d="M74 104q26 14 52 2l4 12q-30 14-58 0z" fill="var(--art-1)" opacity=".8"/><path d="M74 116q26 14 52 2l3 9q-28 13-54 0z" fill="var(--art-2)" opacity=".75"/><circle cx="100" cy="118" r="8" fill="none" stroke="var(--art-4)" stroke-width="2" opacity=".8"/><path d="M100 110v16M92 118h16M94.3 112.3l11.4 11.4M105.7 112.3l-11.4 11.4" stroke="var(--art-4)" stroke-width="1.4" opacity=".6"/></g>',
  },

  /* ---- Valentine's week: seven days, seven rooms --------- */

  rose: {
    words: { browse: 'Every shelf, in full bloom.', strip: 'Printed roses do not wilt', empty: 'Nothing in bloom here yet.' },
    note: 'Petals on the print bed',
    hud: 'Rose stem',
    count: 12,
    motif: '<svg viewBox="0 0 40 40"><path d="M20 4q14 6 14 18T20 36 6 22 20 4z" fill="var(--art-2)" opacity=".75"/><path d="M20 8q9 6 9 14t-9 10z" fill="var(--art-1)" opacity=".6"/></svg>',
    spark: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2q9 4 9 11a9 9 0 0 1-18 0c0-7 9-11 9-11z"/></svg>',
    acc: '<g class="acc"><path d="M150 96q12 2 14 14t-12 16q-10-4-10-16z" fill="var(--art-2)" opacity=".9"/><path d="M152 126v22" stroke="var(--art-3)" stroke-width="3" stroke-linecap="round"/><path d="M152 134q-10-2-12-10 10-1 12 6z" fill="var(--art-3)"/><path d="M120 46q6-8 14-4" stroke="var(--art-2)" stroke-width="3" fill="none" stroke-linecap="round"/></g>',
  },

  propose: {
    words: { browse: 'Every shelf. One good question.', strip: 'Made to be handed over', empty: 'Nothing here to go down on one knee for.' },
    note: 'On one knee, nicely finished',
    hud: 'Ring box',
    count: 10,
    motif: '<svg viewBox="0 0 40 40"><circle cx="20" cy="24" r="10" fill="none" stroke="var(--art-1)" stroke-width="3"/><path d="M20 6l3.4 6H16.6z" fill="var(--art-3)"/></svg>',
    spark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="15" r="6"/><path d="M12 3l3 4.4H9z" fill="currentColor" stroke="none"/></svg>',
    acc: '<g class="acc"><rect x="126" y="150" width="36" height="24" rx="5" fill="var(--art-4)" opacity=".85"/><path d="M126 156h36" stroke="var(--art-3)" stroke-width="2" opacity=".6"/><circle cx="144" cy="142" r="8" fill="none" stroke="var(--art-1)" stroke-width="3"/><path d="M144 126l4 7h-8z" fill="var(--art-3)"/><path d="M140 44l2.6 6 6 2.6-6 2.6-2.6 6-2.6-6-6-2.6 6-2.6z" fill="var(--art-3)" opacity=".85"/></g>',
  },

  chocolate: {
    words: { browse: 'Every shelf, one sweet counter.', strip: 'Everything but the cocoa', empty: 'The box is empty.' },
    note: 'Cocoa, caramel and cream',
    hud: 'Truffle box',
    count: 11,
    motif: '<svg viewBox="0 0 40 40"><rect x="6" y="6" width="28" height="28" rx="4" fill="var(--art-2)"/><path d="M20 6v28M6 20h28" stroke="var(--art-4)" stroke-width="2" opacity=".45"/><rect x="9" y="9" width="8" height="8" rx="2" fill="var(--art-1)" opacity=".7"/></svg>',
    spark: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M12 3v18M3 12h18" stroke="var(--brand-ink, #fff)" stroke-width="1.6" opacity=".5"/></svg>',
    acc: '<g class="acc"><rect x="120" y="146" width="44" height="28" rx="5" fill="var(--art-2)"/><path d="M120 156h44M142 146v28" stroke="var(--art-4)" stroke-width="2.4" opacity=".5"/><path d="M118 46q10-6 18 0" stroke="var(--art-3)" stroke-width="3.4" fill="none" stroke-linecap="round" opacity=".8"/><circle cx="124" cy="124" r="5" fill="var(--art-3)" opacity=".8"/></g>',
  },

  teddy: {
    words: { browse: 'Every shelf of soft things.', strip: 'Soft, stuffed and printed', empty: 'Nothing to cuddle here yet.' },
    note: 'Soft, stuffed and printed',
    hud: 'Teddy set',
    count: 10,
    motif: '<svg viewBox="0 0 40 40"><circle cx="20" cy="24" r="9" fill="var(--art-1)" opacity=".8"/><circle cx="11" cy="13" r="4" fill="var(--art-1)" opacity=".7"/><circle cx="20" cy="10" r="4" fill="var(--art-1)" opacity=".7"/><circle cx="29" cy="13" r="4" fill="var(--art-1)" opacity=".7"/></svg>',
    spark: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="15" r="6"/><circle cx="6" cy="7" r="2.8"/><circle cx="12" cy="5" r="2.8"/><circle cx="18" cy="7" r="2.8"/></svg>',
    acc: '<g class="acc"><circle cx="46" cy="162" r="15" fill="var(--art-1)"/><circle cx="36" cy="149" r="6" fill="var(--art-1)"/><circle cx="56" cy="149" r="6" fill="var(--art-1)"/><circle cx="41" cy="160" r="2" fill="var(--art-4)"/><circle cx="51" cy="160" r="2" fill="var(--art-4)"/><ellipse cx="46" cy="167" rx="5" ry="4" fill="var(--art-3)"/><path d="M120 44q10-10 20-4" stroke="var(--art-2)" stroke-width="4" fill="none" stroke-linecap="round" opacity=".75"/></g>',
  },

  promise: {
    words: { browse: 'Every shelf, written down.', strip: 'Written down and kept', empty: 'Nothing promised here yet.' },
    note: 'Written down and kept',
    hud: 'Knot charm',
    count: 10,
    motif: '<svg viewBox="0 0 40 40"><path d="M10 26q10-16 20 0" stroke="var(--art-1)" stroke-width="3.4" fill="none" stroke-linecap="round"/><circle cx="10" cy="26" r="3.4" fill="var(--art-2)"/><circle cx="30" cy="26" r="3.4" fill="var(--art-2)"/></svg>',
    spark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 15q6-10 12 0"/><circle cx="6" cy="15" r="2.2" fill="currentColor"/><circle cx="18" cy="15" r="2.2" fill="currentColor"/></svg>',
    acc: '<g class="acc"><path d="M132 140q14-18 28 0" stroke="var(--art-1)" stroke-width="4" fill="none" stroke-linecap="round"/><circle cx="132" cy="140" r="4.4" fill="var(--art-2)"/><circle cx="160" cy="140" r="4.4" fill="var(--art-2)"/><path d="M112 44h30" stroke="var(--art-3)" stroke-width="3" stroke-linecap="round" opacity=".7"/></g>',
  },

  hug: {
    words: { browse: 'Every shelf, arms open.', strip: 'Round, warm and palm-sized', empty: 'Nothing here — have a hug instead.' },
    note: 'Arms out, printer warm',
    hud: 'Round plush',
    count: 9,
    motif: '<svg viewBox="0 0 40 40"><path d="M6 24q6-12 14-4 8-8 14 4-7 12-14 12T6 24z" fill="var(--art-2)" opacity=".7"/></svg>',
    spark: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M2 13q4-8 10-3 6-5 10 3-5 8-10 8T2 13z"/></svg>',
    acc: '<g class="acc"><path d="M58 118q-16 10-10 30" stroke="var(--art-1)" stroke-width="11" fill="none" stroke-linecap="round" opacity=".85"/><path d="M148 110q18 8 12 30" stroke="var(--art-1)" stroke-width="11" fill="none" stroke-linecap="round" opacity=".85"/><path d="M118 46q10-8 18-2" stroke="var(--art-3)" stroke-width="3.4" fill="none" stroke-linecap="round" opacity=".7"/></g>',
  },

  kiss: {
    words: { browse: 'Every shelf, sealed with one.', strip: 'Sealed with one', empty: 'Nothing here yet.' },
    note: 'Sealed with one',
    hud: 'Lip charm',
    count: 12,
    motif: '<svg viewBox="0 0 40 40"><path d="M6 18q7-9 14-2 7-7 14 2-6 14-14 14T6 18z" fill="var(--art-1)"/><path d="M8 19h24" stroke="var(--art-4)" stroke-width="1.6" opacity=".4"/></svg>',
    spark: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M2 9q6-7 10-1 4-6 10 1-5 11-10 11T2 9z"/></svg>',
    acc: '<g class="acc"><path d="M78 84q6-7 11-1 5-6 11 1-5 10-11 10t-11-10z" fill="var(--art-1)" opacity=".9"/><path d="M118 44q9-7 16-1" stroke="var(--art-1)" stroke-width="3.4" fill="none" stroke-linecap="round"/><path d="M52 150l3 6 6 3-6 3-3 6-3-6-6-3 6-3z" fill="var(--art-3)"/></g>',
  },

  valentine: {
    words: { browse: 'Every shelf, hearts and all.', strip: 'Hearts wherever they fit', empty: 'Nothing here yet — try another shelf.' },
    note: 'Hearts wherever they fit',
    hud: 'Heart plaque',
    count: 13,
    motif: '<svg viewBox="0 0 40 40"><path d="M20 34S5 24 5 15a7.4 7.4 0 0 1 15-4 7.4 7.4 0 0 1 15 4c0 9-15 19-15 19z" fill="var(--art-1)" opacity=".8"/></svg>',
    spark: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 21S3 15.4 3 9.8A4.6 4.6 0 0 1 12 7a4.6 4.6 0 0 1 9 2.8C21 15.4 12 21 12 21z"/></svg>',
    acc: '<g class="acc"><path d="M44 172s-14-9-14-17a6.9 6.9 0 0 1 14-3.6 6.9 6.9 0 0 1 14 3.6c0 8-14 17-14 17z" fill="var(--art-1)"/><path d="M142 50s-9-6-9-11a4.4 4.4 0 0 1 9-2.4 4.4 4.4 0 0 1 9 2.4c0 5-9 11-9 11z" fill="var(--art-3)" opacity=".92"/><path d="M84 82q10-8 18-2" stroke="var(--art-1)" stroke-width="3.2" fill="none" stroke-linecap="round" opacity=".8"/></g>',
  },
};

/* fixed scatter — deterministic, so nothing jumps between paints */
const SPOTS = [
  [6, 12, 1.0, 0], [22, 68, .7, 1.4], [38, 26, 1.2, 3.1], [54, 80, .8, .6],
  [70, 18, 1.1, 2.3], [86, 58, .9, 4.2], [14, 44, .6, 5.1], [46, 6, .75, 1.9],
  [62, 46, 1.05, 3.7], [92, 30, .65, .9], [30, 92, .95, 2.7], [78, 86, .7, 4.8],
  [10, 74, .85, 3.3], [50, 34, .6, 5.6],
];

function motifLayer(theme, k) {
  const box = document.getElementById('motif');
  if (!box || box.dataset.on === theme) return;
  box.dataset.on = theme;
  box.innerHTML = SPOTS.slice(0, k.count || 10).map(([x, y, s, d], i) =>
    `<i style="left:${x}%;top:${y}%;--s:${s};--d:${d}s;--n:${i}">${k.motif}</i>`).join('');
}

function accessory(theme, k) {
  const build = document.querySelector('.printer__art svg .build');
  if (!build) return;
  if (build.dataset.acc === theme) return;
  build.dataset.acc = theme;
  build.querySelector('.acc')?.remove();
  if (!k.acc) return;
  build.insertAdjacentHTML('beforeend', k.acc);
}

/* the accent icon, for whoever asks before a paint has happened */
const spark = theme => (K[theme] || K.clay).spark;

/* the few lines of copy that change with the look. Everything that
   states a fact about the business — prices, shipping, timings —
   stays exactly as the owner wrote it. */
function word(key, fallback) {
  const t = document.documentElement.dataset.theme;
  const w = (K[t] || K.clay).words || {};
  return w[key] || fallback;
}

function apply(theme) {
  const k = K[theme] || K.clay;
  motifLayer(theme, k);
  accessory(theme, k);
  document.querySelectorAll('[data-spark]').forEach(e => { e.innerHTML = k.spark; });
  document.querySelectorAll('[data-themenote]').forEach(e => { e.textContent = k.note; });
  document.querySelectorAll('[data-hud]').forEach(e => { e.textContent = k.hud; });
}

return { apply, spark, word, themes: K };
})();
