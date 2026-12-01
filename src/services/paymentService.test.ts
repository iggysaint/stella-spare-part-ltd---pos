import { describe, it, expect, vi, beforeEach } from 'vitest';

const calls: Array<[string, unknown[]]> = [];
let result: { data: unknown; error: unknown } = { data: [], error: null };
let queue: Array<{ data: unknown; error: unknown }> = [];

vi.mock('./supabaseClient', () => {
  const chain: any = {};
  for (const m of ['from', 'select', 'eq', 'gte', 'lt', 'order', 'range']) {
    chain[m] = (...args: unknown[]) => {
      calls.push([m, args]);
      return chain;
    };
  }
  chain.then = (resolve: (v: unknown) => unknown, reject: (e: unknown) => unknown) =>
    Promise.resolve(queue.length ? queue.shift()! : result).then(resolve, reject);
  return { supabase: chain };
});
vi.mock('./customerService', () => ({ customerService: {} }));

import { paymentService } from './paymentService';

describe('getPaymentsBetween', () => {
  beforeEach(() => {
    calls.length = 0;
    queue = [];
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

  it('pages oldest first so a new payment cannot shift a row into the next page', async () => {
    await paymentService.getPaymentsBetween(new Date(0), new Date());
    const orders = calls.filter(([m]) => m === 'order').map(([, a]) => a);
    expect(orders).toEqual([
      ['created_at', { ascending: true }],
      ['id', { ascending: true }],
    ]);
  });

  it('keeps sale_id undefined when the view does not return it', async () => {
    result = {
      data: [
        {
          id: 't1', customer_id: 'c1', type: 'PAYMENT', amount: '10', balance_after: '0',
          payment_method: 'CASH', reference: null, notes: null, created_at: '2026-12-01T10:00:00Z',
        },
      ],
      error: null,
    };
    const rows = await paymentService.getPaymentsBetween(new Date(0), new Date());
    expect(rows[0].sale_id).toBeUndefined();
    expect('sale_id' in rows[0]).toBe(true);
  });

  it('drops a row repeated across pages', async () => {
    const row = (i: number) => ({
      id: `t${i}`, customer_id: 'c1', sale_id: null, type: 'PAYMENT', amount: 1,
      balance_after: 0, payment_method: 'CASH', reference: null, notes: null,
      created_at: '2026-12-01T10:00:00Z',
    });
    queue = [
      { data: Array.from({ length: 1000 }, (_, i) => row(i)), error: null },
      { data: [row(999), row(1000)], error: null },
    ];
    const rows = await paymentService.getPaymentsBetween(new Date(0), new Date());
    expect(rows.map((r) => r.id).filter((id) => id === 't999')).toHaveLength(1);
    expect(rows).toHaveLength(1001);
  });

  it('throws when the query fails', async () => {
    result = { data: null, error: new Error('boom') };
    await expect(paymentService.getPaymentsBetween(new Date(), new Date())).rejects.toThrow('boom');
  });

  it('pages until a short page', async () => {
    const row = (i: number) => ({
      id: `t${i}`, customer_id: 'c1', sale_id: null, type: 'PAYMENT', amount: 1,
      balance_after: 0, payment_method: 'CASH', reference: null, notes: null,
      created_at: '2026-12-01T10:00:00Z',
    });
    queue = [
      { data: Array.from({ length: 1000 }, (_, i) => row(i)), error: null },
      { data: [row(1000), row(1001), row(1002)], error: null },
    ];
    const rows = await paymentService.getPaymentsBetween(new Date(0), new Date());
    expect(rows).toHaveLength(1003);
    const ranges = calls.filter(([m]) => m === 'range').map(([, a]) => a);
    expect(ranges).toEqual([[0, 999], [1000, 1999]]);
  });
});
