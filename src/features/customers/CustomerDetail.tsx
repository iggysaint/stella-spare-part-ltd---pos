import { useCallback, useEffect, useId, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import type { CreditTransaction, Customer } from '../../types';
import { customerService } from '../../services/customerService';
import { paymentService } from '../../services/paymentService';
import { formatCedi, roundMoney } from '../../utils/currency';
import { formatReceiptDate } from '../../utils/date';
import { ConfirmAmountModal } from '../../components/common/ConfirmAmountModal';
import { Button, Chip, MoneyText, Sheet } from '../../ui';
import { isConnectionError, saveErrorMessage, UNCONFIRMED_SAVE_MESSAGE } from '../../ui/errors';
import { CustomerForm, fieldClass, labelClass } from './CustomerForm';
import { AMOUNT_HINT, parseAmountInput } from '../../ui/money';
import { totalCredit, totalPaid } from './totals';

type Mode = 'none' | 'payment' | 'credit' | 'edit';
type HistoryFilter = 'all' | 'CREDIT_SALE' | 'PAYMENT';

const FILTERS: { id: HistoryFilter; label: string; empty: string }[] = [
  { id: 'all', label: 'All', empty: 'Nothing recorded yet' },
  { id: 'CREDIT_SALE', label: 'Purchases', empty: 'No purchases yet' },
  { id: 'PAYMENT', label: 'Payments', empty: 'No payments yet' },
];

function HistoryRow({ tx }: { tx: CreditTransaction }) {
  const isPayment = tx.type === 'PAYMENT';
  return (
    <li className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1 border-b border-line py-3">
      <div className="min-w-0 flex-1 basis-40">
        <p className="min-w-0 break-words text-[15px] text-ink">
          <span className="font-bold">{isPayment ? 'Payment' : 'Purchase'}</span>
          <span className="text-ink-soft"> · {formatReceiptDate(tx.created_at)}</span>
        </p>
        <p className="min-w-0 break-words text-[15px] text-ink-soft">
          {tx.notes || tx.reference || (isPayment ? 'Cash payment' : 'Credit purchase')}
        </p>
      </div>
      <span className="shrink-0 whitespace-nowrap text-ink">
        {isPayment ? '−' : '+'}
        <MoneyText amount={tx.amount} size="md" />
      </span>
    </li>
  );
}

/**
 * One customer's credit account: balance, totals, "Record payment",
 * "Add credit entry" (both confirm the amount first and save once),
 * read-only history and edit details. It cannot be closed while saving.
 */
export function CustomerDetail({ customerId, onClose }: { customerId: string; onClose(): void }) {
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [transactions, setTransactions] = useState<CreditTransaction[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState(false);
  const [filter, setFilter] = useState<HistoryFilter>('all');

  const [mode, setMode] = useState<Mode>('none');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [confirmAmount, setConfirmAmount] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const inFlight = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const historyId = useId();
  const hintId = useId();

  // Amount and note kept after an unconfirmed save, restored if that form is reopened.
  const [kept, setKept] = useState<{ mode: 'payment' | 'credit'; amount: string; note: string } | null>(null);
  // Each load bumps this; a result from an older load is dropped so it can't overwrite newer data.
  const loadSeq = useRef(0);

  const refresh = useCallback(
    async (initial: boolean) => {
      const seq = ++loadSeq.current;
      const [c, h] = await Promise.allSettled([
        customerService.getCustomerById(customerId),
        paymentService.getCustomerTransactions(customerId),
      ]);
      if (seq !== loadSeq.current) return;
      if (c.status === 'fulfilled' && c.value) setCustomer(c.value);
      else if (initial) setLoadError(true);
      if (h.status === 'fulfilled') {
        setTransactions(h.value);
        setHistoryError(false);
      } else {
        setHistoryError(true);
      }
      setHistoryLoading(false);
    },
    [customerId],
  );

  useEffect(() => {
    void refresh(true);
    return () => {
      loadSeq.current++;
    };
  }, [refresh]);

  const retry = (initial: boolean) => {
    if (initial) setLoadError(false);
    setHistoryLoading(true);
    void refresh(initial);
  };

  const balance = roundMoney(customer?.outstanding_balance ?? 0);
  const parsed = parseAmountInput(amount);
  let amountProblem: string | null = null;
  if (amount.trim() !== '' && parsed === null) amountProblem = AMOUNT_HINT;
  else if (mode === 'payment' && parsed !== null && parsed > balance) {
    amountProblem = `Payment cannot be more than the balance of ${formatCedi(balance)}.`;
  }
  const canSave = parsed !== null && amountProblem === null;
  const confirming = confirmAmount !== null;

  const openMode = (next: Mode) => {
    if (saving) return;
    setMode(next);
    if (kept && kept.mode === next) {
      // Reopening after an unconfirmed save: restore the values, keep the warning.
      setAmount(kept.amount);
      setNote(kept.note);
    } else {
      setAmount('');
      setNote('');
      setError(null);
    }
    setNotice(null);
  };

  const close = () => {
    if (inFlight.current) return;
    if (confirming) setConfirmAmount(null);
    else onClose();
  };

  const askConfirm = (e?: FormEvent) => {
    e?.preventDefault();
    if (!canSave || saving || parsed === null) return;
    setConfirmAmount(parsed);
  };

  const save = async () => {
    if (inFlight.current || confirmAmount === null || !customer) return;
    if (mode !== 'payment' && mode !== 'credit') return;
    inFlight.current = true;
    loadSeq.current++; // drop any older load still in flight
    setSaving(true);
    setError(null);
    const value = confirmAmount;
    const kind = mode;
    let newBalance: number;
    try {
      const result =
        kind === 'payment'
          ? await paymentService.recordPayment({
              customerId: customer.id,
              amount: value,
              notes: note.trim() || undefined,
            })
          : await paymentService.addCreditPurchase({
              customerId: customer.id,
              amount: value,
              description: note.trim() || 'Spare parts taken on credit',
            });
      newBalance = result.newBalance;
    } catch (err) {
      console.error('Customer entry save failed:', err);
      setConfirmAmount(null);
      inFlight.current = false;
      setSaving(false);
      if (!isConnectionError(err)) {
        // The server refused it: nothing was saved, keep the form open to fix and retry.
        setError(saveErrorMessage(err, 'Not saved. ', UNCONFIRMED_SAVE_MESSAGE));
        return;
      }
      // The connection dropped: the entry may already be saved. Don't say "Not saved";
      // close the form and show fresh balance and history so the user can check first.
      setError(UNCONFIRMED_SAVE_MESSAGE);
      setKept({ mode: kind, amount, note });
      setMode('none');
      await refresh(false);
      return;
    }

    setCustomer((c) => (c ? { ...c, outstanding_balance: newBalance } : c));
    setConfirmAmount(null);
    setMode('none');
    setAmount('');
    setNote('');
    setKept(null);
    setNotice(
      kind === 'payment'
        ? `Payment of ${formatCedi(value)} saved.`
        : `Credit entry of ${formatCedi(value)} saved.`,
    );
    inFlight.current = false;
    setSaving(false);

    // Refresh from the server; a failed refresh does not undo the saved entry.
    await refresh(false);
  };

  const visible = filter === 'all' ? transactions : transactions.filter((t) => t.type === filter);
  const isPaymentForm = mode === 'payment';

  return (
    <Sheet open onClose={close} title={customer?.name ?? 'Customer'}>
      {loadError ? (
        <div role="alert" className="flex flex-col items-start gap-2 rounded-[14px] border border-low px-3 py-2">
          <p className="text-[15px] font-medium text-low">
            This customer could not load. Check the connection and try again.
          </p>
          <Button variant="secondary" onClick={() => retry(true)}>
            Try again
          </Button>
        </div>
      ) : !customer ? (
        <p className="py-6 text-center text-[16px] text-ink-soft">Loading customer...</p>
      ) : (
        <>
          {(customer.phone || customer.notes) && (
            <p className="-mt-2 mb-4 min-w-0 break-words text-[15px] text-ink-soft">
              {customer.phone}
              {customer.notes ? ` · ${customer.notes}` : ''}
            </p>
          )}

          <div className="flex flex-wrap items-baseline justify-between gap-x-3 rounded-[16px] bg-sky px-4 py-3">
            <span className="text-[16px] font-bold text-ink-soft">Current balance</span>
            <span data-testid="current-balance" className="min-w-0 text-right text-ink">
              <MoneyText amount={balance} size="xl" />
            </span>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <div className="min-w-0 rounded-[16px] border border-line px-3 py-2.5">
              <span className="block text-[15px] text-ink-soft">Total credit</span>
              <span data-testid="total-credit" className="block text-ink">
                <MoneyText amount={totalCredit(transactions)} size="md" />
              </span>
            </div>
            <div className="min-w-0 rounded-[16px] border border-line px-3 py-2.5">
              <span className="block text-[15px] text-ink-soft">Total paid</span>
              <span data-testid="total-paid" className="block text-ink">
                <MoneyText amount={totalPaid(transactions)} size="md" />
              </span>
            </div>
          </div>

          {notice && (
            <p role="status" className="mt-4 rounded-[14px] border border-sky-deep bg-sky px-3 py-2 text-[15px] font-medium text-ink">
              {notice}
            </p>
          )}
          {error && (
            <p role="alert" className="mt-4 rounded-[14px] border border-low px-3 py-2 text-[15px] font-medium text-low">
              {error}
            </p>
          )}

          <div className="mt-4">
            {mode === 'none' && (
              <div className="space-y-2">
                <Button full onClick={() => openMode('payment')} className="text-[17px]">
                  Record payment
                </Button>
                <Button full variant="secondary" onClick={() => openMode('credit')}>
                  Add credit entry
                </Button>
                <Button full variant="quiet" onClick={() => openMode('edit')}>
                  Edit details
                </Button>
              </div>
            )}

            {(mode === 'payment' || mode === 'credit') && (
              <form onSubmit={askConfirm} className="space-y-4 rounded-[16px] border border-line p-4">
                <h3 className="text-[17px] font-bold text-ink">{isPaymentForm ? 'Record payment' : 'Add credit entry'}</h3>
                <div>
                  <label className="block">
                    <span className={labelClass}>{isPaymentForm ? 'Amount paid (GH₵)' : 'Amount (GH₵)'}</span>
                    <input
                      type="text"
                      inputMode="decimal"
                      autoFocus
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      placeholder="e.g. 50.00"
                      aria-invalid={amountProblem ? true : undefined}
                      aria-describedby={amountProblem ? hintId : undefined}
                      disabled={saving}
                      className={fieldClass}
                      style={{ fontFeatureSettings: '"tnum"' }}
                    />
                  </label>
                  {amountProblem && (
                    <p id={hintId} className="mt-1 text-[15px] font-medium text-low">
                      {amountProblem}
                    </p>
                  )}
                  {isPaymentForm && balance > 0 && (
                    <Button
                      variant="quiet"
                      onClick={() => setAmount(balance.toFixed(2))}
                      disabled={saving}
                      className="mt-1 px-2"
                    >
                      Full balance ({formatCedi(balance)})
                    </Button>
                  )}
                </div>
                <label className="block">
                  <span className={labelClass}>{isPaymentForm ? 'Note (optional)' : 'What they took (optional)'}</span>
                  <input
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder={isPaymentForm ? 'e.g. Paid at the counter' : 'e.g. Brake pads and oil filter'}
                    disabled={saving}
                    className={fieldClass}
                  />
                </label>
                <div className="flex gap-2">
                  <Button variant="secondary" onClick={() => openMode('none')} disabled={saving} className="flex-1">
                    Cancel
                  </Button>
                  <Button type="submit" disabled={!canSave || confirming} busy={saving} className="flex-1">
                    {isPaymentForm ? 'Save payment' : 'Save credit entry'}
                  </Button>
                </div>
              </form>
            )}

            {mode === 'edit' && (
              <CustomerForm
                customer={customer}
                onSaved={(saved) => {
                  setCustomer(saved);
                  setMode('none');
                  setNotice('Details saved.');
                }}
                onCancel={() => openMode('none')}
              />
            )}
          </div>

          <section className="mt-6">
            <h3 id={historyId} className="text-[17px] font-bold text-ink">
              History
            </h3>
            <div className="my-3 flex flex-wrap gap-2" role="group" aria-label="Show">
              {FILTERS.map((f) => (
                <Chip key={f.id} selected={filter === f.id} onClick={() => setFilter(f.id)}>
                  {f.label}
                </Chip>
              ))}
            </div>
            {historyError ? (
              <div className="flex flex-col items-start gap-2">
                <p className="text-[15px] text-low">History could not load. Check the connection and try again.</p>
                <Button variant="secondary" onClick={() => retry(false)}>
                  Try again
                </Button>
              </div>
            ) : historyLoading ? (
              <p className="text-[15px] text-ink-soft">Loading history...</p>
            ) : visible.length === 0 ? (
              <p className="text-[15px] text-ink-soft">{FILTERS.find((f) => f.id === filter)?.empty}</p>
            ) : (
              <ul aria-labelledby={historyId}>
                {visible.map((tx) => (
                  <HistoryRow key={tx.id} tx={tx} />
                ))}
              </ul>
            )}
          </section>
        </>
      )}

      <div className="mt-5">
        <Button variant="secondary" full onClick={close} disabled={saving}>
          Close
        </Button>
      </div>

      <ConfirmAmountModal
        isOpen={confirming}
        amount={confirmAmount ?? 0}
        title="Is this amount correct?"
        description={
          customer
            ? mode === 'payment'
              ? `Cash payment from ${customer.name}`
              : `Credit entry for ${customer.name}`
            : undefined
        }
        onConfirm={save}
        onCancel={() => {
          if (!inFlight.current) setConfirmAmount(null);
        }}
        isLoading={saving}
      />
    </Sheet>
  );
}
