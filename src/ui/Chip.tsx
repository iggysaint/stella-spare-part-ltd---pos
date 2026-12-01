import type { ReactNode } from 'react';

export function Chip({
  selected,
  onClick,
  children,
}: {
  selected: boolean;
  onClick(): void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={`min-h-[44px] shrink-0 rounded-[14px] border px-4 text-[15px] font-medium transition-colors ${
        selected ? 'border-sky-deep bg-sky-deep text-ink' : 'border-line bg-surface text-ink-soft hover:bg-sky'
      }`}
    >
      {children}
    </button>
  );
}
