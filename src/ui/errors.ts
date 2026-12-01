const CONNECTION_PATTERN = /fetch|network|timeout/i;

/**
 * Turns a failed save into text that says what went wrong: connection
 * problems (offline, fetch TypeError, network/timeout wording, no message)
 * get `connectionMessage`; anything else with a message (validation, stock)
 * is shown after `prefix`.
 */
export function saveErrorMessage(err: unknown, prefix: string, connectionMessage: string): string {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return connectionMessage;
  if (err instanceof TypeError) return connectionMessage;
  const message =
    err && typeof err === 'object' && 'message' in err && typeof err.message === 'string'
      ? err.message.trim()
      : '';
  if (!message || CONNECTION_PATTERN.test(message)) return connectionMessage;
  return `${prefix}${message}`;
}
