import { useState } from 'react';
import type { FormEvent } from 'react';
import type { Product, ProductCategory } from '../../types';
import { productService } from '../../services/productService';
import { roundMoney } from '../../utils/currency';
import { AMOUNT_HINT, parseAmountInput } from '../../ui/money';

const WHOLE_NUMBER = /^\d+$/;
import { Button } from '../../ui';

export const PART_CATEGORIES: ProductCategory[] = [
  'Brakes',
  'Engine',
  'Suspension',
  'Cooling',
  'Electrical',
  'Transmission',
  'Fuel',
  'Body/Van',
];

const DEFAULT_VEHICLE = 'Mercedes-Benz Sprinter / Toyota HiAce';

const fieldClass =
  'min-h-[48px] w-full rounded-[14px] border border-line bg-surface px-3.5 text-[16px] text-ink placeholder:text-ink-soft';
const labelClass = 'mb-1 block text-[15px] font-medium text-ink-soft';

export function PartForm({
  part,
  onSaved,
  onCancel,
}: {
  part?: Product;
  onSaved(): void;
  onCancel(): void;
}) {
  const [name, setName] = useState(part?.name ?? '');
  const [price, setPrice] = useState(part ? String(part.selling_price) : '');
  const [stock, setStock] = useState(part ? String(part.stock_quantity) : '10');
  const [category, setCategory] = useState<ProductCategory>(part?.category ?? 'Brakes');
  const [vehicle, setVehicle] = useState(
    part ? part.compatible_vehicles?.join(' / ') || 'General / Universal' : DEFAULT_VEHICLE,
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setError(null);

    if (!name.trim()) {
      setError('Please type the part name');
      return;
    }
    // Strict: "1,250" or "12,50" must not be read as a different price.
    const sPrice = parseAmountInput(price);
    if (sPrice === null) {
      setError(AMOUNT_HINT);
      return;
    }
    // Whole parts only: "2.5" or "10 pcs" is refused, not cut down to 2 or 10.
    const stockText = stock.trim();
    if (!WHOLE_NUMBER.test(stockText)) {
      setError('Enter the stock as a whole number, like 10');
      return;
    }
    const stockQty = Number(stockText);

    setSaving(true);
    try {
      if (part) {
        await productService.updateProduct(part.id, {
          name: name.trim(),
          category,
          selling_price: sPrice,
          stock_quantity: stockQty,
          compatible_vehicles: vehicle ? [vehicle] : ['General / Universal'],
        });
      } else {
        await productService.addProduct({
          name: name.trim(),
          category,
          selling_price: sPrice,
          cost_price: roundMoney(sPrice * 0.75),
          stock_quantity: stockQty,
          low_stock_threshold: 4,
          compatible_vehicles: vehicle ? [vehicle] : ['General / Universal'],
          image_url: null,
        });
      }
      onSaved();
    } catch {
      setError('Could not save the part. Please try again.');
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      {error && (
        <p role="alert" className="rounded-[14px] border border-low px-3 py-2 text-[15px] font-medium text-low">
          {error}
        </p>
      )}
      <label className="block">
        <span className={labelClass}>Part name</span>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Brake pad (front)"
          autoFocus
          className={fieldClass}
        />
      </label>
      <label className="block">
        <span className={labelClass}>Selling price (GH₵)</span>
        <input
          type="text"
          inputMode="decimal"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          placeholder="e.g. 250.00"
          className={fieldClass}
        />
      </label>
      <label className="block">
        <span className={labelClass}>In stock</span>
        <input
          type="text"
          inputMode="numeric"
          value={stock}
          onChange={(e) => setStock(e.target.value)}
          placeholder="e.g. 10"
          className={fieldClass}
        />
      </label>
      <label className="block">
        <span className={labelClass}>Category</span>
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value as ProductCategory)}
          className={fieldClass}
        >
          {PART_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </label>
      <label className="block">
        <span className={labelClass}>Vehicle (van)</span>
        <input
          type="text"
          value={vehicle}
          onChange={(e) => setVehicle(e.target.value)}
          placeholder="e.g. Mercedes-Benz Sprinter / Toyota HiAce"
          className={fieldClass}
        />
      </label>
      <div className="flex gap-2 pt-1">
        <Button variant="secondary" onClick={onCancel} className="flex-1">
          Cancel
        </Button>
        <Button type="submit" busy={saving} className="flex-1">
          Save part
        </Button>
      </div>
    </form>
  );
}
