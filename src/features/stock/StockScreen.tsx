import { useEffect, useMemo, useRef, useState } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import type { Product, ProductCategory } from '../../types';
import { productService } from '../../services/productService';
import { AMOUNT_HINT, parseAmountInput } from '../../ui/money';
import { Button, Chip, EmptyState, MoneyText, SearchField, Sheet } from '../../ui';
import { matchesVan, VAN_FILTERS, vanLabel, type VanFilter } from '../sell/vehicles';
import { PartForm, PART_CATEGORIES } from './PartForm';

type CategoryFilter = ProductCategory | 'All Parts';

function StockRow({
  product,
  pending,
  onAdjust,
  onPrice,
  onEdit,
  onRemove,
}: {
  product: Product;
  pending: boolean;
  onAdjust(id: string, delta: number): void;
  onPrice(id: string, price: number): Promise<boolean>;
  onEdit(p: Product): void;
  onRemove(p: Product): void;
}) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState('');
  const [priceError, setPriceError] = useState<string | null>(null);
  const cancelled = useRef(false);
  const out = product.stock_quantity <= 0;
  const low = product.stock_quantity <= product.low_stock_threshold;

  const startEdit = () => {
    cancelled.current = false;
    setValue(String(product.selling_price));
    setPriceError(null);
    setEditing(true);
  };

  const commit = async () => {
    if (cancelled.current) return;
    // Strict: "12,50" must not become 1250.
    const next = parseAmountInput(value);
    if (next === null) {
      setPriceError(AMOUNT_HINT);
      return;
    }
    if (next === product.selling_price) {
      setEditing(false);
      return;
    }
    cancelled.current = true;
    const ok = await onPrice(product.id, next);
    if (ok) setEditing(false);
    else {
      cancelled.current = false;
      setPriceError('Could not save the price');
    }
  };

  const iconBtn =
    'flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] border border-line bg-surface text-ink-soft hover:bg-sky';
  const stepBtn =
    'flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] text-[20px] font-extrabold disabled:cursor-not-allowed disabled:opacity-40';

  return (
    <li className="border-b border-line py-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <div className="min-w-0 flex-1 basis-48">
          <p className="min-w-0 break-words text-[16px] font-bold text-ink">{product.name}</p>
          <p className="min-w-0 break-words text-[14px] text-ink-soft">
            {product.category} · {vanLabel(product.compatible_vehicles)}
          </p>
        </div>
        {editing ? (
          <label className="shrink-0">
            <span className="sr-only">Price of {product.name}</span>
            <input
              type="text"
              inputMode="decimal"
              autoFocus
              value={value}
              onChange={(e) => {
                setValue(e.target.value);
                setPriceError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void commit();
                } else if (e.key === 'Escape') {
                  cancelled.current = true;
                  setEditing(false);
                }
              }}
              onBlur={() => void commit()}
              className="min-h-[44px] w-28 rounded-[14px] border border-action bg-surface px-3 text-[16px] text-ink"
            />
          </label>
        ) : (
          <button
            type="button"
            aria-label={`Edit price of ${product.name}`}
            onClick={startEdit}
            className="min-h-[44px] shrink-0 whitespace-nowrap rounded-[12px] px-2 text-ink hover:bg-sky"
          >
            <MoneyText amount={product.selling_price} size="md" />
          </button>
        )}
      </div>
      {priceError && (
        <p role="alert" className="mt-1 text-[14px] font-medium text-low">
          {priceError}
        </p>
      )}
      <div className="mt-2 flex items-center gap-2">
        <button
          type="button"
          aria-label={`Take one ${product.name}`}
          disabled={out || pending}
          onClick={() => onAdjust(product.id, -1)}
          className={`${stepBtn} bg-sky text-action`}
        >
          −1
        </button>
        <span className={`min-w-[2.5rem] text-center text-[17px] font-bold ${low ? 'text-low' : 'text-ink'}`}>
          {product.stock_quantity}
        </span>
        <button
          type="button"
          aria-label={`Add one ${product.name}`}
          disabled={pending}
          onClick={() => onAdjust(product.id, 1)}
          className={`${stepBtn} bg-action text-surface`}
        >
          +1
        </button>
        <span className="flex-1" />
        <button type="button" aria-label={`Edit ${product.name}`} onClick={() => onEdit(product)} className={iconBtn}>
          <Pencil aria-hidden className="h-5 w-5" />
        </button>
        <button
          type="button"
          aria-label={`Remove ${product.name}`}
          onClick={() => onRemove(product)}
          className={`${iconBtn} text-low`}
        >
          <Trash2 aria-hidden className="h-5 w-5" />
        </button>
      </div>
    </li>
  );
}

export function StockScreen() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [category, setCategory] = useState<CategoryFilter>('All Parts');
  const [van, setVan] = useState<VanFilter>('all');
  const [reloadKey, setReloadKey] = useState(0);
  // Part ids with a stock adjustment in flight; a ref guards against same-tick double taps.
  const [pendingIds, setPendingIds] = useState<Set<string>>(new Set());
  const pendingRef = useRef<Set<string>>(new Set());
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Product | undefined>(undefined);
  const [removing, setRemoving] = useState<Product | null>(null);
  const [removeBusy, setRemoveBusy] = useState(false);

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
        if (!cancelled) setProducts(p);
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

  const visible = useMemo(
    () => products.filter((p) => matchesVan(p.compatible_vehicles, van)),
    [products, van],
  );
  const lowParts = visible.filter((p) => p.stock_quantity <= p.low_stock_threshold);
  const otherParts = visible.filter((p) => p.stock_quantity > p.low_stock_threshold);

  const patch = (id: string, change: Partial<Product>) =>
    setProducts((prev) => prev.map((p) => (p.id === id ? { ...p, ...change } : p)));

  const setPending = (id: string, on: boolean) => {
    if (on) pendingRef.current.add(id);
    else pendingRef.current.delete(id);
    setPendingIds(new Set(pendingRef.current));
  };

  const onAdjust = async (id: string, delta: number) => {
    if (pendingRef.current.has(id)) return;
    setPending(id, true);
    setActionError(null);
    try {
      const qty = await productService.quickAdjustStock(id, delta);
      patch(id, { stock_quantity: qty });
    } catch {
      setActionError('Could not change the stock. Please try again.');
    } finally {
      setPending(id, false);
    }
  };

  const onPrice = async (id: string, price: number) => {
    setActionError(null);
    try {
      const saved = await productService.quickUpdatePrice(id, price);
      patch(id, { selling_price: typeof saved === 'number' ? saved : price });
      return true;
    } catch {
      return false;
    }
  };

  const openAdd = () => {
    setEditing(undefined);
    setFormOpen(true);
  };
  const openEdit = (p: Product) => {
    setEditing(p);
    setFormOpen(true);
  };
  const onSaved = () => {
    setFormOpen(false);
    setReloadKey((k) => k + 1);
  };

  const confirmRemove = async () => {
    if (!removing || removeBusy) return;
    setRemoveBusy(true);
    setActionError(null);
    try {
      await productService.deleteProduct(removing.id);
      setRemoving(null);
      setReloadKey((k) => k + 1);
    } catch {
      setRemoving(null);
      setActionError('Could not remove the part. Please try again.');
    } finally {
      setRemoveBusy(false);
    }
  };

  const renderRows = (list: Product[]) =>
    list.map((p) => (
      <StockRow key={p.id} product={p} pending={pendingIds.has(p.id)} onAdjust={onAdjust} onPrice={onPrice} onEdit={openEdit} onRemove={setRemoving} />
    ));

  return (
    <div className="mx-auto max-w-3xl px-4 pb-28 pt-4 md:px-5 md:pb-6">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h1 className="text-[22px] font-extrabold text-ink">Stock</h1>
        <Button onClick={openAdd}>Add part</Button>
      </div>
      <SearchField value={query} onChange={setQuery} placeholder="Find a part, e.g. brake pad" />
      <div className="my-3.5 flex items-center gap-2">
        <div className="flex min-w-0 flex-1 gap-2 overflow-x-auto" role="group" aria-label="Van">
          {VAN_FILTERS.map((f) => (
            <Chip key={f.id} selected={van === f.id} onClick={() => setVan(f.id)}>
              {f.label}
            </Chip>
          ))}
        </div>
        <label className="shrink-0">
          <span className="sr-only">Category</span>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as CategoryFilter)}
            className="min-h-[44px] max-w-[9.5rem] rounded-[14px] border border-line bg-surface px-3 text-[15px] text-ink"
          >
            <option value="All Parts">All categories</option>
            {PART_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
      </div>

      {actionError && (
        <p role="alert" className="mb-3 rounded-[14px] border border-low px-3 py-2 text-[15px] font-medium text-low">
          {actionError}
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
          {lowParts.length > 0 && (
            <section aria-label="Low stock" className="mb-4">
              <h2 className="text-[17px] font-bold text-low">Low stock ({lowParts.length})</h2>
              <ul>{renderRows(lowParts)}</ul>
            </section>
          )}
          {otherParts.length > 0 && (
            <section aria-label="All parts">
              {lowParts.length > 0 && <h2 className="text-[17px] font-bold text-ink">All parts</h2>}
              <ul>{renderRows(otherParts)}</ul>
            </section>
          )}
        </>
      )}

      <Sheet open={formOpen} onClose={() => setFormOpen(false)} title={editing ? 'Edit part' : 'Add part'}>
        <PartForm key={editing?.id ?? 'new'} part={editing} onSaved={onSaved} onCancel={() => setFormOpen(false)} />
      </Sheet>

      <Sheet open={removing !== null} onClose={() => setRemoving(null)} title="Remove part?">
        <p className="mb-4 min-w-0 break-words text-[16px] text-ink">
          {removing?.name} will be taken out of your stock list.
        </p>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => setRemoving(null)} className="flex-1">
            Keep it
          </Button>
          <Button variant="danger" busy={removeBusy} onClick={confirmRemove} className="flex-1">
            Remove part
          </Button>
        </div>
      </Sheet>
    </div>
  );
}
