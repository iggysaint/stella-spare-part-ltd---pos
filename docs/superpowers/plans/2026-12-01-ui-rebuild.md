# Stella POS UI Rebuild Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the POS app's UI with the approved soft-blue, four-section design (Sell, Stock, Customers, Today). It must work on phone, tablet and PC without losing any existing capability.

**Architecture:** Shared UI primitives live in `src/ui/`. Each section is a feature folder in `src/features/<section>/`, and its pure logic sits in small `.ts` files that are unit-tested. Screens call the existing `src/services/*` unchanged; the one addition is the read-only `paymentService.getPaymentsBetween`. Old screens are deleted only when their replacement is wired into `App.tsx`.

**Tech Stack:** React 19, TypeScript, Vite 8, Tailwind CSS v4 (`@theme` tokens in `src/index.css`), `lucide-react` icons, Supabase JS (via existing services). Tests use Vitest, React Testing Library and jsdom (added in Task 1).

**Spec:** `docs/superpowers/specs/2026-12-01-ui-rebuild-design.md` (visual reference: `docs/superpowers/specs/2026-12-01-ui-rebuild-sell-mockup.html`)

## Global Constraints

- **Tokens (exact):** bg `#F7FAFD`, surface `#FFFFFF`, sky `#DCEAF8`, sky-deep `#B9D4F0`, ink `#15263C`, ink-soft `#5A6B80`, line `#E1E8F0`, action `#2B67AE`, low `#B4561F`.
- **Font:** Atkinson Hyperlegible Next only (400/500/700/800), with `font-feature-settings: "tnum"` for money. Remove Plus Jakarta Sans and JetBrains Mono from `index.html`.
- **Sizes:** body ≥15px; buttons and part names 16–17px; sale total 32px weight 800; tap targets ≥44×44px.
- **Radius:** fields/buttons 14px, tiles 16px, sale slip 22px. Use no drop shadows for hierarchy.
- **Copy:** sentence case and no all-caps labels anywhere. Use these exact labels: tabs "Sell", "Stock", "Customers", "Today"; buttons "Paid cash", "On credit", "Take payment", "Save sale", "Print receipt", "New sale", "View sale", "Add part", "New customer", "Add credit entry", "Record payment", "Log in", "Log out". The search placeholder on Sell is "Find a part, e.g. brake pad".
- **Breakpoint:** tablet/PC layout at `md` (≥768px), phone layout below. It must not overflow horizontally at 360px.
- **No changes** to `src/services/*` (except adding `getPaymentsBetween` in Task 8), `src/types`, `src/utils`, `supabase/`, or auth/security. No discount UI, and no void for credit transactions.
- **New dependencies:** dev-only test tooling (Task 1). Add no UI kits.
- **Accessibility:** WCAG AA contrast in light and dark, visible `:focus-visible` ring, `prefers-reduced-motion` respected.
- **Commits:** plain messages with no AI attribution lines.
- **Done means:** `npm run lint`, `npx vitest run` and `npm run build` all pass at the end of every task.

## Review Focus

1. **Debt payments double-counted in "cash in the drawer":** if `create_sale` also logs a `PAYMENT` transaction for money paid upfront, counting both `amount_paid_now` and that transaction would inflate the number. Count only `PAYMENT` transactions whose `sale_id` is `null`. This is pinned in Task 8 by the test `ignores payments linked to a sale`, and Task 8 Step 6 checks it against real data.
2. **Adding more of a part than is in stock:** a tile with 0 left can't be added, and + stops at the stock level. Pinned in Task 3 (`caps quantity at stock`, `cannot add out-of-stock part`).
3. **Double-tapping "Save sale":** exactly one sale must be created. Pinned in Task 5 (`save button disables while saving`).
4. **Network failure while saving:** the cart is kept, a plain error is shown, and the button works again. Pinned in Task 5 (`keeps the sale and shows error when saving fails`).
5. **Long part names and large totals on a 360px phone** (e.g. "Shock absorber (rear, heavy duty)", GH₵ 12,345.00): text wraps and the total never overflows. Pinned in Task 4 Step 6 (a visual check at 360px).

---

### Task 1: Test tooling, design tokens, font, shared UI primitives

**Files:**
- Modify: `package.json` (devDeps `vitest`, `@testing-library/react`, `@testing-library/user-event`, `@testing-library/jest-dom`, `jsdom`; script `"test": "vitest run"`)
- Modify: `vite.config.ts` (add `test: { environment: 'jsdom', setupFiles: './src/test/setup.ts' }`, with `/// <reference types="vitest/config" />`)
- Create: `src/test/setup.ts` (imports `@testing-library/jest-dom/vitest`)
- Modify: `src/index.css` (replace light/dark tokens with the Global Constraints values; dark: bg `#0F1A2A`, surface `#16243A`, sky `#1F3A5C`, sky-deep `#2C4E78`, ink `#E8F0F8`, ink-soft `#A6B6C8`, line `#26384F`, action `#8DBBF0`, low `#F0A06A`; keep the `@custom-variant dark` and print styles)
- Modify: `index.html` (font link → Atkinson Hyperlegible Next)
- Create: `src/ui/Button.tsx`, `src/ui/SearchField.tsx`, `src/ui/Chip.tsx`, `src/ui/Sheet.tsx`, `src/ui/MoneyText.tsx`, `src/ui/EmptyState.tsx`, `src/ui/index.ts`
- Test: `src/ui/ui.test.tsx`

**Interfaces:**
- Produces:
  - `Button(props: { variant?: 'primary' | 'secondary' | 'quiet' | 'danger'; full?: boolean; busy?: boolean } & ButtonHTMLAttributes<HTMLButtonElement>)`; `busy` sets `disabled` and `aria-busy`.
  - `SearchField(props: { value: string; onChange(v: string): void; placeholder: string; autoFocus?: boolean })`.
  - `Chip(props: { selected: boolean; onClick(): void; children: ReactNode })`; renders `aria-pressed`.
  - `Sheet(props: { open: boolean; onClose(): void; title: string; children: ReactNode })`: a bottom sheet on phone and a centred dialog on md+, with `role="dialog"`, `aria-modal`, Escape and backdrop close, and focus moved inside on open.
  - `MoneyText(props: { amount: number; size?: 'sm' | 'md' | 'lg' | 'xl' })`: renders `formatCedi(amount)`, with `xl` = 32px/800.
  - `EmptyState(props: { title: string; action?: ReactNode })`.

- [ ] **Step 1:** Install the dev dependencies and add the vitest config and setup file. Run `npx vitest run` and expect "No test files found".
- [ ] **Step 2: Write the failing tests** in `src/ui/ui.test.tsx`:
  - `Button busy disables and sets aria-busy`
  - `Chip exposes aria-pressed`
  - `Sheet closes on Escape`: render it open, press Escape, expect `onClose` called once
  - `Sheet renders nothing when closed`
  - `MoneyText formats cedis`: amount `405` → text `GH₵405.00`
- [ ] **Step 3:** Run `npx vitest run src/ui`. Expected: FAIL (modules missing).
- [ ] **Step 4:** Implement the primitives, the tokens and the font swap.
- [ ] **Step 5:** Run `npx vitest run src/ui && npm run lint && npm run build`. Expected: all pass.
- [ ] **Step 6:** Commit with message `ui: add design tokens, font and shared primitives`.

### Task 2: App shell and four-section navigation

**Files:**
- Create: `src/ui/shell/sections.ts`, `src/ui/shell/TopBar.tsx`, `src/ui/shell/PhoneNav.tsx`, `src/ui/shell/AccountMenu.tsx`
- Modify: `src/App.tsx`
- Delete: `src/components/layout/Header.tsx`, `src/components/layout/BottomNav.tsx`
- Test: `src/ui/shell/shell.test.tsx`

**Interfaces:**
- Produces:
  - `type Section = 'sell' | 'stock' | 'customers' | 'today' | 'settings'`.
  - `NAV_SECTIONS: { id: Exclude<Section, 'settings'>; label: 'Sell' | 'Stock' | 'Customers' | 'Today' }[]`.
  - `TopBar(props: { section: Section; onNavigate(s: Section): void; userName: string; onLogout(): void })`: hidden below md. The shop name and user name open `AccountMenu` (items "Settings", "Log out").
  - `PhoneNav(props: { section: Section; onNavigate(s: Section): void })`: shown below md only, with 4 icon + label tabs and `aria-current="page"` on the active one.
  - In `App.tsx`, `section` state defaults to `'sell'`. Until Tasks 4–9 replace them, map: sell→`PosScreen`, stock→`ProductsScreen`, customers→`CustomersScreen`, today→`SalesHistoryScreen` with `ReportsScreen` below, settings→`SettingsScreen`. `DashboardScreen` is no longer rendered.

- [ ] **Step 1: Write the failing tests:**
  - `opens on Sell`
  - `nav shows exactly Sell, Stock, Customers, Today`
  - `clicking Stock calls onNavigate('stock')`
  - `active tab has aria-current=page`
  - `account menu offers Settings and Log out`
- [ ] **Step 2:** Run `npx vitest run src/ui/shell`. Expected: FAIL.
- [ ] **Step 3:** Implement the shell. The phone Sell header gets a profile button that opens `AccountMenu`.
- [ ] **Step 4:** Run the tests, lint and build. Expected: PASS. Then run `npm run dev` and check at 360px, 820px and 1280px: the nav switches between the bottom bar and the top bar, and every section opens.
- [ ] **Step 5:** Commit with message `ui: four-section app shell`.

### Task 3: Sell logic (van matching, quick cash, sale state)

**Files:**
- Create: `src/features/sell/vehicles.ts`, `src/features/sell/quickCash.ts`, `src/features/sell/saleState.ts`
- Test: `src/features/sell/logic.test.ts`

**Interfaces:**
- Produces:
  - `type VanFilter = 'all' | 'sprinter' | 'hiace' | 'grace' | 'urvan'`; `VAN_FILTERS: { id: VanFilter; label: string }[]` with labels "All vans", "Sprinter", "HiAce", "Grace", "Urvan".
  - `matchesVan(vehicles: string[] | undefined, filter: VanFilter): boolean`: case-insensitive keywords (sprinter→`sprinter`; hiace→`hiace`; grace→`grace` or `h100`; urvan→`urvan`). Empty, undefined, or any entry containing `universal` or `general` matches every filter.
  - `vanLabel(vehicles: string[] | undefined): string`: the short names joined with " / " (e.g. `["Mercedes-Benz Sprinter / Toyota HiAce"]` → `"Sprinter / HiAce"`), and `"All vans"` for universal or empty.
  - `quickCashAmounts(total: number): number[]`: `[total, ceil50, ceil100, ceil((total+50)/100)*100]`, rounded with `roundMoney`, de-duplicated, ascending, keeping only values ≥ total.
  - `SaleLine = { product: Product; quantity: number }`; `saleReducer(state: SaleLine[], action: { type: 'add'; product: Product } | { type: 'set'; productId: string; quantity: number } | { type: 'clear' }): SaleLine[]`. Add increments, capped at `product.stock_quantity`, and is ignored when stock ≤ 0. Set clamps to [0, stock], and 0 removes the line.
  - `saleTotal(lines: SaleLine[]): number` (sum of `selling_price × quantity`, via `roundMoney`); `toCartItems(lines: SaleLine[]): CartItem[]`.

- [ ] **Step 1: Write the failing tests:**
  - `sprinter chip matches "Mercedes-Benz Sprinter / Toyota HiAce"` → true
  - `grace chip matches "Hyundai Grace/H100"` → true
  - `universal part matches every van`: `['General / Universal']` with each filter → true
  - `hiace chip does not match a Sprinter-only part` → false
  - `vanLabel shortens names` → `"Sprinter / HiAce"`
  - `quickCashAmounts(405)` → `[405, 450, 500]`
  - `quickCashAmounts(400)` → `[400, 450, 500]`
  - `caps quantity at stock`: stock 2, add three times → quantity 2
  - `cannot add out-of-stock part`: stock 0 → state unchanged
  - `set 0 removes line`
  - `saleTotal` for 2×180 + 1×45 → `405`
- [ ] **Step 2:** Run `npx vitest run src/features/sell/logic.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement the three modules.
- [ ] **Step 4:** Run it again. Expected: PASS.
- [ ] **Step 5:** Commit with message `sell: van matching, quick cash and sale state`.

### Task 4: Sell screen (parts, sale slip, phone sale bar)

**Files:**
- Create: `src/features/sell/SellScreen.tsx`, `src/features/sell/PartTile.tsx`, `src/features/sell/PartRow.tsx`, `src/features/sell/SaleSlip.tsx`
- Modify: `src/App.tsx` (sell → `SellScreen`)
- Test: `src/features/sell/SaleSlip.test.tsx`, `src/features/sell/SellScreen.test.tsx`

**Interfaces:**
- Consumes: Task 1 primitives, and Task 3 `saleReducer`, `matchesVan`, `vanLabel`, `VAN_FILTERS`, `saleTotal`. Loads parts with `productService.getProducts({ searchQuery, category })` (existing).
- Produces:
  - `SaleSlip(props: { lines: SaleLine[]; onSetQuantity(id: string, q: number): void; onPayCash(): void; onPayCredit(): void })`: heading "This sale", −/+ per line, the total in `MoneyText size="xl"`, then "Paid cash" (primary) and "On credit" (secondary). With no lines, it shows "Tap a part to add it" and both buttons are disabled.
  - `SellScreen(props: { onViewSale(saleId: string): void })`.
  - Layout: md+ is a grid of `1fr 320px` with tiles in 3 columns (4 columns at ≥1200px). Below md, `PartRow` list and a fixed bar above `PhoneNav`: "{n} parts in this sale", the total, and "Take payment", which opens `SaleSlip` inside a `Sheet`. Category is a `<select>` next to the van chips.

- [ ] **Step 1: Write the failing tests:**
  - `SaleSlip shows total 405 for 2×180 + 1×45`
  - `SaleSlip disables pay buttons when empty`
  - `SaleSlip plus calls onSetQuantity with quantity+1`
  - `SellScreen tapping a tile adds it to the slip` (mock `productService.getProducts`)
  - `SellScreen Sprinter chip hides HiAce-only parts`
- [ ] **Step 2:** Run `npx vitest run src/features/sell`. Expected: FAIL.
- [ ] **Step 3:** Implement the components to match the mockup (tile: name, van label, price, "N left" in `low` colour when `stock_quantity <= low_stock_threshold`, count badge when in the sale, out-of-stock tiles dimmed with "Out of stock"). Wire them into `App.tsx`. For now the pay buttons call stubs that Task 5 replaces.
- [ ] **Step 4:** Run the tests, lint and build. Expected: PASS.
- [ ] **Step 5:** Visually compare it against the mockup in `npm run dev` at 1024px.
- [ ] **Step 6 (Review Focus 5):** At 360px wide, add a part named "Shock absorber (rear, heavy duty)" priced 12,345. Expected: the name wraps, the phone sale bar shows GH₵12,345.00 on one line, and there's no horizontal scroll.
- [ ] **Step 7:** Commit with message `sell: new sell screen and sale slip`.

### Task 5: Taking payment (cash step, credit step, done view)

**Files:**
- Create: `src/features/sell/CashStep.tsx`, `src/features/sell/CreditStep.tsx`, `src/features/sell/SaleDone.tsx`, `src/features/sell/useCheckout.ts`
- Modify: `src/features/sell/SellScreen.tsx`, `src/components/common/ConfirmAmountModal.tsx` (restyle only, same props)
- Delete: `src/components/pos/PosScreen.tsx`, `src/components/pos/CheckoutModal.tsx`, `src/components/pos/SaleSuccessModal.tsx`
- Test: `src/features/sell/checkout.test.tsx`

**Interfaces:**
- Consumes: `salesService.createSale(input: CreateSaleInput): Promise<Sale>`, `customerService.getCustomers(q)`, `customerService.addCustomer({ name, phone, notes })`, `receiptService.printReceipt(sale)`, `ConfirmAmountModal` (existing props), and `toCartItems`, `quickCashAmounts`.
- Produces:
  - `useCheckout(): { saving: boolean; error: string | null; save(input: CreateSaleInput): Promise<Sale | null> }`. It ignores calls while `saving`. On rejection it sets `error = "The sale wasn't saved. Check the internet connection and try again."` and returns `null`.
  - `CashStep(props: { total: number; onSaved(sale: Sale): void; onBack(): void; lines: SaleLine[] })`: amount received (defaults to the total), `quickCashAmounts` buttons (first labelled "Exact"), "Change: GH₵…", and "Save sale", which goes through `ConfirmAmountModal` and then `save({ paymentMethod: 'CASH', amountReceived, items, discountAmount: 0 })`.
  - `CreditStep(props: same shape)`: customer search with "Add new customer" inline (name, phone), "Paid now" (default 0), "Agreement note", and "Save sale", which confirms and then saves `{ paymentMethod: 'CREDIT', customerId, amountPaidNow, notes, items, discountAmount: 0 }`.
  - `SaleDone(props: { sale: Sale; onNewSale(): void; onViewSale(): void })`: shows the amount, then "Print receipt", "New sale" and "View sale".
  - The cart is cleared only after a successful save.

- [ ] **Step 1: Write the failing tests** (mock services):
  - `cash step defaults amount received to total and shows change 95 for 500 received on 405`
  - `quick cash buttons for 405 are Exact, 450, 500`
  - `save button disables while saving`: clicking twice → `createSale` called once
  - `keeps the sale and shows error when saving fails`: `createSale` rejects → the error text above is visible, the lines are still in the slip, and the button is enabled
  - `credit step requires a customer before saving`
  - `successful save shows SaleDone and clears the sale`
- [ ] **Step 2:** Run `npx vitest run src/features/sell/checkout.test.tsx`. Expected: FAIL.
- [ ] **Step 3:** Implement and wire it into `SellScreen` (cash/credit steps open in a `Sheet`). Delete the old pos files.
- [ ] **Step 4:** Run the tests, lint and build. Expected: PASS.
- [ ] **Step 5:** Manual check against Supabase with test data: one cash sale, one credit sale with GH₵50 paid now, and a printed receipt preview.
- [ ] **Step 6:** Commit with message `sell: cash and credit checkout, done view`.

### Task 6: Stock

**Files:**
- Create: `src/features/stock/StockScreen.tsx`, `src/features/stock/PartForm.tsx`
- Modify: `src/App.tsx`
- Delete: `src/components/products/ProductsScreen.tsx`
- Test: `src/features/stock/stock.test.tsx`

**Interfaces:**
- Consumes: `productService.getProducts`, `addProduct`, `updateProduct`, `quickAdjustStock(id, delta)`, `quickUpdatePrice(id, price)`, `deleteProduct(id)`, plus `matchesVan`/`VAN_FILTERS`.
- Produces: `StockScreen()`. `PartForm(props: { part?: Product; onSaved(): void; onCancel(): void })` keeps today's fields, including free-text vehicle (unchanged data shape).
- Behaviour: search, van chips and category select. A "Low stock (N)" section sits at the top when any part has `stock_quantity <= low_stock_threshold`. Each part row shows −1/+1 stock, a tappable price that edits inline (Enter saves, Escape cancels), edit, and delete ("Remove part?" confirmation naming the part). "Add part" is the primary button.

- [ ] **Step 1: Write the failing tests:**
  - `shows low stock section when a part is at threshold`
  - `plus one calls quickAdjustStock(id, 1)`
  - `delete asks "Remove part?" before calling deleteProduct`
  - `inline price edit saves on Enter`
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement, wire it in, and delete the old screen.
- [ ] **Step 4:** Run the tests, lint and build. Expected: PASS. Check 360px and 1024px.
- [ ] **Step 5:** Commit with message `stock: new stock screen`.

### Task 7: Customers and customer detail

**Files:**
- Create: `src/features/customers/CustomersScreen.tsx`, `src/features/customers/CustomerDetail.tsx`, `src/features/customers/CustomerForm.tsx`, `src/features/customers/totals.ts`
- Modify: `src/App.tsx`
- Delete: `src/components/customers/CustomersScreen.tsx`, `src/components/customers/CustomerDetailModal.tsx`
- Test: `src/features/customers/customers.test.tsx`

**Interfaces:**
- Consumes: `customerService.getCustomers(q)`, `addCustomer`, `updateCustomer`; `paymentService.recordPayment(input: RecordPaymentInput)`, `paymentService.addCreditPurchase(input: AddCreditPurchaseInput)` and `getCustomerTransactions(id)`; `ConfirmAmountModal`.
- Produces:
  - `totalOwed(customers: Customer[]): number` (sum of positive `outstanding_balance`, via `roundMoney`).
  - `CustomersScreen()`: header "Customers owe you GH₵…", search, list (name, phone, balance; balances > 0 in ink and bold), and "New customer".
  - `CustomerDetail(props: { customerId: string; onClose(): void })`: a full page below md and a `Sheet`/dialog on md+. It shows the balance, total credit and total paid, then "Add credit entry", "Record payment" (both confirm the amount), history filter (All / Purchases / Payments, read-only), and edit details.

- [ ] **Step 1: Write the failing tests:**
  - `totalOwed ignores zero and negative balances`
  - `header shows total owed`
  - `record payment confirms amount before saving`
  - `history filter Payments shows only PAYMENT rows`
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement, wire it in, and delete the old files.
- [ ] **Step 4:** Run the tests, lint and build. Expected: PASS. Manual check: record a GH₵20 payment on a test customer, and the balance updates.
- [ ] **Step 5:** Commit with message `customers: new customers and credit screens`.

### Task 8: Today (cash in the drawer, past sales, reports)

**Files:**
- Modify: `src/services/paymentService.ts` (add one method only)
- Create: `src/features/today/drawer.ts`, `src/features/today/TodayScreen.tsx`, `src/features/today/PastSales.tsx`, `src/features/today/period.ts`
- Modify: `src/App.tsx`
- Delete: `src/components/sales/SalesHistoryScreen.tsx`, `src/components/reports/ReportsScreen.tsx`, `src/components/dashboard/DashboardScreen.tsx`
- Test: `src/features/today/today.test.ts`, `src/services/paymentService.test.ts`

**Interfaces:**
- Produces:
  - `paymentService.getPaymentsBetween(start: Date, end: Date): Promise<CreditTransaction[]>`: a read-only select from `credit_transactions_view` with `type = 'PAYMENT'` and `created_at` in [start, end), mapped like `getCustomerTransactions`.
  - `type Period = 'today' | 'week' | 'month' | 'all'`; `periodRange(p: Period, now?: Date): { start: Date; end: Date }`, matching the date logic in `reportService.getReport`.
  - `DrawerSummary = { cashSales: number; paidUpfront: number; debtPayments: number; total: number }`.
  - `drawerSummary(sales: Sale[], payments: CreditTransaction[]): DrawerSummary`. `cashSales` = sum of `total_amount` for CASH sales; `paidUpfront` = sum of `amount_paid_now` for CREDIT sales; `debtPayments` = sum of `amount` for payments with `sale_id === null`; `total` = their sum, all via `roundMoney`.
  - `TodayScreen(props: { initialSaleId?: string | null })`: a period switch (Today / This week / This month / All). The headline "Cash in the drawer" is `MoneyText xl` with the three parts listed under it, then "Credit given" (from `reportService.getReport(p).creditSales`), top items (`topProducts`), and `PastSales`.
  - `PastSales(props: { period: Period; initialSaleId?: string | null })`: search (receipt number, customer, part), filter All / Cash / Credit via `salesService.getSales`, and a "Print receipt" reprint button per sale.
- Consumes: `salesService.getSales({ period, searchQuery, paymentMethod })`, `reportService.getReport(period)`, `receiptService.printReceipt`.

- [ ] **Step 1: Write the failing tests:**
  - `drawerSummary adds cash sales, upfront and debt payments`: CASH 405, CREDIT with paid now 50, PAYMENT 100 (sale_id null) → total 555
  - `ignores payments linked to a sale`: an extra PAYMENT of 50 with sale_id set → total still 555
  - `periodRange today starts at local midnight`
  - `getPaymentsBetween filters PAYMENT type and date range` (mock the supabase client chain; assert `.eq('type','PAYMENT')`, `.gte`, `.lt`)
- [ ] **Step 2:** Run `npx vitest run src/features/today src/services/paymentService.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement, wire `App.tsx` (today → `TodayScreen`; `SellScreen.onViewSale` opens Today with that sale), and delete the old files.
- [ ] **Step 4:** Run the tests, lint and build. Expected: PASS.
- [ ] **Step 5:** Run `npm run check:security`. Expected: still "No data readable without logging in."
- [ ] **Step 6 (Review Focus 1):** With test data, make a credit sale with GH₵50 paid now, then check in the Supabase table view whether `create_sale` wrote a `PAYMENT` row for it. If it did, confirm that row has `sale_id` set, which the null-filter relies on. If it has no `sale_id`, stop and report: the drawer rule must change before shipping.
- [ ] **Step 7:** Commit with message `today: cash in the drawer, past sales and reports`.

### Task 9: Login and Settings

**Files:**
- Create: `src/features/account/LoginScreen.tsx`, `src/features/account/SettingsScreen.tsx`
- Modify: `src/App.tsx`, `src/components/common/OfflineIndicator.tsx`, `src/components/common/PWAInstallButton.tsx` (restyle only)
- Delete: `src/components/auth/LoginScreen.tsx`, `src/components/settings/SettingsScreen.tsx`
- Test: `src/features/account/account.test.tsx`

**Interfaces:**
- Consumes: `authService.login({ account, password })` (existing; returns `{ error?, user }`), `settingsService.getSettings`/`saveSettings`, `getStoredTheme()`/`applyTheme(theme)` from `src/utils/theme.ts`, `receiptService` test print, and the existing backup export logic from the old SettingsScreen (moved, not rewritten).
- Produces:
  - `LoginScreen(props: { onLoginSuccess(user: UserSession): void })`: two large account cards ("Mama Stella", "Administrator"), password field, "Log in", and the error text from `authService` shown under the field.
  - `SettingsScreen(props: { onLogout(): void; user: UserSession })`: shop details, receipt paper size (58mm/80mm), theme (Light/Dark), "Test print", "Download backup", "Install app", "Log out".

- [ ] **Step 1: Write the failing tests:**
  - `login requires choosing an account`
  - `shows error from authService on wrong password`
  - `settings saves shop name via saveSettings`
  - `theme switch toggles dark class on html`
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3:** Implement, wire it in, and delete the old files.
- [ ] **Step 4:** Run the tests, lint and build. Expected: PASS.
- [ ] **Step 5:** Commit with message `account: new login and settings`.

### Task 10: Final pass (dark mode, accessibility, devices, clean-up)

**Files:**
- Modify: any `src/features/**`, `src/ui/**`
- Delete: any remaining unused file under `src/components/` (keep `common/ThermalReceipt.tsx`, `common/ConfirmAmountModal.tsx`, `common/OfflineIndicator.tsx`, `common/PWAInstallButton.tsx`, `common/CategoryIcon.tsx` only if still imported)

- [ ] **Step 1:** Run `npx tsc --noEmit` and find components with no imports (`grep -rL`). Delete the dead files. Expected: lint passes.
- [ ] **Step 2:** In dark mode, check every section at 360px, 820px and 1280px. Every text/background pair must meet AA (check `ink-soft` on `surface` and `action` on `sky` in both themes).
- [ ] **Step 3:** Keyboard pass: Tab through Sell → Cash step → Save sale. Every control has a visible focus ring and Escape closes sheets.
- [ ] **Step 4:** Walk the capability inventory in the spec in the running app and tick each item off. Any miss means reopening the owning task.
- [ ] **Step 5:** Run `npx vitest run && npm run lint && npm run build && npm run check:security`. Expected: all pass.
- [ ] **Step 6:** Commit with message `ui: final accessibility and device pass`.
