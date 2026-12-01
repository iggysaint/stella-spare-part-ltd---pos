export type Section = 'sell' | 'stock' | 'customers' | 'today' | 'settings';

export const DEFAULT_SECTION: Section = 'sell';

export const NAV_SECTIONS: {
  id: Exclude<Section, 'settings'>;
  label: 'Sell' | 'Stock' | 'Customers' | 'Today';
}[] = [
  { id: 'sell', label: 'Sell' },
  { id: 'stock', label: 'Stock' },
  { id: 'customers', label: 'Customers' },
  { id: 'today', label: 'Today' },
];

export const SECTION_TITLES: Record<Section, string> = {
  sell: 'Sell',
  stock: 'Stock',
  customers: 'Customers',
  today: 'Today',
  settings: 'Settings',
};

const LEGACY_TAB_TO_SECTION: Record<string, Section> = {
  dashboard: 'sell',
  pos: 'sell',
  products: 'stock',
  customers: 'customers',
  credit: 'customers',
  sales: 'today',
  reports: 'today',
  settings: 'settings',
};

/** Maps the old screens' tab ids to the new sections; unknown ids open Sell. */
export function legacyTabToSection(id: string): Section {
  return LEGACY_TAB_TO_SECTION[id] ?? DEFAULT_SECTION;
}
