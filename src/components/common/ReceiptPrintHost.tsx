import { useEffect, useState } from 'react';
import { createPortal, flushSync } from 'react-dom';
import {
  PRINT_RECEIPT_EVENT,
  type FormattedReceiptData,
  type PrintReceiptDetail,
} from '../../services/receiptService';
import { ThermalReceipt } from './ThermalReceipt';

/**
 * Hidden thermal receipt for browser print. Portaled to <body>, outside #root,
 * because the print CSS hides everything in #root except .print-container.
 * Renders synchronously (flushSync) when a print is requested so the receipt is in
 * the DOM before receiptService calls window.print() in the same tap.
 */
export function ReceiptPrintHost() {
  const [receipt, setReceipt] = useState<FormattedReceiptData | null>(null);

  useEffect(() => {
    const onPrint = (e: Event) => {
      const next = (e as CustomEvent<PrintReceiptDetail>).detail?.receipt;
      if (next) flushSync(() => setReceipt(next));
    };
    window.addEventListener(PRINT_RECEIPT_EVENT, onPrint);
    return () => window.removeEventListener(PRINT_RECEIPT_EVENT, onPrint);
  }, []);

  if (!receipt) return null;
  return createPortal(
    <div className="print-container print-only hidden">
      <ThermalReceipt receipt={receipt} />
    </div>,
    document.body,
  );
}
