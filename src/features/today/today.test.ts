import { describe, it, expect } from 'vitest';
import type { CreditTransaction, Sale } from '../../types';
import { drawerSummary } from './drawer';
import { periodRange } from './period';

function sale(over: Partial<Sale>): Sale {
  return {
    id: 's',
    receipt_number: 'R1',
    customer_id: null,
    customer_name: null,
    total_amount: 0,
    discount_amount: 0,
    payment_method: 'CASH',
    amount_received: 0,
    amount_paid_now: 0,
    change_given: 0,
    outstanding_credit: 0,
    created_at: '2026-12-01T10:00:00Z',
    ...over,
  };
}

function payment(over: Partial<CreditTransaction>): CreditTransaction {
  return {
    id: 'p',
    customer_id: 'c1',
    sale_id: null,
    type: 'PAYMENT',
    amount: 0,
    balance_after: 0,
    payment_method: 'CASH',
    reference: null,
    notes: null,
    created_at: '2026-12-01T10:00:00Z',
    ...over,
  };
}

const sales = [
  sale({ id: 'a', payment_method: 'CASH', total_amount: 405, amount_received: 500, change_given: 95 }),
  sale({ id: 'b', payment_method: 'CREDIT', customer_id: 'c1', total_amount: 300, amount_paid_now: 50, outstanding_credit: 250 }),
];

describe('drawerSummary', () => {
  it('adds cash sales, upfront and debt payments', () => {
    const r = drawerSummary(sales, [payment({ id: 'p1', amount: 100 })]);
    expect(r).toEqual({ cashSales: 405, paidUpfront: 50, debtPayments: 100, total: 555 });
  });

  it('ignores payments linked to a sale', () => {
    const r = drawerSummary(sales, [
      payment({ id: 'p1', amount: 100 }),
      payment({ id: 'p2', amount: 50, sale_id: 'b' }),
    ]);
    expect(r.total).toBe(555);
    expect(r.debtPayments).toBe(100);
  });

  it('ignores non-PAYMENT rows and rounds money', () => {
    const r = drawerSummary(
      [sale({ total_amount: 0.1 }), sale({ id: 'x', total_amount: 0.2 })],
      [payment({ amount: 10, type: 'CREDIT_SALE' })],
    );
    expect(r.total).toBe(0.3);
  });
});

describe('drawerSummary without sale_id', () => {
  it('drawer refuses a total when sale_id is missing', () => {
    const missing = payment({ id: 'p1', amount: 100 }) as Partial<CreditTransaction>;
    delete missing.sale_id;
    expect(() => drawerSummary(sales, [missing as CreditTransaction])).toThrow(/sale_id/);
  });

  it('a non-PAYMENT row without sale_id does not matter', () => {
    const other = payment({ id: 'p1', amount: 100, type: 'CREDIT_SALE' }) as Partial<CreditTransaction>;
    delete other.sale_id;
    expect(drawerSummary(sales, [other as CreditTransaction]).total).toBe(455);
  });
});

describe('periodRange', () => {
  // Wednesday 2026-12-02 15:30 local
  const now = new Date(2026, 11, 2, 15, 30, 0);

  it('today starts at local midnight', () => {
    expect(periodRange('today', now).start).toEqual(new Date(2026, 11, 2, 0, 0, 0, 0));
  });
  it('week starts on Sunday at midnight', () => {
    expect(periodRange('week', now).start).toEqual(new Date(2026, 10, 29, 0, 0, 0, 0));
  });
  it('month starts on the 1st', () => {
    expect(periodRange('month', now).start).toEqual(new Date(2026, 11, 1, 0, 0, 0, 0));
  });
  it('all starts at the epoch', () => {
    expect(periodRange('all', now).start.getTime()).toBe(0);
  });
  it('ends after now so a just-saved payment is included', () => {
    expect(periodRange('today', now).end.getTime()).toBeGreaterThan(now.getTime());
  });
});
