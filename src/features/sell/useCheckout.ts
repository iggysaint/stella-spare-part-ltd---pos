import { useCallback, useRef, useState } from 'react';
import type { Sale } from '../../types';
import { salesService, type CreateSaleInput } from '../../services/salesService';

export const SAVE_SALE_ERROR = "The sale wasn't saved. Check the internet connection and try again.";

const CONNECTION_PATTERN = /fetch|network|timeout/i;

/**
 * Turns a createSale failure into text that says what went wrong:
 * connection problems get the internet message, anything else with a
 * message (validation, stock) is shown after "The sale wasn't saved. ".
 */
export function saleErrorMessage(err: unknown): string {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return SAVE_SALE_ERROR;
  if (err instanceof TypeError) return SAVE_SALE_ERROR;
  const message =
    err && typeof err === 'object' && 'message' in err && typeof err.message === 'string'
      ? err.message.trim()
      : '';
  if (!message || CONNECTION_PATTERN.test(message)) return SAVE_SALE_ERROR;
  return `The sale wasn't saved. ${message}`;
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
