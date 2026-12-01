export type Period = 'today' | 'week' | 'month' | 'all';

export const PERIODS: { id: Period; label: string }[] = [
  { id: 'today', label: 'Today' },
  { id: 'week', label: 'This week' },
  { id: 'month', label: 'This month' },
  { id: 'all', label: 'All' },
];

// Far-future upper bound: sales have no upper bound either, so both sides of the
// drawer count the same window and a sale saved a moment ago is never cut off.
const FAR_FUTURE = new Date('9999-12-31T23:59:59.999Z');

/** Same start dates as salesService.getSales and reportService.getReport. */
export function periodRange(p: Period, now: Date = new Date()): { start: Date; end: Date } {
  let start: Date;
  if (p === 'today') {
    start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  } else if (p === 'week') {
    start = new Date(now);
    start.setDate(now.getDate() - now.getDay());
    start.setHours(0, 0, 0, 0);
  } else if (p === 'month') {
    start = new Date(now.getFullYear(), now.getMonth(), 1);
  } else {
    start = new Date(0);
  }
  return { start, end: new Date(FAR_FUTURE) };
}
