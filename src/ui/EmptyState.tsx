import type { ReactNode } from 'react';

export function EmptyState({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-[16px] border border-line bg-surface px-6 py-10 text-center">
      <p className="text-[16px] text-ink-soft">{title}</p>
      {action}
    </div>
  );
}
