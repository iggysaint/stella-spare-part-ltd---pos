import { ShoppingCart, Boxes, Users, CalendarDays, type LucideIcon } from 'lucide-react';
import { NAV_SECTIONS, type Section } from './sections';

const ICONS: Record<string, LucideIcon> = {
  sell: ShoppingCart,
  stock: Boxes,
  customers: Users,
  today: CalendarDays,
};

type Props = { section: Section; onNavigate(s: Section): void };

/** Bottom tab bar, phones only (below md). */
export function PhoneNav({ section, onNavigate }: Props) {
  return (
    <nav
      aria-label="Sections"
      className="no-print fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-line bg-surface md:hidden"
    >
      {NAV_SECTIONS.map((s) => {
        const Icon = ICONS[s.id];
        const active = s.id === section;
        return (
          <button
            key={s.id}
            type="button"
            aria-current={active ? 'page' : undefined}
            onClick={() => onNavigate(s.id)}
            className={`flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-[13px] font-bold ${
              active ? 'bg-sky text-ink' : 'text-ink-soft'
            }`}
          >
            <Icon className="h-6 w-6" aria-hidden="true" />
            <span>{s.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
