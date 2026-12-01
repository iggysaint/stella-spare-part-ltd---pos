const CONNECTION_PATTERN = /fetch|network|timeout/i;

/**
 * Shown when saving money for a customer failed on the connection: the
 * server may already have committed it, so the user must check before retrying.
 */
export const UNCONFIRMED_SAVE_MESSAGE =
  "We couldn't confirm this was saved. Check the balance and history below before trying again.";

/**
 * Shown when saving a sale failed on the connection: create_sale may already
 * have committed, so retrying straight away could record the sale twice.
 */
export const UNCONFIRMED_SALE_MESSAGE =
  "We couldn't confirm this sale was saved. Check Past sales in Today before trying again.";

/** Same idea for a new customer: adding again blindly could make a duplicate. */
export const UNCONFIRMED_CUSTOMER_MESSAGE =
  "We couldn't confirm this customer was saved. Search for them before adding again.";

function messageOf(err: unknown): string {
  return err && typeof err === 'object' && 'message' in err && typeof err.message === 'string'
    ? err.message.trim()
    : '';
}

/**
 * True for connection-type failures: offline, a fetch TypeError, network or
 * timeout wording, or no message at all. The save may or may not have reached
 * the server.
 */
export function isConnectionError(err: unknown): boolean {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return true;
  if (err instanceof TypeError) return true;
  const message = messageOf(err);
  return !message || CONNECTION_PATTERN.test(message);
}

/**
 * Turns a failed save into text that says what went wrong: connection
 * problems get `connectionMessage`; anything else with a message
 * (validation, stock) is shown after `prefix`.
 */
export function saveErrorMessage(err: unknown, prefix: string, connectionMessage: string): string {
  if (isConnectionError(err)) return connectionMessage;
  return `${prefix}${messageOf(err)}`;
}
