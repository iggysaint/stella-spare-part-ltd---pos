import { useEffect, useState } from 'react';
import type { Sale } from '../../types';
import { salesService } from '../../services/salesService';
import { receiptService } from '../../services/receiptService';
import { formatReceiptDate } from '../../utils/date';
import { Button, Chip, EmptyState, MoneyText, SearchField, Sheet } from '../../ui';
import type { Period } from './period';

type Filter = 'ALL' | 'CASH' | 'CREDIT';
const FILTERS: { id: Filter; label: string }[] = [
  { id: 'ALL', label: 'All' },
  { id: 'CASH', label: 'Cash' },
  { id: 'CREDIT', label: 'Credit' },
];

function methodLabel(sale: Sale) {
  return sale.payment_method === 'CASH' ? 'Cash' : 'Credit';
}

function Line({ label, amount }: { label: string; amount: number }) {
  return (
    <p className="mb-1 flex flex-wrap justify-between gap-x-3 text-[15px] text-ink-soft">
      <span>{label}</span>
      <MoneyText amount={amount} size="sm" />
    </p>
  );
}

function SaleDetail({ sale, onPrint }: { sale: Sale; onPrint(): void }) {
  return (
    <div>
      <p className="break-words text-[15px] text-ink-soft">
        {formatReceiptDate(sale.created_at)} · {methodLabel(sale)}
      </p>
      <p className="mb-3 break-words text-[16px] font-bold text-ink">{sale.customer_name || 'Walk-in customer'}</p>
      <ul aria-label="Items sold" className="mb-3 border-t border-line">
        {(sale.items ?? []).map((item) => (
          <li key={item.id} className="flex flex-wrap items-start justify-between gap-x-3 border-b border-line py-2">
            <span className="min-w-0 flex-1 basis-40 break-words text-[16px] text-ink">
              {item.quantity} × {item.product_name}
            </span>
            <MoneyText amount={item.total_price} size="sm" />
          </li>
        ))}
      </ul>
      {sale.discount_amount > 0 && <Line label="Discount" amount={sale.discount_amount} />}
      <p className="mb-1 flex flex-wrap items-baseline justify-between gap-x-3 text-[16px] font-bold text-ink">
        <span>Total</span>
        <MoneyText amount={sale.total_amount} size="lg" />
      </p>
      {sale.payment_method === 'CASH' ? (
        <Line label="Received" amount={sale.amount_received} />
      ) : (
        <>
          <Line label="Paid now" amount={sale.amount_paid_now} />
          <Line label="On credit" amount={sale.outstanding_credit} />
        </>
      )}
      <div className="mt-4">
        <Button full onClick={onPrint}>
          Print receipt
        </Button>
      </div>
    </div>
  );
}

export function PastSales({ period, initialSaleId }: { period: Period; initialSaleId?: string | null }) {
  const [sales, setSales] = useState<Sale[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [filter, setFilter] = useState<Filter>('ALL');
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [opened, setOpened] = useState<Sale | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(query.trim()), 250);
    return () => clearTimeout(t);
  }, [query]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(false);
    salesService
      .getSales({ period, paymentMethod: filter, searchQuery: debounced })
      .then((list) => {
        if (!cancelled) setSales(list);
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
  }, [period, filter, debounced, reloadKey]);

  useEffect(() => {
    if (!initialSaleId) return;
    let cancelled = false;
    salesService
      .getSaleById(initialSaleId)
      .then((s) => {
        if (!cancelled && s) setOpened(s);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [initialSaleId]);

  const print = (sale: Sale) => {
    void receiptService.printReceipt(sale);
  };

  return (
    <section aria-label="Past sales" className="mt-6">
      <h2 className="mb-3 text-[20px] font-bold text-ink">Past sales</h2>
      <SearchField value={query} onChange={setQuery} placeholder="Find by receipt number, customer or part" />
      <div className="mt-3 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <Chip key={f.id} selected={filter === f.id} onClick={() => setFilter(f.id)}>
            {f.label}
          </Chip>
        ))}
      </div>

      <div className="mt-3">
        {error ? (
          <EmptyState
            title="Sales could not load. Check the connection and try again."
            action={
              <Button variant="secondary" onClick={() => setReloadKey((k) => k + 1)}>
                Try again
              </Button>
            }
          />
        ) : loading && sales.length === 0 ? (
          <p className="py-8 text-center text-[16px] text-ink-soft">Loading sales...</p>
        ) : sales.length === 0 ? (
          <EmptyState title="No sales found" />
        ) : (
          <ul aria-label="Sales">
            {sales.map((sale) => (
              <li key={sale.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-line py-1">
                <button
                  type="button"
                  onClick={() => setOpened(sale)}
                  className="flex min-h-[56px] min-w-0 flex-1 basis-48 flex-wrap items-center justify-between gap-x-3 gap-y-1 px-1 py-2 text-left hover:bg-sky"
                >
                  <span className="min-w-0 flex-1 basis-32">
                    <span className="block break-words text-[16px] font-bold text-ink">{sale.receipt_number}</span>
                    <span className="block break-words text-[14px] text-ink-soft">
                      {sale.customer_name || 'Walk-in customer'} · {methodLabel(sale)}
                    </span>
                    <span className="block break-words text-[14px] text-ink-soft">
                      {formatReceiptDate(sale.created_at)}
                    </span>
                  </span>
                  <span className="shrink-0 text-ink">
                    <MoneyText amount={sale.total_amount} size="md" />
                  </span>
                </button>
                <Button
                  variant="quiet"
                  className="shrink-0"
                  aria-label={`Print receipt ${sale.receipt_number}`}
                  onClick={() => print(sale)}
                >
                  Print receipt
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <Sheet
        open={opened !== null}
        onClose={() => setOpened(null)}
        title={opened ? `Receipt ${opened.receipt_number}` : 'Receipt'}
      >
        {opened && <SaleDetail sale={opened} onPrint={() => print(opened)} />}
      </Sheet>
    </section>
  );
}
