# Stella POS: UI rebuild design

Date: 2026-12-01
Mockup: [2026-12-01-ui-rebuild-sell-mockup.html](2026-12-01-ui-rebuild-sell-mockup.html). Open it in a browser. It is the approved reference for the look.

## Why

The app works, but the owner wants it better. Mama Stella runs the counter at a spare-parts shop at Tema Station, selling to Sprinter, HiAce, Grace and Urvan van drivers. She isn't comfortable with technology. The current UI has eight tabs, a dashboard, all-caps buttons, and a multi-step checkout. The goal is a minimal design she can understand and use without help, on whatever device is at hand: iPad, Android tablet, phone or PC.

## Goals

- Stella can sell, check stock and record credit without being shown how.
- One consistent look on every device and screen width, from 360px phones to desktop.
- Soft blue as the brand colour. Stella likes soft blue.
- The look matches the approved Sell mockup.

## Non-goals

- No changes to data, Supabase, services, RPCs, auth or security. `src/services/*`, `src/types`, `src/utils` and `supabase/` keep their behaviour. A UI-only helper may be added, but service signatures don't change. One exception: a new read-only method for the Today screen's debt payments (see Today).
- No new features beyond what the app does today, except where this doc moves or merges something.
- No UI component library (shadcn, MUI or similar). It's too much for a two-user shop app.

## Anti-goals (would count as failure even if it works)

- Stella gets lost, or can't find something that used to exist.
- Any existing capability silently disappears (see the inventory below).
- A sale or credit entry can be recorded with the wrong amount because a confirmation step was removed.
- It looks like a generic admin template.
- Text too small to read, or tap targets too small on a counter tablet.

## Approaches considered

1. **Restyle each screen in place.** Fastest to first results, but the 600-line screens keep their structure and the look drifts between screens.
2. **Shared components first, then rebuild each screen on them.** Chosen by the owner. A bit more up-front work, but consistent everywhere, and later style changes happen in one place. The data layer is untouched.
3. **Add a UI kit.** Rejected: lots of extra code for a small app.

## Visual system (from the approved mockup)

| Token | Value | Use |
|---|---|---|
| bg | `#F7FAFD` | App background |
| surface | `#FFFFFF` | Cards, bars, fields |
| sky | `#DCEAF8` | Stella's soft blue: the sale slip, the selected tab, quiet highlights |
| sky-deep | `#B9D4F0` | Borders and dividers on sky, the "in this sale" border |
| ink | `#15263C` | Main text (deep navy instead of black) |
| ink-soft | `#5A6B80` | Secondary text |
| line | `#E1E8F0` | Borders |
| action | `#2B67AE` | Primary buttons, counts, links |
| low | `#B4561F` | Low-stock warnings |

- **Type:** Atkinson Hyperlegible Next, one family, with tabular numbers for money. It replaces Plus Jakarta Sans and JetBrains Mono in `index.html`. Body text is at least 15px; buttons and part names 16–17px; the sale total 32px, extra bold. No all-caps labels anywhere.
- **Shape:** fields and buttons 14px radius, tiles 16px, the sale slip 22px. Hierarchy comes from borders and the soft blue fill, not drop shadows.
- **The one memorable element:** the soft blue sale slip, like a receipt on the counter. Everything else stays white and quiet.
- **Tap targets:** at least 44×44px. Primary buttons are full-width on phones.
- **Copy:** plain words, sentence case, buttons say what happens ("Paid cash", "On credit", "Add part", "Save changes"), and the same word is used through a whole flow.
- **Dark mode:** kept, since Settings offers it today. Use a navy palette derived from the same tokens. *(My call.)*
- **Accessibility:** WCAG AA contrast, visible keyboard focus, and respect for reduced-motion settings.

## Navigation: four sections

| Section | Contains | Replaces |
|---|---|---|
| **Sell** (home, opens first) | Part search, van filter, part tiles, sale slip, payment | POS, Dashboard |
| **Stock** | Parts list, add/edit/delete part, quick ±1 stock, edit price, low-stock list | Products, dashboard low-stock alert |
| **Customers** | Customers and their credit balances, customer detail (credit entries, payments, history, void) | Customers, Credit |
| **Today** | Today's money (cash, credit given, payments), past sales with reprint, reports (top items, period totals) | Sales History, Reports, dashboard summaries |

- **Settings and Log out** sit under the shop name in the top bar on tablet and PC, and on the phone under a profile button in the Sell header. *(My call on the exact phone placement.)*
- **Tablet and PC (≥768px):** top bar with the shop name and user on the left, the four tabs as text pills on the right, and the selected tab filled with sky.
- **Phone (<768px):** bottom bar with four icon-and-label tabs.

## Screens

### Sell
- **Tablet and PC:** a two-column grid. Parts on the left, the sale slip (300–340px) on the right. Part tiles show the name, the van, the price and how many are left (orange when low). Tapping a tile adds one. Tiles already in the sale get a sky border and a count badge. PC shows more tiles per row.
- **Phone:** the parts list has rows with a **+** button, which shows the quantity once a part is in the sale. A fixed bar above the nav shows "N parts in this sale · GH₵ total · Take payment", and tapping it opens the sale slip as a bottom sheet.
- **Filters:** van filter chips (All vans, Sprinter, HiAce, Grace, Urvan). `compatible_vehicles` is free text today (for example `["Mercedes-Benz Sprinter / Toyota HiAce"]`), so chips match by keyword, case-insensitive: Sprinter; HiAce; Grace or H100; Urvan. Parts that are empty or "General / Universal" show under every van. The Add/Edit part form and the stored data don't change. A tile shows the stored vehicle text, shortened to van names. Category filtering stays available but less prominent. *(My calls: keyword matching, universal parts under every van; secondary row or dropdown for category.)*
- **Sale slip:** line items with −/+ quantity, the total, then **Paid cash** and **On credit** side by side. No discount field: today's checkout doesn't have one, so it would be a new money feature. *(My call.)*
- **Paid cash:** opens a small step with amount received (defaults to the exact total), the quick-amount buttons from today (Exact, and rounded up to the next 50 and 100), the change due, and **Save sale**. The existing "Is this amount correct?" confirmation is kept.
- **On credit:** opens customer search, with "add new customer" inline, plus "paid now" (default 0), the agreement note (as today, credit only), and the same confirmation as today.
- **After saving:** a success view with the amount and **Print receipt**, **New sale** and **View sale**, replacing `SaleSuccessModal`.

### Stock
List or grid of parts with search and the same filters. Each part shows quick −1/+1 stock and tap-to-edit price, plus edit and delete (with a "Remove part?" confirmation). **Add part** is the primary button. A "Low stock" view sits at the top when any part is low.

### Customers
A header line showing the total owed by all customers, then search, a list showing each customer's balance, and **New customer**. The customer detail screen covers balance, total credit and total paid, **Add credit entry**, **Record payment**, transaction history (filterable, read-only as today), and edit details. There's no void: the app doesn't have one today, and the database keeps credit history tamper-proof. *(My call.)* On phone it's a full-screen page; on tablet and PC a large panel or dialog.

### Today
Opens on **cash in the drawer** as the headline number: cash sales + money paid upfront on credit sales + debt payments received in the period. It's meant to match what Stella counts at closing (owner's decision). Underneath are its parts, plus credit given and recent sales. Debt payments need one new **read-only** service method listing payment transactions by date range from `credit_transactions`. It's additive only: no writes, no changes to existing methods, RPCs or security rules. A switch covers Today / This week / This month / All. Past sales are searchable (receipt number, customer, part) and filterable by cash or credit, with reprint. Reports show top items by units sold.

### Login
Two large account cards (Mama Stella, Administrator), then the password field and **Log in**, all in the new style. Auth logic is unchanged.

### Settings
Shop details for the receipt header, receipt paper size, light or dark theme, test print, data backup export, install the app (PWA), and log out.

### Always present
The offline indicator, and the thermal receipt print layout. The receipt is printed output, so its look stays as it is and is only checked for regressions.

## Capability inventory (must all survive)

Search parts · filter by category and vehicle · add to sale · change quantity · cash sale with amount received, quick-amount buttons and change · credit sale with an existing or new customer, partial payment and agreement note · amount confirmation · success screen and print · add/edit/delete part · quick stock ±1 · inline price edit · low-stock list · customer list and search · total owed by all customers · new and edit customer · credit entry · record payment · transaction history · sales history search and filter · reprint · reports (period totals, top items) · settings (shop info, paper size, theme, test print, backup export) · PWA install · offline indicator · login and logout · session restore.

## Build order

1. Tokens and font (`index.css`, `index.html`), plus shared components: Button, Field/Search, Chip, PartTile, SaleSlip, Sheet/Dialog, TopBar, BottomNav, EmptyState, MoneyText.
2. App shell and the new four-section navigation (`App.tsx`, `Header`, `BottomNav`).
3. Sell, including the checkout steps and the success view.
4. Stock.
5. Customers, including customer detail.
6. Today (sales history and reports).
7. Login and Settings.
8. Dark mode check, accessibility pass, and a check on phone, tablet and desktop widths.

Each step ships on its own and keeps the app working. Old screens are removed only once their replacement is live.

## Left to the builder

The file and folder structure for shared components, how state moves between Sell and its steps, the exact dark-mode values, the icon set (simple stroked SVGs like the mockup's; `lucide-react` is already installed and fine), and animation. Animation should be minimal and respond to actions only.
