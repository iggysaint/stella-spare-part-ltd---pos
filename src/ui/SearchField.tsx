import { Search } from 'lucide-react';

export function SearchField({
  value,
  onChange,
  placeholder,
  autoFocus,
}: {
  value: string;
  onChange(v: string): void;
  placeholder: string;
  autoFocus?: boolean;
}) {
  return (
    <label className="relative block">
      <span className="sr-only">{placeholder}</span>
      <Search aria-hidden className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-soft" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoFocus={autoFocus}
        className="min-h-[48px] w-full rounded-[14px] border border-line bg-surface pl-12 pr-4 text-[16px] text-ink placeholder:text-ink-soft"
      />
    </label>
  );
}
