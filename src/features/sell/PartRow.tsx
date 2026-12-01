import type { Product } from '../../types';
import { MoneyText } from '../../ui';
import { vanLabel } from './vehicles';

export function PartRow({ product, count, onAdd }: { product: Product; count: number; onAdd(): void }) {
  const out = product.stock_quantity <= 0;
  const low = !out && product.stock_quantity <= product.low_stock_threshold;
  return (
    <li className={`flex items-center gap-3 border-b border-line py-3 ${out ? 'opacity-50' : ''}`}>
      <div className="min-w-0 flex-1">
        <p className="break-words text-[16px] font-bold text-ink">{product.name}</p>
        <p className="break-words text-[14px] text-ink-soft">
          {vanLabel(product.compatible_vehicles)} ·{' '}
          {out ? (
            <span className="font-bold text-low">Out of stock</span>
          ) : (
            <span className={low ? 'font-bold text-low' : ''}>{product.stock_quantity} left</span>
          )}
        </p>
      </div>
      <span className="shrink-0 whitespace-nowrap text-ink">
        <MoneyText amount={product.selling_price} size="md" />
      </span>
      <button
        type="button"
        aria-disabled={out || undefined}
        aria-label={`Add ${product.name}`}
        onClick={() => {
          if (!out) onAdd();
        }}
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] text-[20px] font-extrabold ${
          count > 0 ? 'bg-action text-surface' : 'bg-sky text-action'
        }`}
      >
        {count > 0 ? count : '+'}
      </button>
    </li>
  );
}
