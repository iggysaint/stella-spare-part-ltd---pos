import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { fireEvent, render, screen, cleanup } from '@testing-library/react';
import type { Sale } from '../../types';

const getSales = vi.fn();
vi.mock('../../services/supabaseClient', () => ({ supabase: {} }));
vi.mock('../../services/salesService', () => ({
  salesService: {
    getSales: (...a: unknown[]) => getSales(...a),
    getSaleById: vi.fn(() => Promise.resolve(null)),
  },
}));

import { ReceiptPrintHost } from './ReceiptPrintHost';
import { SaleDone } from '../../features/sell/SaleDone';
import { PastSales } from '../../features/today/PastSales';
import { receiptService } from '../../services/receiptService';

const sale: Sale = {
  id: 's9',
  receipt_number: 'R-0909',
  customer_id: null,
  customer_name: null,
  total_amount: 135,
  discount_amount: 0,
  payment_method: 'CASH',
  amount_received: 200,
  amount_paid_now: 0,
  change_given: 65,
  outstanding_credit: 0,
  created_at: '2026-12-01T10:00:00Z',
  items: [
    { id: 'i1', sale_id: 's9', product_id: 'p1', product_name: 'Brake pad', quantity: 1, unit_price: 135, total_price: 135 },
  ],
};

let printSpy: ReturnType<typeof vi.fn>;
let seenAtPrint: string[];

beforeEach(() => {
  seenAtPrint = [];
  printSpy = vi.fn(() => {
    seenAtPrint.push(document.body.querySelector('.print-container')?.textContent ?? '');
  });
  window.print = printSpy as unknown as typeof window.print;
  getSales.mockResolvedValue([sale]);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('print receipt (iPhone needs window.print inside the tap)', () => {
  it('print calls window.print synchronously with the receipt already rendered (SaleDone)', () => {
    vi.useFakeTimers();
    render(
      <>
        <SaleDone sale={sale} onNewSale={() => {}} onViewSale={() => {}} />
        <ReceiptPrintHost />
      </>,
    );
    fireEvent.click(screen.getByRole('button', { name: /Print receipt/ }));
    // No timers advanced: print must already have happened inside the click.
    expect(printSpy).toHaveBeenCalledTimes(1);
    expect(seenAtPrint[0]).toContain('R-0909');
    const container = document.body.querySelector('.print-container')!;
    expect(container.parentElement).toBe(document.body);
    expect(container).toHaveClass('print-only');
    expect(container).toHaveClass('hidden');
  });

  it('print calls window.print synchronously with the receipt already rendered (PastSales row)', async () => {
    render(
      <>
        <PastSales period="today" />
        <ReceiptPrintHost />
      </>,
    );
    const button = await screen.findByRole('button', { name: 'Print receipt R-0909' });
    vi.useFakeTimers();
    fireEvent.click(button);
    expect(printSpy).toHaveBeenCalledTimes(1);
    expect(seenAtPrint[0]).toContain('R-0909');
  });

  it('uses loaded shop settings, falling back to defaults when none are loaded', () => {
    render(<ReceiptPrintHost />);
    receiptService.setShopSettings(null);
    expect(receiptService.printReceipt(sale)).toBe(true);
    expect(seenAtPrint[0]).toContain('Stella Spare Part Ltd');

    receiptService.setShopSettings({
      shop_name: 'Other Shop',
      phone_number: '0200000000',
      address: 'Kumasi',
      receipt_footer: 'Bye',
      receipt_paper_size: '58mm',
      currency_symbol: 'GH₵',
    });
    receiptService.printReceipt(sale);
    expect(seenAtPrint[1]).toContain('Other Shop');
    receiptService.setShopSettings(null);
  });

  it('returns false when window.print throws', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    window.print = (() => {
      throw new Error('blocked');
    }) as typeof window.print;
    expect(receiptService.printReceipt(sale)).toBe(false);
  });
});
