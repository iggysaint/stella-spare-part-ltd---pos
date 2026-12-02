import React, { useEffect, useId, useRef } from 'react';
import { trapTab } from '../../ui/focusTrap';
import { formatCedi } from '../../utils/currency';

interface ConfirmAmountModalProps {
  isOpen: boolean;
  amount: number;
  title?: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
  isLoading?: boolean;
}

export const ConfirmAmountModal: React.FC<ConfirmAmountModalProps> = ({
  isOpen,
  amount,
  title = 'Is this amount correct?',
  description,
  confirmLabel = 'Yes, save',
  cancelLabel = 'No, go back',
  onConfirm,
  onCancel,
  isLoading = false,
}) => {
  const titleId = useId();
  const cancelRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!isOpen) return;
    cancelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => trapTab(e, dialogRef.current);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [isOpen]);
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-ink/40 p-4">
      <div
        ref={dialogRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="w-full max-w-sm space-y-5 rounded-[22px] border border-line bg-surface p-6 text-center text-ink"
      >
        <div>
          <h3 id={titleId} className="text-[20px] font-bold text-ink">
            {title}
          </h3>
          {description && <p className="mt-1 text-[15px] text-ink-soft">{description}</p>}
        </div>

        <div className="rounded-[16px] bg-sky px-4 py-3">
          <span
            className="break-words text-[32px] font-extrabold text-ink"
            style={{ fontFeatureSettings: '"tnum"' }}
          >
            {formatCedi(amount)}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            ref={cancelRef}
            disabled={isLoading}
            onClick={onCancel}
            className="min-h-[44px] w-full rounded-[14px] border border-line bg-surface px-4 text-[16px] font-bold text-ink hover:bg-sky disabled:cursor-not-allowed disabled:opacity-50"
          >
            {cancelLabel}
          </button>

          <button
            type="button"
            disabled={isLoading}
            aria-busy={isLoading || undefined}
            onClick={onConfirm}
            className="min-h-[44px] w-full rounded-[14px] border border-transparent bg-action px-4 text-[16px] font-bold text-surface hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isLoading ? 'Saving...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
