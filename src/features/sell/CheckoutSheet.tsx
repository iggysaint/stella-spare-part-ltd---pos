import { useState, type ReactNode } from 'react';
import { ConfirmAmountModal } from '../../components/common/ConfirmAmountModal';
import { Button, MoneyText, Sheet } from '../../ui';

/**
 * Shared frame for the cash and credit steps: the sheet, the total, the error,
 * "Save sale" and the amount confirmation. It cannot be closed while saving.
 */
export function CheckoutSheet({
  title,
  total,
  confirmDescription,
  canSave,
  saving,
  error,
  onBack,
  onSave,
  children,
}: {
  title: string;
  total: number;
  confirmDescription: string;
  canSave: boolean;
  saving: boolean;
  error: string | null;
  onBack(): void;
  onSave(): Promise<void>;
  children: ReactNode;
}) {
  const [confirming, setConfirming] = useState(false);

  const close = () => {
    if (saving) return;
    if (confirming) setConfirming(false);
    else onBack();
  };

  const confirm = async () => {
    if (saving) return;
    await onSave();
    setConfirming(false);
  };

  return (
    <Sheet open onClose={close} title={title}>
      <div className="flex items-baseline justify-between gap-3 rounded-[16px] bg-sky px-4 py-3">
        <span className="text-[16px] font-bold text-ink-soft">Total</span>
        <span className="min-w-0 text-right text-ink">
          <MoneyText amount={total} size="xl" />
        </span>
      </div>

      <div className="mt-4 space-y-4">{children}</div>

      {error && (
        <p role="alert" className="mt-4 rounded-[14px] border border-low px-4 py-3 text-[15px] font-medium text-low">
          {error}
        </p>
      )}

      <div className="mt-5 grid grid-cols-[auto_1fr] gap-2">
        <Button variant="secondary" onClick={close} disabled={saving}>
          Back
        </Button>
        <Button
          variant="primary"
          disabled={!canSave || confirming}
          busy={saving}
          onClick={() => {
            if (canSave && !saving) setConfirming(true);
          }}
          className="text-[17px] font-extrabold"
        >
          Save sale
        </Button>
      </div>

      <ConfirmAmountModal
        isOpen={confirming}
        amount={total}
        title="Is this amount correct?"
        description={confirmDescription}
        onConfirm={confirm}
        onCancel={() => {
          if (!saving) setConfirming(false);
        }}
        isLoading={saving}
      />
    </Sheet>
  );
}
