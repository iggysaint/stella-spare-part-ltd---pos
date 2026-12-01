import { useRef, useState } from 'react';
import type { FormEvent } from 'react';
import type { Customer } from '../../types';
import { customerService } from '../../services/customerService';
import { Button } from '../../ui';
import { isConnectionError, saveErrorMessage, UNCONFIRMED_CUSTOMER_MESSAGE } from '../../ui/errors';

export const fieldClass =
  'min-h-[48px] w-full rounded-[14px] border border-line bg-surface px-3.5 text-[16px] text-ink placeholder:text-ink-soft';
export const labelClass = 'mb-1 block text-[15px] font-medium text-ink-soft';

const CONNECTION = 'Not saved. Check the internet connection and try again.';

/**
 * New customer (no `customer`) or edit details (with `customer`).
 * If adding a new customer fails on the connection, they may already be saved:
 * the form says so and calls `onUnconfirmed(name)` so the list can be searched.
 */
export function CustomerForm({
  customer,
  onSaved,
  onCancel,
  onUnconfirmed,
}: {
  customer?: Customer;
  onSaved(saved: Customer): void;
  onCancel(): void;
  onUnconfirmed?(name: string): void;
}) {
  const [name, setName] = useState(customer?.name ?? '');
  const [phone, setPhone] = useState(customer && customer.phone !== 'No Phone' ? customer.phone : '');
  const [notes, setNotes] = useState(customer?.notes ?? '');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const inFlight = useRef(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (inFlight.current) return;
    setError(null);
    if (!name.trim()) {
      setError('Enter the customer name');
      return;
    }
    const data = { name: name.trim(), phone: phone.trim() || 'No Phone', notes: notes.trim() };
    inFlight.current = true;
    setSaving(true);
    try {
      const saved = customer
        ? await customerService.updateCustomer(customer.id, data)
        : await customerService.addCustomer(data);
      onSaved(saved);
    } catch (err) {
      if (!customer && isConnectionError(err)) {
        setError(UNCONFIRMED_CUSTOMER_MESSAGE);
        onUnconfirmed?.(data.name);
      } else {
        setError(saveErrorMessage(err, 'Not saved. ', CONNECTION));
      }
    } finally {
      inFlight.current = false;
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
        <span className={labelClass}>Name</span>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Kwabena Boateng"
          autoFocus
          className={fieldClass}
        />
      </label>
      <label className="block">
        <span className={labelClass}>Phone</span>
        <input
          type="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="e.g. 024 456 7890"
          className={fieldClass}
        />
      </label>
      <label className="block">
        <span className={labelClass}>Notes (optional)</span>
        <textarea
          rows={2}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="e.g. Yellow Sprinter, station park 2"
          className={`${fieldClass} py-2.5`}
        />
      </label>
      <div className="flex gap-2">
        <Button variant="secondary" onClick={onCancel} disabled={saving} className="flex-1">
          Cancel
        </Button>
        <Button type="submit" busy={saving} className="flex-1">
          Save customer
        </Button>
      </div>
    </form>
  );
}
