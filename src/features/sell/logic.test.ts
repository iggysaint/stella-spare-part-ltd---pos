import { describe, it, expect } from 'vitest';
import type { Product } from '../../types';
import { matchesVan, vanLabel } from './vehicles';
import { quickCashAmounts } from './quickCash';
import { saleReducer, saleTotal, toCartItems, type SaleLine } from './saleState';

function makeProduct(overrides: Partial<Product> = {}): Product {
  return {
    id: 'p1',
    name: 'Brake pad',
    category: 'Brakes',
    selling_price: 45,
    cost_price: 20,
    stock_quantity: 10,
    low_stock_threshold: 2,
    compatible_vehicles: [],
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    ...overrides,
  };
}

describe('van matching', () => {
  it('sprinter chip matches "Mercedes-Benz Sprinter / Toyota HiAce"', () => {
    expect(matchesVan(['Mercedes-Benz Sprinter / Toyota HiAce'], 'sprinter')).toBe(true);
  });

  it('grace chip matches "Hyundai Grace/H100"', () => {
    expect(matchesVan(['Hyundai Grace/H100'], 'grace')).toBe(true);
  });

  it('universal part matches every van', () => {
    const filters = ['all', 'sprinter', 'hiace', 'grace', 'urvan'] as const;
    for (const f of filters) {
      expect(matchesVan(['General / Universal'], f)).toBe(true);
    }
  });

  it('hiace chip does not match a Sprinter-only part', () => {
    expect(matchesVan(['Mercedes-Benz Sprinter'], 'hiace')).toBe(false);
  });

  it('vanLabel shortens names', () => {
    expect(vanLabel(['Mercedes-Benz Sprinter / Toyota HiAce'])).toBe('Sprinter / HiAce');
  });
});

describe('quick cash', () => {
  it('quickCashAmounts(405) returns [405, 450, 500]', () => {
    expect(quickCashAmounts(405)).toEqual([405, 450, 500]);
  });

  it('quickCashAmounts(400) returns [400, 500]', () => {
    expect(quickCashAmounts(400)).toEqual([400, 500]);
  });
});

describe('sale state', () => {
  it('caps quantity at stock', () => {
    const product = makeProduct({ stock_quantity: 2 });
    let state: SaleLine[] = [];
    state = saleReducer(state, { type: 'add', product });
    state = saleReducer(state, { type: 'add', product });
    state = saleReducer(state, { type: 'add', product });
    expect(state).toHaveLength(1);
    expect(state[0].quantity).toBe(2);
  });

  it('cannot add out-of-stock part', () => {
    const product = makeProduct({ stock_quantity: 0 });
    const state: SaleLine[] = [];
    expect(saleReducer(state, { type: 'add', product })).toEqual([]);
  });

  it('set 0 removes line', () => {
    const product = makeProduct({ stock_quantity: 5 });
    const state: SaleLine[] = [{ product, quantity: 3 }];
    expect(saleReducer(state, { type: 'set', productId: 'p1', quantity: 0 })).toEqual([]);
  });

  it('set clamps quantity to [0, stock]', () => {
    const product = makeProduct({ stock_quantity: 5 });
    const state: SaleLine[] = [{ product, quantity: 1 }];
    expect(saleReducer(state, { type: 'set', productId: 'p1', quantity: 99 })[0].quantity).toBe(5);
  });

  it('set NaN removes the line', () => {
    const product = makeProduct({ stock_quantity: 5 });
    const state: SaleLine[] = [{ product, quantity: 3 }];
    expect(saleReducer(state, { type: 'set', productId: 'p1', quantity: NaN })).toEqual([]);
  });

  it('set 2.5 becomes 2', () => {
    const product = makeProduct({ stock_quantity: 5 });
    const state: SaleLine[] = [{ product, quantity: 1 }];
    expect(saleReducer(state, { type: 'set', productId: 'p1', quantity: 2.5 })[0].quantity).toBe(2);
  });

  it('set on negative stock removes the line', () => {
    const product = makeProduct({ stock_quantity: -3 });
    const state: SaleLine[] = [{ product, quantity: 1 }];
    expect(saleReducer(state, { type: 'set', productId: 'p1', quantity: 2 })).toEqual([]);
  });

  it('sync updates the price of a line', () => {
    const state: SaleLine[] = [
      { product: makeProduct({ selling_price: 180 }), quantity: 2 },
      { product: makeProduct({ id: 'other', selling_price: 45 }), quantity: 1 },
    ];
    const next = saleReducer(state, { type: 'sync', products: [makeProduct({ selling_price: 200 })] });
    expect(next[0].product.selling_price).toBe(200);
    expect(next[0].quantity).toBe(2);
    // Not in the (possibly filtered) list: left alone.
    expect(next[1]).toBe(state[1]);
    expect(toCartItems(next)[0].unit_price).toBe(200);
  });

  it('sync clamps quantity to new stock and drops at 0', () => {
    const state: SaleLine[] = [
      { product: makeProduct({ id: 'a', stock_quantity: 10 }), quantity: 5 },
      { product: makeProduct({ id: 'b', stock_quantity: 10 }), quantity: 3 },
    ];
    const next = saleReducer(state, {
      type: 'sync',
      products: [makeProduct({ id: 'a', stock_quantity: 2 }), makeProduct({ id: 'b', stock_quantity: 0 })],
    });
    expect(next).toHaveLength(1);
    expect(next[0].product.id).toBe('a');
    expect(next[0].quantity).toBe(2);
  });

  it('add refreshes the stored product', () => {
    let state: SaleLine[] = [{ product: makeProduct({ selling_price: 180 }), quantity: 1 }];
    state = saleReducer(state, { type: 'add', product: makeProduct({ selling_price: 200 }) });
    expect(state).toHaveLength(1);
    expect(state[0].quantity).toBe(2);
    expect(state[0].product.selling_price).toBe(200);
  });

  it('clear empties the sale', () => {
    const product = makeProduct();
    expect(saleReducer([{ product, quantity: 2 }], { type: 'clear' })).toEqual([]);
  });

  it('saleTotal for 2x180 + 1x45 is 405', () => {
    const lines: SaleLine[] = [
      { product: makeProduct({ id: 'a', selling_price: 180 }), quantity: 2 },
      { product: makeProduct({ id: 'b', selling_price: 45 }), quantity: 1 },
    ];
    expect(saleTotal(lines)).toBe(405);
  });

  it('toCartItems maps unit and line totals', () => {
    const product = makeProduct({ selling_price: 180 });
    expect(toCartItems([{ product, quantity: 2 }])).toEqual([
      { product, quantity: 2, unit_price: 180, total_price: 360 },
    ]);
  });
});
