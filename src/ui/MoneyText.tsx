import { formatCedi } from '../utils/currency';

const sizes = {
  sm: 'text-[14px] font-medium',
  md: 'text-[16px] font-bold',
  lg: 'text-[22px] font-bold',
  xl: 'text-[32px] font-extrabold',
} as const;

export function MoneyText({ amount, size = 'md' }: { amount: number; size?: keyof typeof sizes }) {
  return (
    <span className={`${sizes[size]} break-words`} style={{ fontFeatureSettings: '"tnum"' }}>
      {formatCedi(amount)}
    </span>
  );
}
