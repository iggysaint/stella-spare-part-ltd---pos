import type { ButtonHTMLAttributes } from 'react';

type Variant = 'primary' | 'secondary' | 'quiet' | 'danger';

const variants: Record<Variant, string> = {
  primary: 'bg-action text-surface border-transparent hover:opacity-90',
  secondary: 'bg-surface text-ink border-line hover:bg-sky',
  quiet: 'bg-transparent text-action border-transparent hover:bg-sky',
  danger: 'bg-surface text-low border-low hover:bg-sky',
};

export type ButtonProps = {
  variant?: Variant;
  full?: boolean;
  busy?: boolean;
} & ButtonHTMLAttributes<HTMLButtonElement>;

export function Button({
  variant = 'primary',
  full = false,
  busy = false,
  className = '',
  disabled,
  type = 'button',
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      {...rest}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[14px] border px-5 text-[16px] font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${variants[variant]} ${full ? 'w-full' : ''} ${className}`}
    >
      {children}
    </button>
  );
}
