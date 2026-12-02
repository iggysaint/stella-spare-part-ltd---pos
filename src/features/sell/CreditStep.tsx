import { useEffect, useId, useMemo, useState } from 'react';
import type { Customer, Sale } from '../../types';
import { customerService } from '../../services/customerService';
import { formatCedi, parseCediInput, roundMoney } from '../../utils/currency';
import { Button, SearchField } from '../../ui';
import { CheckoutSheet } from './CheckoutSheet';
import { toCartItems, type SaleLine } from './saleState';
import { useCheckout } from './useCheckout';
import { isConnectionError, saveErrorMessage, UNCONFIRMED_CUSTOMER_MESSAGE } from '../../ui/errors';

const MONEY_INPUT = /^\d*(\.\d{0,2})?$/;
const field =
  'min-h-[48px] w-full rounded-[14px] border border-line bg-surface px-4 text-[16px] text-ink placeholder:text-ink-soft';
const fieldLabel = 'mb-1.5 block text-[16px] font-bold text-ink';

export function CreditStep({
  total,
  onSaved,
  onBack,
  lines,
  onUnconfirmed,
  onCheckToday,
}: {
  total: number;
  onSaved(sale: Sale): void;
  onBack(): void;
  lines: SaleLine[];
  /** The save failed on the connection and may have gone through. */
  onUnconfirmed?(): void;
  onCheckToday?(): void;
}) {
  const roundedTotal = roundMoney(total);
  const { saving, error, unconfirmed, save } = useCheckout(onUnconfirmed);

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loadError, setLoadError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [customerId, setCustomerId] = useState('');
  const [paidNowInput, setPaidNowInput] = useState('0');
  const [note, setNote] = useState('');

  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [addBusy, setAddBusy] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  // Shown over the customer list after a dropped connection while adding one.
  const [addNotice, setAddNotice] = useState<string | null>(null);
  const [customersKey, setCustomersKey] = useState(0);

  const paidId = useId();
  const noteId = useId();
  const nameId = useId();
  const phoneId = useId();

  useEffect(() => {
    let cancelled = false;
    setLoadError(false);
    setLoading(true);
    customerService
      .getCustomers()
      .then((c) => {
        if (!cancelled) setCustomers(c);
      })
      .catch(() => {
        if (!cancelled) setLoadError(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [customersKey]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) => c.name.toLowerCase().includes(q) || c.phone.toLowerCase().includes(q),
    );
  }, [customers, search]);

  const selected = customers.find((c) => c.id === customerId);
  // Paid now is clamped to [0, total].
  const amountPaidNow = Math.min(roundedTotal, Math.max(0, roundMoney(parseCediInput(paidNowInput))));
  const owes = roundMoney(roundedTotal - amountPaidNow);

  const addNewCustomer = async () => {
    if (addBusy) return;
    const name = newName.trim();
    if (!name) {
      setAddError("Enter the customer's name");
      return;
    }
    setAddBusy(true);
    setAddError(null);
    setAddNotice(null);
    try {
      const created = await customerService.addCustomer({
        name,
        phone: newPhone.trim() || 'No Phone',
      });
      setCustomers((prev) => [created, ...prev.filter((c) => c.id !== created.id)]);
      setCustomerId(created.id);
      setSearch('');
      setAdding(false);
      setNewName('');
      setNewPhone('');
    } catch (err) {
      if (isConnectionError(err)) {
        // The customer may already be saved: show the fresh list searched by
        // their name instead of inviting a second add.
        setAddNotice(UNCONFIRMED_CUSTOMER_MESSAGE);
        setAdding(false);
        setSearch(name);
        setCustomersKey((k) => k + 1);
      } else {
        setAddError(saveErrorMessage(err, "The customer wasn't saved. ", UNCONFIRMED_CUSTOMER_MESSAGE));
      }
    } finally {
      setAddBusy(false);
    }
  };

  const onSave = async () => {
    if (!customerId) return;
    const sale = await save({
      paymentMethod: 'CREDIT',
      customerId,
      amountPaidNow,
      notes: note.trim() || undefined,
      items: toCartItems(lines),
      discountAmount: 0,
    });
    if (sale) onSaved(sale);
  };

  return (
    <CheckoutSheet
      title="On credit"
      total={roundedTotal}
      confirmDescription={`${selected?.name ?? 'Customer'} pays ${formatCedi(amountPaidNow)} now and owes ${formatCedi(owes)}`}
      canSave={!!customerId && lines.length > 0}
      saving={saving}
      error={error}
      unconfirmed={unconfirmed}
      onCheckToday={onCheckToday}
      onBack={onBack}
      onSave={onSave}
    >
      <section aria-label="Customer" className="space-y-2">
        <p className="text-[16px] font-bold text-ink">Customer</p>
        {/* Same height with or without a selection so nothing below moves. */}
        <div
          data-testid="selected-customer"
          aria-live="polite"
          className={`flex min-h-[64px] items-center justify-between gap-3 rounded-[14px] border px-4 py-2 ${
            selected ? 'border-sky-deep bg-sky' : 'border-line bg-surface'
          }`}
        >
          {selected ? (
            <>
              <p className="min-w-0 break-words text-[16px] text-ink">
                Selected: <span className="font-bold">{selected.name}</span>
                {' · '}
                <span style={{ fontFeatureSettings: '"tnum"' }}>{selected.phone}</span>
              </p>
              <button
                type="button"
                disabled={saving}
                onClick={() => setCustomerId('')}
                className="min-h-[44px] shrink-0 rounded-[12px] px-3 text-[16px] font-bold text-action hover:bg-sky-deep"
              >
                Change
              </button>
            </>
          ) : (
            <p className="text-[15px] text-ink-soft">Choose a customer first</p>
          )}
        </div>

        {adding ? (
          <div className="space-y-3 rounded-[16px] border border-line p-3">
            <div>
              <label htmlFor={nameId} className={fieldLabel}>
                Name
              </label>
              <input id={nameId} className={field} value={newName} onChange={(e) => setNewName(e.target.value)} />
            </div>
            <div>
              <label htmlFor={phoneId} className={fieldLabel}>
                Phone
              </label>
              <input
                id={phoneId}
                type="tel"
                inputMode="tel"
                className={field}
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
              />
            </div>
            {addError && (
              <p role="alert" className="text-[15px] font-medium text-low">
                {addError}
              </p>
            )}
            <div className="grid grid-cols-2 gap-2">
              <Button variant="secondary" disabled={addBusy} onClick={() => setAdding(false)}>
                Cancel
              </Button>
              <Button busy={addBusy} onClick={addNewCustomer}>
                Save customer
              </Button>
            </div>
          </div>
        ) : (
          <>
            {addNotice && (
              <p role="alert" className="text-[15px] font-medium text-low">
                {addNotice}
              </p>
            )}
            <SearchField value={search} onChange={setSearch} placeholder="Find a customer by name or phone" />
            {/* Fixed height in every state so rows never appear under a finger mid-tap. */}
            <div data-testid="customer-results" className="h-56 overflow-y-auto rounded-[14px] border border-line">
              {loadError ? (
                <div className="flex flex-col items-start gap-2 px-4 py-3">
                  <p className="text-[15px] text-low">
                    Customers could not load. Check the connection and try again.
                  </p>
                  <Button variant="secondary" onClick={() => setCustomersKey((k) => k + 1)}>
                    Try again
                  </Button>
                </div>
              ) : loading ? (
                <p role="status" className="px-4 py-3 text-[15px] text-ink-soft">
                  Loading customers…
                </p>
              ) : (
                <ul>
                  {filtered.map((c) => (
                    <li key={c.id} className="border-b border-line last:border-b-0">
                      <button
                        type="button"
                        aria-pressed={c.id === customerId}
                        disabled={saving}
                        onClick={() => setCustomerId(c.id)}
                        className={`flex min-h-[48px] w-full items-center justify-between gap-3 px-4 py-2 text-left text-[16px] text-ink ${
                          c.id === customerId ? 'bg-sky font-bold' : 'hover:bg-sky'
                        }`}
                      >
                        <span className="min-w-0 break-words">{c.name}</span>
                        <span className="shrink-0 text-[15px] text-ink-soft">{c.phone}</span>
                      </button>
                    </li>
                  ))}
                  {filtered.length === 0 && (
                    <li className="px-4 py-3 text-[15px] text-ink-soft">No customers found</li>
                  )}
                </ul>
              )}
            </div>
            <Button
              variant="quiet"
              disabled={saving}
              onClick={() => {
                setAddNotice(null);
                setAdding(true);
              }}
            >
              Add new customer
            </Button>
          </>
        )}
      </section>

      <div>
        <label htmlFor={paidId} className={fieldLabel}>
          Paid now
        </label>
        <input
          id={paidId}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          value={paidNowInput}
          disabled={saving}
          onChange={(e) => {
            if (MONEY_INPUT.test(e.target.value)) setPaidNowInput(e.target.value);
          }}
          onBlur={() => setPaidNowInput(String(amountPaidNow))}
          className={field}
          style={{ fontFeatureSettings: '"tnum"' }}
        />
        <p className="mt-1.5 text-[15px] text-ink-soft" style={{ fontFeatureSettings: '"tnum"' }}>
          Owes after this sale: <span className="font-bold text-ink">{formatCedi(owes)}</span>
        </p>
      </div>

      <div>
        <label htmlFor={noteId} className={fieldLabel}>
          Agreement note
        </label>
        <textarea
          id={noteId}
          rows={2}
          value={note}
          disabled={saving}
          onChange={(e) => setNote(e.target.value)}
          placeholder="e.g. pays the rest on Friday"
          className={`${field} py-3`}
        />
      </div>
    </CheckoutSheet>
  );
}
