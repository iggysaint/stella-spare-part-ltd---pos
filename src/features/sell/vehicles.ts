export type VanFilter = 'all' | 'sprinter' | 'hiace' | 'grace' | 'urvan';

export const VAN_FILTERS: { id: VanFilter; label: string }[] = [
  { id: 'all', label: 'All vans' },
  { id: 'sprinter', label: 'Sprinter' },
  { id: 'hiace', label: 'HiAce' },
  { id: 'grace', label: 'Grace' },
  { id: 'urvan', label: 'Urvan' },
];

// Keywords (lowercase) that identify each van in free-text compatibility entries.
const VAN_KEYWORDS: Record<Exclude<VanFilter, 'all'>, string[]> = {
  sprinter: ['sprinter'],
  hiace: ['hiace'],
  grace: ['grace', 'h100'],
  urvan: ['urvan'],
};

const VAN_LABELS: Record<Exclude<VanFilter, 'all'>, string> = {
  sprinter: 'Sprinter',
  hiace: 'HiAce',
  grace: 'Grace',
  urvan: 'Urvan',
};

function isUniversal(vehicles: string[] | undefined): boolean {
  if (!vehicles || vehicles.length === 0) return true;
  return vehicles.some((v) => {
    const s = v.toLowerCase();
    return s.includes('universal') || s.includes('general');
  });
}

export function matchesVan(vehicles: string[] | undefined, filter: VanFilter): boolean {
  if (filter === 'all' || isUniversal(vehicles)) return true;
  const text = (vehicles ?? []).join(' ').toLowerCase();
  return VAN_KEYWORDS[filter].some((kw) => text.includes(kw));
}

export function vanLabel(vehicles: string[] | undefined): string {
  if (isUniversal(vehicles)) return 'All vans';
  const text = (vehicles ?? []).join(' ').toLowerCase();
  const found: { label: string; index: number }[] = [];
  for (const key of Object.keys(VAN_KEYWORDS) as (keyof typeof VAN_KEYWORDS)[]) {
    const indices = VAN_KEYWORDS[key]
      .map((kw) => text.indexOf(kw))
      .filter((i) => i >= 0);
    if (indices.length > 0) {
      found.push({ label: VAN_LABELS[key], index: Math.min(...indices) });
    }
  }
  if (found.length === 0) return (vehicles ?? []).join(' / ');
  return found
    .sort((a, b) => a.index - b.index)
    .map((f) => f.label)
    .join(' / ');
}
