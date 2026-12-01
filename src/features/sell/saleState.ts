import type { CartItem, Product } from '../../types';
import { roundMoney } from '../../utils/currency';

export type SaleLine = { product: Product; quantity: number };

export type SaleAction =
  | { type: 'add'; product: Product }
  | { type: 'set'; productId: string; quantity: number }
  | { type: 'clear' }
  /** Replace line snapshots with fresh product rows (price, stock). Lines not in `products` are left alone. */
  | { type: 'sync'; products: Product[] };

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

export function saleReducer(state: SaleLine[], action: SaleAction): SaleLine[] {
  switch (action.type) {
    case 'add': {
      const stock = action.product.stock_quantity;
      if (stock <= 0) return state;
      const existing = state.find((l) => l.product.id === action.product.id);
      if (!existing) {
        return [...state, { product: action.product, quantity: 1 }];
      }
      // Keep the incoming product: it is the freshest price and stock we have.
      const quantity = Math.min(existing.quantity + 1, stock);
      return state.map((l) => (l === existing ? { product: action.product, quantity } : l));
    }
    case 'set': {
      const line = state.find((l) => l.product.id === action.productId);
      if (!line) return state;
      // Whole units only; NaN or infinite input becomes 0 and removes the line.
      const whole = Number.isFinite(action.quantity) ? Math.floor(action.quantity) : 0;
      const quantity = clamp(whole, 0, Math.max(0, line.product.stock_quantity));
      if (quantity === 0) return state.filter((l) => l !== line);
      return state.map((l) => (l === line ? { ...l, quantity } : l));
    }
    case 'clear':
      return [];
    case 'sync': {
      const fresh = new Map(action.products.map((p) => [p.id, p]));
      let changed = false;
      const next: SaleLine[] = [];
      for (const line of state) {
        const product = fresh.get(line.product.id);
        if (!product) {
          next.push(line);
          continue;
        }
        changed = true;
        const quantity = Math.min(line.quantity, Math.max(0, product.stock_quantity));
        if (quantity > 0) next.push({ product, quantity });
      }
      return changed ? next : state;
    }
  }
}

export function saleTotal(lines: SaleLine[]): number {
  return roundMoney(lines.reduce((sum, l) => sum + l.product.selling_price * l.quantity, 0));
}

export function toCartItems(lines: SaleLine[]): CartItem[] {
  return lines.map((l) => ({
    product: l.product,
    quantity: l.quantity,
    unit_price: l.product.selling_price,
    total_price: roundMoney(l.product.selling_price * l.quantity),
  }));
}
