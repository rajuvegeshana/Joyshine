# Joyshine — the whole picture

Everything you need to pick this up cold and keep going. Read `CLAUDE.md`
first for the rules; this is the map.

Last written: 13 October 2026.

---

## 1. What Joyshine is

A 3D-printing business in Bangalore, run by one person. It prints and sells
small things — puja pieces, lamps, keychains, desk objects, kids' toys,
personalised gifts — and also takes custom work: send a photo, an STL, a
MakerWorld link or just an idea, and get a quote.

The site is a shop with **two ways to buy**: Razorpay for card/UPI, or a form
that opens WhatsApp with the whole order typed out. WhatsApp is how most of the
business actually happens.

Tone throughout: *"Small things. Big joy."* Warm, plain, never shouty. British
spelling. No exclamation marks in the interface.

---

## 2. Shape of the thing

```
index.html          the shop — one page, hash routing, everything rendered by JS
admin.html          the control panel — same origin, no server, no password
404.html            GitHub Pages serves this for real paths; hands back to the app
CNAME               joyshine.in — deleting this detaches the domain
bump.sh             stamps ?v=<timestamp> on local asset URLs; run before every commit

assets/css/         base · components · shop · rig · character · themes · admin
assets/js/          see the table below
assets/data/        site.json — the file fallback if Supabase is unreachable
supabase/           twelve SQL files, and functions/pay, the one piece of server code
```

**~17,400 lines** across 62 tracked files, no dependencies, no build.

### The JavaScript, in load order

| File | Lines | What it owns |
|---|---|---|
| `config.js` | 245 | Every business setting. The thing the panel edits. |
| `occasions.js` | 337 | 45 Indian occasions + the resolver that picks today's |
| `products.js` | 777 | The seed catalogue, variant options, ~29 drawn SVGs |
| `cloud.js` | 272 | Supabase REST client — auth, settings, tables, uploads |
| `settings.js` | 111 | Merges Supabase → site.json → defaults, in that order |
| `account.js` | 138 | Customers signing in with an emailed code or Google, and reading their own orders |
| `catalogue.js` | 153 | Loads products/reviews/sales; customer file upload; line-up |
| `marked.js` | — | Generated list of older uploads that have a watermarked copy in `assets/img/marked` |
| `stamp.js` | — | Panel only: puts the watermark on product photos as they are uploaded |
| `customise.js` | 251 | Per-product custom fields (text, dropdown, colour, upload) |
| `promo.js` | 167 | Ribbon, welcome popup, discount codes, visit counting |
| `analytics.js` | 98 | GA4 behind a consent notice — nothing loads until agreed |
| `legal.js` | 183 | Policy pages, hidden until the owner fills in three facts |
| `store.js` | 329 | Cart, wishlist, recents, money, search, totals, `normaliseProduct`, `variantImages` |
| `icons.js` | 27 | The icon set, shared by shop and panel |
| `skin.js` | 330 | Uploaded art, icon overrides, per-theme type, cursors, logo |
| `kit.js` | 260 | Per-theme character: motif, accessory, accent icon, wording |
| `views.js` | 889 | Every screen, rendered as a string |
| `fly.js` | 190 | The add-to-basket arc (ported from a Motion component) |
| `app.js` | 1193 | Router, all interaction, Razorpay, WhatsApp, orders, GA, PDP gallery swipe |
| `review.js` | 121 | The confirm-before-publishing bar |
| `rig.js` | 226 | The printer chrome: ruler, filament rail, print bed |
| `admin.js` | 1218 | Panel shell, settings buffer, undo/redo, publish flow |
| `admin-catalogue.js` | 1930 | Products (variants, colour, dimensions, live preview), orders, requests, reviews, offers, xlsx, line-up |
| `admin-content.js` | 486 | Content & art: hero, icons, type, brand, cursors, errors |
| `admin-shop.js` | 735 | The Workshop: filament, billing, money out, dashboard |
| `admin-notify.js` | 214 | Notifications: worked out from `orders.history` and `orders.journey`, plus requests and unpublished reviews. No table of its own; read marks stay on the device |

---

## 3. How the data flows

```
config.js defaults
      ↓ overridden by
assets/data/site.json          (only if Supabase is unreachable)
      ↓ overridden by
Supabase `settings` table      (what Publish writes)
      ↓ overridden by
localStorage preview           (only in the owner's own browser)
```

The catalogue works the same way: `products.js` is the seed and the safety net;
if the `products` table has rows, they win. **Any rows at all override the
whole seed** — which is why the shop currently shows one product.

---

## 4. Supabase

Project `fofjkevcrzxlaqbetqhq`. Sign-in is **`jaoyshine.3d@gmail.com`** — note
the extra *a*; it is not the shop's address.

### Tables

| Table | Who can read | Who can write |
|---|---|---|
| `settings` | anyone | signed in |
| `products`, `categories` | anyone | signed in |
| `orders` | **signed in only** | anyone may insert; signed in may change or delete |
| `requests` | **signed in only** | anyone may insert; signed in may change or delete |
| `reviews` | published ones, or signed in | anyone may insert **unpublished**; signed in may publish or pin |
| `posts` | published ones | signed in |
| `offers` | anyone | signed in |
| `visits` | signed in | anyone may insert |
| `filaments`, `bills`, `expenses` | **signed in only** | **signed in only** |
| `product_sales` (view) | anyone — id and count only | — |
| `filament_left` (view) | signed in only | — |

After `schema-10-accounts.sql`, read "signed in" above as "the owner": its
restrictive policies sit on top of the older ones and check `is_owner()`. A
customer may read their own orders and nothing else. `checkouts` (opened but
unpaid Razorpay orders) and `owners` cannot be read from a browser at all.

The asymmetry on `orders` is the important one: a customer must be able to
place an order without an account, and nobody must be able to read anyone's
address. Same for `requests` and for unpublished `reviews`.

### Storage

| Bucket | Public | Who may add |
|---|---|---|
| `product-images` | yes | signed in — also holds uploaded logos, fonts, animations |
| `customer-uploads` | readable by link | **anyone** — this is how a customer attaches an STL |
| `receipts` | no | signed in only — a receipt shows your supplier and prices |

`customer-uploads` being open to anonymous writes is deliberate and is the only
such door in the project. It is fenced by Supabase's own limits: 25 MB, and a
fixed list of types. Worth watching if it is ever abused.

### The SQL files — each says below if it has not been run

1. `schema.sql` — settings
2. `schema-2-catalogue.sql` — products, categories, orders, requests, reviews, posts
3. `schema-3-media-reviews.sql` — product images bucket, customer reviews, offers, visits
4. `schema-4-uploads.sql` — the customer upload bucket **and the list of file types it takes**
5. `schema-5-reviews-sales.sql` — `reviews.pinned`, and the `product_sales` view
6. `schema-6-site-assets.sql` — widened `product-images` to take GIFs, fonts, Lottie JSON
7. `schema-7-workshop.sql` — filaments, bills, expenses, `filament_left`, receipts bucket
8. `schema-8-tidy.sql` — lets the owner delete an order or a request
9. `schema-9-offers.sql` — discount codes, and `claim_offer`, which counts each use.
   **Not yet run.** Codes work without it, but uses are not counted, so a maximum has no effect

10. `schema-10-accounts.sql` — the owner list, customer accounts, tracking, and safe payments.
   Run on 28 December 2026, with joyshine.3d@gmail.com as the only owner

11. `schema-11-website-orders.sql` — lets a browser record an order placed on the website.
   Run on 28 December 2026

12. `schema-12-order-alerts.sql` — emails joyshine.3d@gmail.com for every new order, through
   Resend. Run on 28 December 2026. It needs a sending-only Resend key in Supabase's Vault
   named `resend_orders`; without it orders are saved and nothing is sent. It stops at 15
   orders an hour or 50 a day, so a flood cannot use up the sign-in codes' allowance

13. `schema-13-customers.sql` — a signed-in customer's name and up to two saved addresses.
   **Run on 29 December 2026.** Without it, the profile page shows orders only. Nobody but the customer
   can read a row, the owner's sign-in included

14. `schema-14-courier.sql` — parcels, the courier's updates, tracking without an
    account, and WhatsApp sign-in. **Run on 30 December 2026**, and `pay` was
    deployed again the same day with Verify JWT off. `ship` and `wa` are written
    but **not deployed**. The shipping sum lives in both `store.js` and `pay`, and
    they must agree to the rupee: change one, change and deploy the other.

**The courier is Shadowfax 360** (the owner's choice, 30 December 2026). Since that
day `tracking.courier` is `'shadowfax'` and `SFX_LIVE` is `yes`, so **the panel's
Book button orders a real rider and spends the owner's wallet: never press it to
test**. To practise, the owner removes `SFX_LIVE` and puts the testing token
back. With `tracking.courier` false the panel goes back to booking by hand on
their site. Their webhook
(FWD Marketplace) has pointed at the function since the same day; the word it
sends must equal `SFX_HOOK_TOKEN`. No genuine update had arrived when this was
written: at the first parcel, a 401 in the function's logs means the words differ. Shadowfax forgets an order number after five minutes
and would make a second parcel. So a lost answer is asked for again at once, the
time of an unanswered booking is kept in `shipments.box.asked`, and after four
minutes the panel makes the owner look in Shadowfax first. (Reserving a tracking
number beforehand, as their guide suggests, returns an empty list for this
account.) The pickup address is
the owner's home: it lives in the secrets, never in a file or the settings row.

**What runs by itself** (`schema-18-courier-autopilot.sql`). `pg_cron` calls the
function's `sweep` at seven minutes past each hour. `sweep` needs no password:
`due_parcels` hands out each parcel at most once in 50 minutes, 20 at a time,
whoever asks. Triggers on `orders` and `shipments` send the emails through
`mail_once`, which keeps a key per piece of news in `mail_log`, so the same
update arriving twice is one email. A failed send is not retried. The panel's
one press compares Shadowfax's price with the shop's own PIN code table and stops if
it is higher, so changing the shipping prices also moves that limit.

**The books and the backup** (`schema-19-books-and-backup.sql`). A trigger on
`orders` writes one bill at the moment `paid_at` is set, and one on `shipments`
writes the courier's charge to `expenses`. Both carry `order_id`, which is unique,
and both swallow their own errors: a payment must never fail because of a bill.
They act only on the change itself, so a row the owner deletes stays deleted.
`still_waiting` runs at 37 minutes past each hour, in the daytime in India.
`make_backup` runs on Sundays and keeps eight copies in `backups`.

To put something back, in the SQL editor: `select id, made_at, counts from
public.backups order by made_at desc;` then `select public.put_back(12, 'products');`.
It adds rows that are missing and never overwrites one that exists. Put `orders`
back before `shipments`. A downloaded file has the same shape under `data`; insert
it as a new row in `backups` first.

Why booking is a button and not automatic: creating an order in Shiprocket can
also book a courier and take money, and the box cannot be changed reliably
afterwards. So nothing goes there until the packed parcel has been weighed.
`claim_shipment` lets only one press through, and a booking whose answer was
lost is looked up before anything is paid again.

Why WhatsApp sign-in sends a code back: see the top of `functions/wa/index.ts`.
A WhatsApp account and an email account are separate, even for one person.

15. `schema-15-customer-phone.sql` — an optional mobile number on a customer's
    profile. It is never checked by a code, so it proves nothing about who they
    are. **Run it before publishing pages that ask for it.** Email is the only
    sign-in (the owner's choice, 30 December 2026); WhatsApp and Google stay off.

They are all safe to re-run. The panel checks which are in place: **Publish →
Database setup → Check which are in place.**

---

## 5. What the shop does

**Buying** — Razorpay ("Buy now") or WhatsApp with the order pre-written. Cart,
wishlist, recently viewed, search with suggestions, bulk-price tiers, discount
codes with expiry and usage limits.

**Delivery address** — the PIN code is checked against India Post's own
directory: one it does not know cannot be used, one it does fills in district
and state and offers that PIN's localities. "Locate me" reverse-geocodes with
OpenStreetMap. Flat, building and floor are separate fields.

**Custom print** — four ways in (photo, 3D file, MakerWorld link, an idea). The
file uploads on send and WhatsApp gets the link; there is also a "paste a link"
field for anything already on a drive.

**Per-product customisation** — the owner defines fields per product (short
text, long text, dropdown, colour, file upload), and the customer fills them in
before adding to the cart.

**Watermark** — every product photo carries the unicorn mark. New uploads are
stamped in the browser (`stamp.js`); the 87 older ones are swapped for stamped
copies in `store.js` `variantImages`, so their Supabase files stay clean. The
clean originals and the script are in `Branding/`, beside this folder.

**Product photos** — the PDP gallery is multi-image with thumbnails, and
**swiping left or right on the main image advances through them** on touch.
Images come from the colour the customer picked where per-colour photos exist,
otherwise from the product's gallery.

**Reviews** — a customer can write one but cannot publish it; the database
refuses anything already marked published. The owner approves, and can pin one
to the homepage.

**"N people have bought this"** — read from a view over the real orders table,
which exposes a product id and a count and nothing else. Appears only once
something has genuinely sold.

**Twelve + eight themes** — clay, retro, futuristic, halloween, diwali, holi,
christmas, newyear, navratri, ganesh, krishna, tiranga, plus Valentine's week: rose,
propose, chocolate, teddy, promise, hug, kiss, valentine. Each brings its own
colours, typeface, motif drifting behind the page, accessory on the hero
unicorn, accent icon, wording and easing.

**The printer rig** — a ruler across the top that follows the pointer and the
scroll, a filament rail down the left that feeds as you read, and a print bed
along the bottom that fills as the page is consumed.

**Error pages** — a dead link, a product that has gone, a search that found
nothing, the database out of reach. Each offers the shop, the custom form, the
FAQ, every category and a pre-written WhatsApp message; each is editable.

---

## 6. What the panel does

**Dashboard** — is the shop answering and how fast, when it was last published,
what look it is wearing, takings and spending this month and all time, orders
waiting, filament nearly out, Razorpay key state, analytics state.

**Occasions** — 45 of them, each with a look, a banner, a featured tag and a
window. Fixed dates compute for ever. Lunar festivals stay off until the owner
sets the date — deliberately.

**Look** — the default theme, a pin that overrides everything, and whether the
engineering page keeps its own look.

**Content & art** — hero animation (four), hero artwork, twelve replaceable
icons with micro-interactions, per-theme typography with eight weights and
uploadable fonts, logo/favicon/share picture, the mouse pointer, error pages.

**Products** — full editor, split into the form on the left and a **live
preview** on the right that repaints as you type, so what the shop will show is
visible before anything is published. Variants, colours, dimensions,
customisation fields, photographs, spreadsheet import and export, and a
**line-up** that decides which products lead the shop and in what order, per
occasion or every day.

### The product editor, in detail

Rewritten 7–13 October. Worth knowing before you touch it.

**Layout.** `productForm()` returns `.ad-pe-split` — a `1fr 320px` grid, form
left, sticky preview right, collapsing to one column under 900px. Everything
that was three separate collapsible cards (options, variant matrix, details) is
now one **Variants & pricing** card: option rows, then preset buttons
(`+ Colour` / `+ Size` / `+ Material` / `+ Custom`), then the variant table,
then four `<details>` for Dimensions, Purchase options, What the customer
fills in, and Product details. Dimensions sits **above** Purchase options
because it was being missed at the bottom.

**Options.** Typed. `colour` options render one row per value with a
`<input type="color">` picker, a hex text box, a name field and a per-colour
photo button; the picker and the hex box stay in sync both ways. Every other
type renders removable chips plus a type-and-Enter box. The **Refresh
variants** button is gone — `rebuildMatrixFromOptions()` runs on every change.

**The variant table** is a plain table of every cartesian combination of the
option values, priced independently: Variant / Price / Was / Stock / Status.
Renaming an option value updates the row label in place.

**Per-colour photographs.** The 📷 button on a colour row uploads through
`CLOUD.uploadImage` into the `product-images` bucket and stores the URLs in
`val.images`. The PDP prefers these over the product's shared gallery when the
customer picks that colour (`variantImages` in `store.js`), so each colour can
have its own pictures. The count on the button reflects what is already there.

**Dimensions** moved from three scalars to an array, `details.dims` —
`[{ label, L, B, H }]`, any number of rows. Old products carrying
`dimL/dimB/dimH/sizePreset` are migrated once in `loadVariantDrafts()`, and both
`views.js` and `paintPreview()` fall back to the scalars when `dims` is absent.
No migration script needed; nothing to run in Supabase.

**The preview** is fed by `readForm(r)` — the same function that builds the save
payload — so it cannot drift from what gets published. It shows the art, name,
category, blurb, price (switching to "From ₹…" when variants disagree),
colour swatches from the option hex values, the dimensions line, and the
details accordion.

**Orders, Requests, Reviews, Marketing, Traffic & SEO, Policies.**

**Workshop (private)** — Filament (spools with purchase date, price, weight;
what is left counted from bills), Billing (write up any sale, record grams and
which spool, see what the filament cost as a share of the price, print it), and
Money out (eleven categories, photographed receipts, a chart of the year).

**Publishing** — three buttons. *Cancel changes* lists what it will throw away.
*Save and preview* opens the shop wearing the changes. *Publish* stays closed
until you have previewed, then walks five steps on screen and, if one fails,
says which and offers the same settings as a file plus a link to commit them
through GitHub instead. Undo and redo, with Ctrl+Z.

---

## 7. Waiting on the owner

Nothing here can be invented. Each one blocks something real.

1. **The real catalogue.** One product exists. Everything else on the shop is
   placeholder art with invented prices. Fastest route: Publish → Download
   products.xlsx → fill it in → upload it back.
2. **Google sign-in set-up.** The code is finished and switched off. The steps
   are in `README.md` §4b. Razorpay runs on live keys (§4). Emailed codes are on: they go
   out through Resend (100 a day on the free plan), and Supabase stops at 30 an
   hour unless its rate limit is raised. The Resend key lives only in Supabase.
3. **Nine lunar festival dates** — Holi, Ugadi, Eid, Raksha Bandhan, Ganesh
   Chaturthi, Navratri, Dussehra, Dhanteras, Diwali. All switched on, all
   dateless, all therefore dormant.
4. **Real shipping, returns and bulk numbers** for the policy pages.
5. **GST status** — whether prices include it, and the number if registered.
6. **`www` CNAME at Hostinger** — `www.joyshine.in` still does not resolve.

---

## 8. Known and deliberate

- **Prices are worked out twice**, in `store.js` for the page and in
  `functions/pay` for the charge. Change one and change the other. If they
  differ the checkout refuses, so a slip costs a sale, never an overcharge.
- **An order belongs to an account only if the customer was signed in** when
  placing it. Earlier orders are not matched by email or phone on purpose:
  that would show an address to whoever typed the right number.
- **The panel's work lives in one browser.** `localStorage` holds the draft, so
  publish from the machine you edited on. Opening the panel elsewhere starts
  from what is published.
- **Pop-ups.** Save and preview opens a tab; if the browser blocks it the same
  confirmation appears in the panel instead.
- **The `products` table overrides the seed entirely** — one row hides thirty.

---

## 9. Not built

Blog posts (the table exists), section-by-section image and copy editing, a
design-system editor, uploading a whole theme as a file (rejected on purpose —
CSS tokens only, never someone else's JavaScript), policy pages published (needs §7.4 and §7.5).

---

## 10. Things that have already gone wrong

Kept because they will otherwise happen again.

- A blanket `position: relative` rule to lift content above a background layer
  knocked the printer rig, the tab bar, the panels and the toasts out of fixed
  positioning. The filament rail vanished and the page grew 2,000px of nothing.
- `bump.sh` was once written with a regex that dropped the closing quote on
  every asset URL. Zero modules loaded. It is Python now, and it asserts.
- A patch script whose anchor no longer existed wrote the file back unchanged,
  leaving every button in the panel silently dead. **Assert before you write.**
- The clipboard was hijacked twice by the owner copying a password while a
  paste was pending, putting the password into the Supabase SQL editor. Use
  `monaco.editor.getModels()[0].setValue()` instead.
- The panel compared settings with `JSON.stringify`, but Postgres returns
  `jsonb` with its own key order, so it always believed there were unsaved
  changes. Sort keys before comparing.
- GitHub's `gh auth token` returns the wrong account's token on this machine.
  Always `-u rajuvegeshana`.

---

## 11. Invariants in the variants code

These are the rules that keep the variant editor from eating its own data.
All four have already cost time once.

- **Never regenerate `val.k` when a label changes.** `vkey(label, i)` derives a
  value's identity from its label, but `k` is assigned **once, at creation**,
  and is then a stable identifier. `rebuildMatrixFromOptions()` finds an
  existing row by `JSON.stringify(combo)`; if the label edit re-keys the value,
  the lookup misses, `old` falls back to `{}`, and every price, stock and SKU
  in that row is blanked. The customer sees their prices vanish on a rename.
  This is exactly what happened, and the line is commented in `wireChange`.
- **Shipping follows the PIN code**, in Shadowfax's own zones. They were read
  from the rate calculator in its dashboard on 30 December 2026: 697 real PINs,
  of which our short list of starts puts 669 in the same zone. The same table
  sits in `config.js` and in `pay`, so a change to one means changing the other
  and deploying `pay` again. The price above 2 kg uses its usual rate, because
  the lower one it showed was an introductory offer.
- **Dropdowns are themed in `assets/css/select.css`**, for the shop and the
  panel together. They are still real `<select>` boxes (`appearance:
  base-select`), so nothing else had to change. A browser too old for it shows
  its own list. While a list is open, key presses come from the `<option>`, so
  anything that closes on Escape has to ignore those.
- **`--c-primary-pale` is not a token.** It appears nowhere in `themes.css`, so
  `var(--c-primary-pale, #f0f0ff)` silently applies the pale fallback in every
  theme, including dark — white chip text on a pale chip, i.e. invisible. The
  theme-aware pair is `--c-primary-soft` (background) and `--c-primary-text`
  (foreground). Never give a custom property a fallback and assume the token
  exists; check `themes.css` first.
- **`CLOUD.uploadImage(file)`, not `CATALOGUE.uploadFile`.** The latter does
  not exist anywhere. It was written once by pattern-matching, and because the
  upload is `.catch(() => null)`-wrapped, every file would have failed
  *silently* — the button would simply never attach anything.
- **A variant's price is not its option value's property.** They are separate
  drafts (`matrixDraft` vs `optionsDraft`). Editing options only reshapes the
  table and carries prices across by combo key; it never sets a price.

---

## 12. Uncommitted in the working tree

As of 13 October, present but not committed. Confirm before removing any of it
— some is the owner's material.

- `product-photos/gopuram-*.jpg` deleted; `product-photos/gopuram-temple-box/`
  added — a replacement photo set, staged neither way.
- `.archify/` — untracked, unrelated tooling output.
- `assets/img/` — untracked; not yet committed, not yet referenced.
- `joyshine-logo-exploration.html`, `joyshine-reel-brief.html`,
  `joyshine-reel-motion.html` — design exploration files at the repo root,
  not part of the site.
- `joyshine-products.xlsx` — a local spreadsheet; the panel's own export lives
  in `assets/`.
