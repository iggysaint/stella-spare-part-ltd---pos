import { useCallback, useRef, useState } from 'react';
import type { Sale } from '../../types';
import { salesService, type CreateSaleInput } from '../../services/salesService';
import { isConnectionError, saveErrorMessage, UNCONFIRMED_SALE_MESSAGE } from '../../ui/errors';

/**
 * Turns a createSale failure into text that says what went wrong:
 * connection problems get the "couldn't confirm" message (the sale may have
 * been committed), anything else with a message (validation, stock) is shown
 * after "The sale wasn't saved. ".
 */
export function saleErrorMessage(err: unknown): string {
  return saveErrorMessage(err, "The sale wasn't saved. ", UNCONFIRMED_SALE_MESSAGE);
}

/**
 * Saves a sale at most once at a time. The ref guard blocks a second call
 * even before React re-renders with `saving = true`.
 *
 * `unconfirmed` is true after a connection failure: the server may already
 * have saved the sale, so the user should check Today before retrying.
 * `onUnconfirmed` runs then too, so the caller can reload stock.
 */
export function useCheckout(onUnconfirmed?: () => void): {
  saving: boolean;
  error: string | null;
  unconfirmed: boolean;
  save(input: CreateSaleInput): Promise<Sale | null>;
} {
  const inFlight = useRef(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [unconfirmed, setUnconfirmed] = useState(false);
  const onUnconfirmedRef = useRef(onUnconfirmed);
  onUnconfirmedRef.current = onUnconfirmed;

  const save = useCallback(async (input: CreateSaleInput): Promise<Sale | null> => {
    if (inFlight.current) return null;
    inFlight.current = true;
    setSaving(true);
    setError(null);
    setUnconfirmed(false);
    try {
      return await salesService.createSale(input);
    } catch (err) {
      console.error('Sale save failed:', err);
      setError(saleErrorMessage(err));
      if (isConnectionError(err)) {
        setUnconfirmed(true);
        onUnconfirmedRef.current?.();
      }
      return null;
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  }, []);

  return { saving, error, unconfirmed, save };
}
