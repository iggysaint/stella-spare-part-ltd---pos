import { useState } from 'react';
import type { Sale } from '../../types';
import { receiptService } from '../../services/receiptService';
import { formatCedi } from '../../utils/currency';
import { Button, MoneyText } from '../../ui';

export function SaleDone({
  sale,
  onNewSale,
  onViewSale,
}: {
  sale: Sale;
  onNewSale(): void;
  onViewSale(): void;
}) {
  const [printing, setPrinting] = useState(false);

  const print = async () => {
    if (printing) return;
    setPrinting(true);
    try {
      await receiptService.printReceipt(sale);
    } finally {
      setPrinting(false);
    }
  };

  const tnum = { fontFeatureSettings: '"tnum"' };

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-[16px] bg-sky px-4 py-4 text-center text-ink">
        <p className="text-[16px] font-bold text-ink-soft">
          {sale.payment_method === 'CASH' ? 'Paid cash' : 'On credit'}
          {sale.receipt_number ? ` · Receipt ${sale.receipt_number}` : ''}
        </p>
        <p className="mt-1">
          <MoneyText amount={sale.total_amount} size="xl" />
        </p>
      </div>

      {sale.payment_method === 'CASH' ? (
        <p className="text-[18px] font-bold text-ink" style={tnum}>
          Change: {formatCedi(sale.change_given)}
        </p>
      ) : (
        <div className="space-y-1 text-[16px] text-ink" style={tnum}>
          {sale.customer_name && <p className="font-bold">{sale.customer_name}</p>}
          <p>Paid now: {formatCedi(sale.amount_paid_now)}</p>
          <p>Owes: {formatCedi(sale.outstanding_credit)}</p>
        </div>
      )}

      <div className="grid gap-2">
        <Button variant="secondary" full busy={printing} onClick={print}>
          Print receipt
        </Button>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="quiet" onClick={onViewSale}>
            View sale
          </Button>
          <Button variant="primary" onClick={onNewSale} className="text-[17px] font-extrabold">
            New sale
          </Button>
        </div>
      </div>
    </div>
  );
}
