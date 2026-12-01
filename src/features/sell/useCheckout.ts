import { useCallback, useRef, useState } from 'react';
import type { Sale } from '../../types';
import { salesService, type CreateSaleInput } from '../../services/salesService';
import { saveErrorMessage } from '../../ui/errors';

export const SAVE_SALE_ERROR = "The sale wasn't saved. Check the internet connection and try again.";

/**
 * Turns a createSale failure into text that says what went wrong:
 * connection problems get the internet message, anything else with a
 * message (validation, stock) is shown after "The sale wasn't saved. ".
 */
export function saleErrorMessage(err: unknown): string {
  return saveErrorMessage(err, "The sale wasn't saved. ", SAVE_SALE_ERROR);
}

/**
 * Saves a sale at most once at a time. The ref guard blocks a second call
 * even before React re-renders with `saving = true`.
 */
export function useCheckout(): {
  saving: boolean;
  error: string | null;
  save(input: CreateSaleInput): Promise<Sale | null>;
} {
  const inFlight = useRef(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = useCallback(async (input: CreateSaleInput): Promise<Sale | null> => {
    if (inFlight.current) return null;
    inFlight.current = true;
    setSaving(true);
    setError(null);
    try {
      return await salesService.createSale(input);
    } catch (err) {
      console.error('Sale save failed:', err);
      setError(saleErrorMessage(err));
      return null;
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  }, []);

  return { saving, error, save };
}
