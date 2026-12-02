import { useEffect, useId, useRef } from 'react';
import type { ReactNode } from 'react';
import { trapTab } from './focusTrap';

export function Sheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose(): void;
  title: string;
  children: ReactNode;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  // Captured during render: children's autoFocus runs at commit, before any effect of ours.
  const openerRef = useRef<HTMLElement | null>(null);
  if (open && openerRef.current === null) openerRef.current = document.activeElement as HTMLElement | null;
  if (!open) openerRef.current = null;

  useEffect(() => {
    if (!open) return;
    const previous = openerRef.current;
    const panel = panelRef.current;
    // Leave focus alone when a child (e.g. an autoFocus input) already has it.
    if (panel && !panel.contains(document.activeElement)) panel.focus();
    const onKey = (e: KeyboardEvent) => {
      // A sheet on a hidden screen (e.g. Sell while Today shows) must not react to keys.
      if (panel?.closest('[hidden]')) return;
      if (e.key === 'Escape') onCloseRef.current();
      else trapTab(e, panel);
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      // Only restore focus if nothing else has claimed it (e.g. another sheet opening).
      const active = document.activeElement;
      if (!active || active === document.body || (panel && panel.contains(active))) {
        previous?.focus?.();
      }
    };
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center md:items-center">
      <div className="absolute inset-0 bg-ink/40" onClick={onClose} aria-hidden />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="relative max-h-[90vh] w-full overflow-y-auto rounded-t-[22px] bg-surface p-5 text-ink outline-none md:max-w-lg md:rounded-[22px]"
      >
        <h2 id={titleId} className="mb-4 text-[20px] font-bold">
          {title}
        </h2>
        {children}
      </div>
    </div>
  );
}
