import { Minus, Plus } from 'lucide-react';
import { Button, MoneyText } from '../../ui';
import { saleTotal, type SaleLine } from './saleState';

type Props = {
  lines: SaleLine[];
  onSetQuantity(id: string, q: number): void;
  onPayCash(): void;
  onPayCredit(): void;
};

const stepper =
  'flex h-11 w-11 items-center justify-center rounded-[10px] text-action hover:bg-sky disabled:opacity-40';

export function SaleSlip({ lines, onSetQuantity, onPayCash, onPayCredit }: Props) {
  const empty = lines.length === 0;
  return (
    <div className="flex min-w-0 flex-col">
      <h2 className="text-[18px] font-extrabold text-ink">This sale</h2>
      {empty ? (
        <p className="py-8 text-[16px] text-ink-soft">Tap a part to add it</p>
      ) : (
        <ul className="mt-2">
          {lines.map(({ product, quantity }) => (
            <li
              key={product.id}
              className="flex items-start justify-between gap-3 border-b-[1.5px] border-dashed border-sky-deep py-3"
            >
              <div className="min-w-0">
                <p className="break-words text-[16px] text-ink">{product.name}</p>
                <div className="mt-1 inline-flex items-center rounded-[10px] bg-surface">
                  <button
                    type="button"
                    className={stepper}
                    aria-label={`Remove one ${product.name}`}
                    onClick={() => onSetQuantity(product.id, quantity - 1)}
                  >
                    <Minus className="h-5 w-5" aria-hidden />
                  </button>
                  <span className="min-w-[24px] text-center text-[16px] font-extrabold">{quantity}</span>
                  <button
                    type="button"
                    className={stepper}
                    aria-label={`Add one ${product.name}`}
                    disabled={quantity >= product.stock_quantity}
                    onClick={() => onSetQuantity(product.id, quantity + 1)}
                  >
                    <Plus className="h-5 w-5" aria-hidden />
                  </button>
                </div>
              </div>
              <span className="whitespace-nowrap pt-2 text-ink">
                <MoneyText amount={product.selling_price * quantity} size="md" />
              </span>
            </li>
          ))}
        </ul>
      )}
      <div className="flex items-baseline justify-between gap-3 pt-4">
        <span className="text-[16px] font-bold text-ink-soft">Total</span>
        <span data-testid="sale-total" className="whitespace-nowrap text-ink">
          <MoneyText amount={saleTotal(lines)} size="xl" />
        </span>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <Button variant="primary" disabled={empty} onClick={onPayCash} className="px-2 text-[17px] font-extrabold">
          Paid cash
        </Button>
        <Button
          variant="secondary"
          disabled={empty}
          onClick={onPayCredit}
          className="border-action px-2 text-[17px] font-extrabold text-action"
        >
          On credit
        </Button>
      </div>
    </div>
  );
}
