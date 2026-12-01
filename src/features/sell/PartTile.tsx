import type { Product } from '../../types';
import { MoneyText } from '../../ui';
import { vanLabel } from './vehicles';

export function PartTile({ product, count, onAdd }: { product: Product; count: number; onAdd(): void }) {
  const out = product.stock_quantity <= 0;
  const low = !out && product.stock_quantity <= product.low_stock_threshold;
  return (
    <button
      type="button"
      aria-disabled={out || undefined}
      onClick={() => {
        if (!out) onAdd();
      }}
      className={`relative flex min-h-[108px] min-w-0 flex-col rounded-[16px] border-[1.5px] p-3.5 text-left ${
        count > 0 ? 'border-sky-deep bg-[#F3F8FD]' : 'border-line bg-surface'
      } ${out ? 'cursor-not-allowed opacity-50' : 'hover:bg-sky'}`}
    >
      {count > 0 && (
        <span className="absolute -right-1.5 -top-2 flex h-7 min-w-[28px] items-center justify-center rounded-full border-[3px] border-bg bg-action px-2 text-[14px] font-extrabold text-surface">
          {count}
        </span>
      )}
      <span className="break-words text-[16px] font-bold leading-tight text-ink">{product.name}</span>
      <span className="mt-0.5 break-words text-[14px] text-ink-soft">{vanLabel(product.compatible_vehicles)}</span>
      <span className="mt-auto flex items-baseline justify-between gap-2 pt-2.5">
        <span className="text-ink">
          <MoneyText amount={product.selling_price} size="md" />
        </span>
        {out ? (
          <span className="text-[13px] font-bold text-low">Out of stock</span>
        ) : (
          <span className={`text-[13px] ${low ? 'font-bold text-low' : 'text-ink-soft'}`}>
            {product.stock_quantity} left
          </span>
        )}
      </span>
    </button>
  );
}
