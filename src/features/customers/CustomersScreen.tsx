import { useEffect, useState } from 'react';
import type { Customer } from '../../types';
import { customerService } from '../../services/customerService';
import { roundMoney } from '../../utils/currency';
import { Button, EmptyState, MoneyText, SearchField, Sheet } from '../../ui';
import { CustomerDetail } from './CustomerDetail';
import { CustomerForm } from './CustomerForm';
import { UNCONFIRMED_CUSTOMER_MESSAGE } from '../../ui/errors';
import { totalOwed } from './totals';

function CustomerRow({ customer, onOpen }: { customer: Customer; onOpen(id: string): void }) {
  const owes = roundMoney(customer.outstanding_balance) > 0;
  return (
    <li className="border-b border-line">
      <button
        type="button"
        onClick={() => onOpen(customer.id)}
        className="flex min-h-[56px] w-full flex-wrap items-center justify-between gap-x-3 gap-y-1 px-1 py-3 text-left hover:bg-sky"
      >
        <span className="min-w-0 flex-1 basis-40">
          <span className="block min-w-0 break-words text-[16px] font-bold text-ink">{customer.name}</span>
          <span className="block min-w-0 break-words text-[14px] text-ink-soft">{customer.phone}</span>
        </span>
        <span className={`shrink-0 ${owes ? 'font-bold text-ink' : 'font-normal text-ink-soft'}`}>
          <MoneyText amount={customer.outstanding_balance} size="sm" />
        </span>
      </button>
    </li>
  );
}

export function CustomersScreen() {
  // The whole book (for the header total) and the search results (for the list).
  const [all, setAll] = useState<Customer[]>([]);
  const [found, setFound] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [searchError, setSearchError] = useState(false);
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [openId, setOpenId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  // Set when adding a customer failed on the connection and may have gone through.
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(query.trim()), 250);
    return () => clearTimeout(t);
  }, [query]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(false);
    customerService
      .getCustomers()
      .then((list) => {
        if (!cancelled) setAll(list);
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
  }, [reloadKey]);

  useEffect(() => {
    setSearchError(false);
    if (!debounced) return;
    let cancelled = false;
    customerService
      .getCustomers(debounced)
      .then((list) => {
        if (!cancelled) setFound(list);
      })
      .catch(() => {
        if (!cancelled) setSearchError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [debounced, reloadKey]);

  const visible = debounced ? found : all;
  const reload = () => setReloadKey((k) => k + 1);
  const openForm = () => {
    setNotice(null);
    setFormOpen(true);
  };

  return (
    <div className="mx-auto max-w-3xl px-4 pb-28 pt-4 md:px-5 md:pb-6">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h1 className="min-w-0 break-words text-[22px] font-extrabold text-ink">
          {error || (loading && all.length === 0) ? (
            'Customers'
          ) : (
            <>
              Customers owe you <MoneyText amount={totalOwed(all)} size="lg" />
            </>
          )}
        </h1>
        <Button onClick={openForm}>New customer</Button>
      </div>
      {notice && (
        <p role="alert" className="mb-3 rounded-[14px] border border-low px-3 py-2 text-[15px] font-medium text-low">
          {notice}
        </p>
      )}
      <SearchField value={query} onChange={setQuery} placeholder="Find a customer by name or phone" />

      <div className="mt-3">
        {error ? (
          <EmptyState
            title="Customers could not load. Check the connection and try again."
            action={
              <Button variant="secondary" onClick={reload}>
                Try again
              </Button>
            }
          />
        ) : debounced && searchError ? (
          <EmptyState
            title="The search could not load. Check the connection and try again."
            action={
              <Button variant="secondary" onClick={reload}>
                Try again
              </Button>
            }
          />
        ) : loading && all.length === 0 ? (
          <p className="py-8 text-center text-[16px] text-ink-soft">Loading customers...</p>
        ) : visible.length === 0 ? (
          <EmptyState
            title={debounced ? 'No customer found' : 'No customers yet'}
            action={debounced ? undefined : <Button onClick={openForm}>New customer</Button>}
          />
        ) : (
          <ul aria-label="Customers">
            {visible.map((c) => (
              <CustomerRow key={c.id} customer={c} onOpen={setOpenId} />
            ))}
          </ul>
        )}
      </div>

      <Sheet open={formOpen} onClose={() => setFormOpen(false)} title="New customer">
        <CustomerForm
          onSaved={(created) => {
            setFormOpen(false);
            reload();
            setOpenId(created.id);
          }}
          onCancel={() => setFormOpen(false)}
          onUnconfirmed={(name) => {
            // Show the fresh list searched by their name instead of inviting a second add.
            setFormOpen(false);
            setNotice(UNCONFIRMED_CUSTOMER_MESSAGE);
            setQuery(name);
            reload();
          }}
        />
      </Sheet>

      {openId && (
        <CustomerDetail
          key={openId}
          customerId={openId}
          onClose={() => {
            setOpenId(null);
            reload();
          }}
        />
      )}
    </div>
  );
}
