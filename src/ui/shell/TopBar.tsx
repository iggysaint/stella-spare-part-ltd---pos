import { UserRound } from 'lucide-react';
import { AccountMenu } from './AccountMenu';
import { NAV_SECTIONS, SECTION_TITLES, type Section } from './sections';

type Props = {
  section: Section;
  onNavigate(s: Section): void;
  userName: string;
  onLogout(): void;
};

/** Tablet and PC top bar (md and up). */
export function TopBar({ section, onNavigate, userName, onLogout }: Props) {
  return (
    <header className="no-print sticky top-0 z-30 hidden items-center justify-between gap-4 border-b border-line bg-surface px-6 py-2 md:flex">
      <AccountMenu
        ariaLabel={`Account: ${userName}`}
        onNavigate={onNavigate}
        onLogout={onLogout}
        className="flex items-center gap-3 rounded-[14px] px-2 text-left"
      >
        <span className="text-[17px] font-extrabold text-ink">Stella Spare Parts</span>
        <span className="text-[15px] text-ink-soft">{userName}</span>
      </AccountMenu>
      <nav aria-label="Sections" className="flex items-center gap-1">
        {NAV_SECTIONS.map((s) => {
          const active = s.id === section;
          return (
            <button
              key={s.id}
              type="button"
              aria-current={active ? 'page' : undefined}
              onClick={() => onNavigate(s.id)}
              className={`min-h-[44px] rounded-full px-5 text-[16px] font-bold transition-colors ${
                active ? 'bg-sky text-ink' : 'text-ink-soft hover:bg-sky'
              }`}
            >
              {s.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
}

/** Phone-only strip: section title on the left, account button on the right. */
export function PhoneHeader({
  section,
  onNavigate,
  onLogout,
}: Omit<Props, 'userName'>) {
  return (
    <div className="no-print sticky top-0 z-30 flex items-center justify-between border-b border-line bg-surface px-4 md:hidden">
      <h1 className="text-[18px] font-extrabold text-ink">{SECTION_TITLES[section]}</h1>
      <AccountMenu
        ariaLabel="Account"
        onNavigate={onNavigate}
        onLogout={onLogout}
        align="right"
        className="flex w-[44px] items-center justify-center rounded-full text-ink"
      >
        <UserRound className="h-6 w-6" aria-hidden="true" />
      </AccountMenu>
    </div>
  );
}
