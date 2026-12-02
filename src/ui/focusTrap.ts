const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Keeps Tab and Shift+Tab inside `container` by wrapping first <-> last.
 * Call from a keydown handler; it does nothing for other keys, when the
 * container is on a hidden screen, or when focus sits in a dialog nested
 * inside the container (that dialog traps its own focus).
 */
export function trapTab(e: KeyboardEvent, container: HTMLElement | null) {
  if (e.key !== 'Tab' || !container || container.closest('[hidden]')) return;
  const active = document.activeElement as HTMLElement | null;
  const nested = active?.closest('[aria-modal="true"]');
  if (nested && nested !== container && container.contains(nested)) return;
  // With focus outside every dialog, only the most recently opened one reacts.
  if (active && !container.contains(active) && active !== document.body) {
    if (active.closest('[aria-modal="true"]')) return;
  }
  if (!container.contains(active)) {
    const all = document.querySelectorAll('[aria-modal="true"]');
    if (all[all.length - 1] !== container && !container.querySelector('[aria-modal="true"]')) return;
  }
  const items = Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
    (el) => !el.closest('[hidden]'),
  );
  if (items.length === 0) {
    e.preventDefault();
    container.focus();
    return;
  }
  const first = items[0];
  const last = items[items.length - 1];
  if (!container.contains(active) || active === container) {
    e.preventDefault();
    (e.shiftKey ? last : first).focus();
  } else if (e.shiftKey && active === first) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && active === last) {
    e.preventDefault();
    first.focus();
  }
}
