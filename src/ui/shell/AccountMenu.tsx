import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Section } from './sections';

type Props = {
  /** Visible content of the button that opens the menu. */
  children: ReactNode;
  ariaLabel: string;
  onNavigate(s: Section): void;
  onLogout(): void;
  className?: string;
  align?: 'left' | 'right';
};

export function AccountMenu({ children, ariaLabel, onNavigate, onLogout, className = '', align = 'left' }: Props) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const item =
    'flex min-h-[44px] w-full items-center rounded-[10px] px-3 text-left text-[16px] font-medium text-ink hover:bg-sky';

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={`min-h-[44px] ${className}`}
      >
        {children}
      </button>
      {open && (
        <div
          role="menu"
          className={`absolute top-full z-40 mt-2 w-48 rounded-[14px] border border-line bg-surface p-1 ${
            align === 'right' ? 'right-0' : 'left-0'
          }`}
        >
          <button
            type="button"
            role="menuitem"
            className={item}
            onClick={() => {
              setOpen(false);
              onNavigate('settings');
            }}
          >
            Settings
          </button>
          <button
            type="button"
            role="menuitem"
            className={item}
            onClick={() => {
              setOpen(false);
              onLogout();
            }}
          >
            Log out
          </button>
        </div>
      )}
    </div>
  );
}
