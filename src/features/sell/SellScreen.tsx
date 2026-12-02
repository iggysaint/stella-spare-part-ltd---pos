import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import type { Product, ProductCategory, Sale } from '../../types';
import { productService } from '../../services/productService';
import { Button, Chip, EmptyState, MoneyText, SearchField, Sheet } from '../../ui';
import { CashStep } from './CashStep';
import { CreditStep } from './CreditStep';
import { PartRow } from './PartRow';
import { PartTile } from './PartTile';
import { SaleDone } from './SaleDone';
import { SaleSlip } from './SaleSlip';
import { saleReducer, saleTotal } from './saleState';
import { matchesVan, VAN_FILTERS, type VanFilter } from './vehicles';

/** Rows one Supabase query returns at most; a full list this long may be cut off. */
const MAX_ROWS = 1000;

export const REMOVED_FROM_SALE_NOTICE =
  'Some parts were removed from the sale because they are no longer in stock or were deleted.';

const CATEGORIES: (ProductCategory | 'All Parts')[] = [
  'All Parts',
  'Brakes',
  'Engine',
  'Suspension',
  'Cooling',
  'Electrical',
  'Transmission',
  'Fuel',
  'Body/Van',
];

export function SellScreen({
  onViewSale,
  onOpenToday,
  active = true,
}: {
  onViewSale(saleId: string): void;
  /** Go to Today, e.g. to check Past sales after a save that couldn't be confirmed. */
  onOpenToday(): void;
  /** False while another section is showing; the screen stays mounted so the sale lines survive. */
  active?: boolean;
}) {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [category, setCategory] = useState<ProductCategory | 'All Parts'>('All Parts');
  const [van, setVan] = useState<VanFilter>('all');
  const [lines, dispatch] = useReducer(saleReducer, []);
  const [slipOpen, setSlipOpen] = useState(false);
  const [step, setStep] = useState<'cash' | 'credit' | null>(null);
  const [doneSale, setDoneSale] = useState<Sale | null>(null);
  // Bumped after each saved sale so stock levels reload from the server.
  const [reloadKey, setReloadKey] = useState(0);

  // Shown when a reload removed lines whose part is gone or out of stock.
  const [removedNotice, setRemovedNotice] = useState(false);
  // Latest lines for the async reload below, which must not use a stale render's lines.
  const linesRef = useRef(lines);
  useEffect(() => {
    linesRef.current = lines;
  }, [lines]);

  // Coming back to Sell reloads parts so stock changed elsewhere shows up.
  const wasActive = useRef(active);
  useEffect(() => {
    if (active && !wasActive.current) setReloadKey((k) => k + 1);
    wasActive.current = active;
  }, [active]);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(query), 250);
    return () => clearTimeout(t);
  }, [query]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(false);
    productService
      .getProducts({ searchQuery: debounced, category })
      .then((p) => {
        if (cancelled) return;
        setProducts(p);
        setLoading(false);
        // Sale lines hold product snapshots: refresh them so the sale is saved at
        // today's price and never above today's stock.
        const current = linesRef.current;
        if (current.length === 0) return;
        if (current.some((l) => p.some((x) => x.id === l.product.id && x.stock_quantity <= 0))) {
          setRemovedNotice(true);
        }
        dispatch({ type: 'sync', products: p });
        const loaded = new Set(p.map((x) => x.id));
        const missing = current.map((l) => l.product.id).filter((id) => !loaded.has(id));
        if (missing.length > 0) void syncMissing(missing, () => cancelled);
      })
      .catch(() => {
        if (!cancelled) setError(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [debounced, category, reloadKey]);

  /**
   * Lines missing from a (search- or category-filtered) list: look them up in
   * the full active list. Only a complete list (under the row cap) can show a
   * part is gone (deleted or inactive), and only then is the line removed.
   * A capped list or a failed lookup leaves the lines untouched.
   */
  async function syncMissing(ids: string[], isCancelled: () => boolean) {
    let all: Product[];
    try {
      all = await productService.getProducts({});
    } catch (err) {
      console.error('Could not refresh parts in the sale:', err);
      return;
    }
    if (isCancelled()) return;
    const byId = new Map(all.map((x) => [x.id, x]));
    const found = ids.flatMap((id) => byId.get(id) ?? []);
    if (found.length > 0) {
      if (found.some((x) => x.stock_quantity <= 0)) setRemovedNotice(true);
      dispatch({ type: 'sync', products: found });
    }
    // At the cap, "not in the list" may just mean "not fetched".
    if (all.length >= MAX_ROWS) return;
    const gone = ids.filter((id) => !byId.has(id));
    if (gone.length > 0) {
      for (const productId of gone) dispatch({ type: 'set', productId, quantity: 0 });
      setRemovedNotice(true);
    }
  }

  const visible = useMemo(
    () => products.filter((p) => matchesVan(p.compatible_vehicles, van)),
    [products, van],
  );
  const counts = useMemo(() => new Map(lines.map((l) => [l.product.id, l.quantity])), [lines]);
  const partCount = lines.reduce((n, l) => n + l.quantity, 0);
  const total = saleTotal(lines);

  const openStep = (next: 'cash' | 'credit') => {
    if (lines.length === 0) return;
    setSlipOpen(false);
    setStep(next);
  };
  const onPayCash = () => openStep('cash');
  const onPayCredit = () => openStep('credit');
  // The sale is cleared only here, after createSale has resolved.
  const onSaved = (sale: Sale) => {
    dispatch({ type: 'clear' });
    setStep(null);
    setDoneSale(sale);
    setReloadKey((k) => k + 1);
  };
  // A save that failed on the connection may have gone through: reload stock,
  // keep the sale lines so a genuine retry is possible after checking Today.
  const onUnconfirmed = () => setReloadKey((k) => k + 1);
  const onCheckToday = () => {
    setStep(null);
    onOpenToday();
  };
  const onNewSale = () => {
    setDoneSale(null);
    setRemovedNotice(false);
  };
  const onSetQuantity = (productId: string, quantity: number) =>
    dispatch({ type: 'set', productId, quantity });

  return (
    <div className={`grid gap-4 px-4 pt-4 md:grid-cols-[1fr_320px] md:px-5 md:pb-6 ${lines.length > 0 ? 'pb-44' : 'pb-28'}`}>
      <section className="min-w-0">
        <SearchField value={query} onChange={setQuery} placeholder="Find a part, e.g. brake pad" />
        {/* The category select gets its own row until there is room beside the van chips. */}
        <div className="my-3.5 flex flex-col gap-2 xl:flex-row xl:items-center">
          <div className="flex min-w-0 gap-2 overflow-x-auto xl:flex-1" role="group" aria-label="Van">
            {VAN_FILTERS.map((f) => (
              <Chip key={f.id} selected={van === f.id} onClick={() => setVan(f.id)}>
                {f.label}
              </Chip>
            ))}
          </div>
          <label className="shrink-0 self-start xl:self-auto">
            <span className="sr-only">Category</span>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as ProductCategory | 'All Parts')}
              className="min-h-[44px] max-w-[9.5rem] rounded-[14px] border border-line bg-surface px-3 text-[15px] text-ink"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c === 'All Parts' ? 'All categories' : c}
                </option>
              ))}
            </select>
          </label>
        </div>

        {removedNotice && (
          <p role="status" className="mb-3 rounded-[14px] border border-low px-3 py-2 text-[15px] font-medium text-low">
            {REMOVED_FROM_SALE_NOTICE}
          </p>
        )}
        {error ? (
          <EmptyState
            title="Parts could not load. Check the connection and try again."
            action={
              <Button variant="secondary" onClick={() => setReloadKey((k) => k + 1)}>
                Try again
              </Button>
            }
          />
        ) : loading && products.length === 0 ? (
          <p className="py-8 text-center text-[16px] text-ink-soft">Loading parts...</p>
        ) : visible.length === 0 ? (
          <EmptyState title="No parts found" />
        ) : (
          <>
            <div
              data-testid="part-tiles"
              className="hidden gap-2.5 md:grid md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4"
            >
              {visible.map((p) => (
                <PartTile
                  key={p.id}
                  product={p}
                  count={counts.get(p.id) ?? 0}
                  onAdd={() => dispatch({ type: 'add', product: p })}
                />
              ))}
            </div>
            <ul data-testid="part-rows" className="md:hidden">
              {visible.map((p) => (
                <PartRow
                  key={p.id}
                  product={p}
                  count={counts.get(p.id) ?? 0}
                  onAdd={() => dispatch({ type: 'add', product: p })}
                />
              ))}
            </ul>
          </>
        )}
      </section>

      <aside
        aria-label="Sale slip"
        className="hidden self-start rounded-[22px] bg-sky p-[18px] md:sticky md:top-4 md:block"
      >
        <SaleSlip lines={lines} onSetQuantity={onSetQuantity} onPayCash={onPayCash} onPayCredit={onPayCredit} />
      </aside>

      {/* Phone sale bar, sits above the fixed PhoneNav; only while there is a sale */}
      {lines.length > 0 && (
        <div className="no-print fixed inset-x-2.5 bottom-[68px] z-20 md:hidden">
          <div className="flex items-center justify-between gap-3 rounded-[18px] bg-action p-3.5 text-surface">
            <div className="min-w-0">
              <p className="text-[14px] font-medium opacity-90">
                {partCount} {partCount === 1 ? 'part' : 'parts'} in this sale
              </p>
              <p className="whitespace-nowrap">
                <MoneyText amount={total} size="lg" />
              </p>
            </div>
            <Button
              variant="secondary"
              onClick={() => setSlipOpen(true)}
              className="shrink-0 px-4 font-extrabold"
            >
              Take payment
            </Button>
          </div>
        </div>
      )}

      <Sheet open={slipOpen} onClose={() => setSlipOpen(false)} title="Take payment">
        <SaleSlip lines={lines} onSetQuantity={onSetQuantity} onPayCash={onPayCash} onPayCredit={onPayCredit} />
      </Sheet>

      {step === 'cash' && (
        <CashStep
          total={total}
          lines={lines}
          onSaved={onSaved}
          onBack={() => setStep(null)}
          onUnconfirmed={onUnconfirmed}
          onCheckToday={onCheckToday}
        />
      )}
      {step === 'credit' && (
        <CreditStep
          total={total}
          lines={lines}
          onSaved={onSaved}
          onBack={() => setStep(null)}
          onUnconfirmed={onUnconfirmed}
          onCheckToday={onCheckToday}
        />
      )}

      <Sheet open={doneSale !== null} onClose={onNewSale} title="Sale saved">
        {doneSale && (
          <SaleDone
            sale={doneSale}
            onNewSale={onNewSale}
            onViewSale={() => {
              const id = doneSale.id;
              setDoneSale(null);
              onViewSale(id);
            }}
          />
        )}
      </Sheet>
    </div>
  );
}
