import { describe, it, expect, vi, beforeEach } from 'vitest';

const calls: Array<[string, unknown[]]> = [];
let result: { data: unknown; error: unknown } = { data: [], error: null };

vi.mock('./supabaseClient', () => {
  const chain: any = {};
  for (const m of ['from', 'select', 'eq', 'gte', 'lt', 'order']) {
    chain[m] = (...args: unknown[]) => {
      calls.push([m, args]);
      return chain;
    };
  }
  chain.then = (resolve: (v: unknown) => unknown, reject: (e: unknown) => unknown) =>
    Promise.resolve(result).then(resolve, reject);
  return { supabase: chain };
});
vi.mock('./customerService', () => ({ customerService: {} }));

import { paymentService } from './paymentService';

describe('getPaymentsBetween', () => {
  beforeEach(() => {
    calls.length = 0;
    result = { data: [], error: null };
  });

  it('filters PAYMENT type and date range', async () => {
    const start = new Date('2026-12-01T00:00:00Z');
    const end = new Date('2026-12-02T00:00:00Z');
    result = {
      data: [
        {
          id: 't1', customer_id: 'c1', sale_id: null, type: 'PAYMENT', amount: '100.50',
          balance_after: '20', payment_method: 'CASH', reference: 'r', notes: null,
          created_at: '2026-12-01T10:00:00Z',
        },
      ],
      error: null,
    };
    const rows = await paymentService.getPaymentsBetween(start, end);
    expect(calls).toContainEqual(['from', ['credit_transactions_view']]);
    expect(calls).toContainEqual(['eq', ['type', 'PAYMENT']]);
    expect(calls).toContainEqual(['gte', ['created_at', start.toISOString()]]);
    expect(calls).toContainEqual(['lt', ['created_at', end.toISOString()]]);
    expect(rows[0]).toMatchObject({ id: 't1', sale_id: null, amount: 100.5, balance_after: 20 });
  });

  it('throws when the query fails', async () => {
    result = { data: null, error: new Error('boom') };
    await expect(paymentService.getPaymentsBetween(new Date(), new Date())).rejects.toThrow('boom');
  });
});
