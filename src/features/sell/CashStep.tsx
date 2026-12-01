import { useId, useState } from 'react';
import type { Sale } from '../../types';
import { calculateChange, formatCedi, parseCediInput, roundMoney } from '../../utils/currency';
import { CheckoutSheet } from './CheckoutSheet';
import { quickCashAmounts } from './quickCash';
import { toCartItems, type SaleLine } from './saleState';
import { useCheckout } from './useCheckout';

const MONEY_INPUT = /^\d*(\.\d{0,2})?$/;

export function CashStep({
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
  const [received, setReceived] = useState(roundedTotal.toFixed(2));
  const { saving, error, unconfirmed, save } = useCheckout(onUnconfirmed);
  const inputId = useId();
  const shortId = useId();

  const amountReceived = roundMoney(parseCediInput(received));
  const short = amountReceived < roundedTotal;
  const change = calculateChange(amountReceived, roundedTotal);

  const onSave = async () => {
    const sale = await save({
      paymentMethod: 'CASH',
      amountReceived,
      items: toCartItems(lines),
      discountAmount: 0,
    });
    if (sale) onSaved(sale);
  };

  return (
    <CheckoutSheet
      title="Paid cash"
      total={roundedTotal}
      confirmDescription={`Cash received ${formatCedi(amountReceived)}, change ${formatCedi(change)}`}
      canSave={!short && lines.length > 0}
      saving={saving}
      error={error}
      unconfirmed={unconfirmed}
      onCheckToday={onCheckToday}
      onBack={onBack}
      onSave={onSave}
    >
      <div>
        <label htmlFor={inputId} className="mb-1.5 block text-[16px] font-bold text-ink">
          Amount received
        </label>
        <div className="relative">
          <span
            aria-hidden
            className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[18px] font-bold text-ink-soft"
          >
            GH₵
          </span>
          <input
            id={inputId}
            type="text"
            inputMode="decimal"
            autoComplete="off"
            autoFocus
            value={received}
            disabled={saving}
            aria-invalid={short || undefined}
            aria-describedby={short ? shortId : undefined}
            onChange={(e) => {
              if (MONEY_INPUT.test(e.target.value)) setReceived(e.target.value);
            }}
            onFocus={(e) => e.target.select()}
            className="min-h-[52px] w-full rounded-[14px] border border-line bg-surface pl-16 pr-4 text-[22px] font-bold text-ink"
            style={{ fontFeatureSettings: '"tnum"' }}
          />
        </div>
        {short && (
          <p id={shortId} className="mt-1.5 text-[15px] font-medium text-low">
            Amount received is less than the total
          </p>
        )}
      </div>

      <div role="group" aria-label="Quick cash" className="flex flex-wrap gap-2">
        {quickCashAmounts(roundedTotal).map((amount, i) => (
          <button
            key={amount}
            type="button"
            disabled={saving}
            onClick={() => setReceived(amount.toFixed(2))}
            className="min-h-[44px] rounded-[14px] border border-line bg-surface px-4 text-[16px] font-bold text-ink hover:bg-sky disabled:opacity-50"
            style={{ fontFeatureSettings: '"tnum"' }}
          >
            {i === 0 ? 'Exact' : formatCedi(amount)}
          </button>
        ))}
      </div>

      <p className="text-[22px] font-extrabold text-ink" style={{ fontFeatureSettings: '"tnum"' }}>
        Change: {formatCedi(change)}
      </p>
    </CheckoutSheet>
  );
}
