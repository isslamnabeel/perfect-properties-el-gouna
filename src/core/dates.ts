import type { ISODate } from './types';

/** All date math runs on calendar dates in El Gouna (Africa/Cairo), at UTC noon, so DST never shifts a day. */
const DAY = 86_400_000;

export const toDate = (iso: ISODate): Date => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12));
};

export const toISO = (d: Date): ISODate =>
  `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;

export const addDays = (iso: ISODate, n: number): ISODate => toISO(new Date(toDate(iso).getTime() + n * DAY));

export const diffDays = (a: ISODate, b: ISODate): number => Math.round((toDate(b).getTime() - toDate(a).getTime()) / DAY);

/** Nights between check-in and check-out. */
export const nightsBetween = diffDays;

/** Every night of a stay: [checkIn, checkOut). */
export function nightsOf(checkIn: ISODate, checkOut: ISODate): ISODate[] {
  const out: ISODate[] = [];
  for (let d = checkIn; d < checkOut; d = addDays(d, 1)) out.push(d);
  return out;
}

/** Today in El Gouna. Pass `now` for tests and for server-side determinism. */
export function cairoToday(now: Date = new Date()): ISODate {
  try {
    const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
    const g = (t: string) => p.find((x) => x.type === t)!.value;
    return `${g('year')}-${g('month')}-${g('day')}`;
  } catch {
    return toISO(now);
  }
}

/** Weekday 0 = Sunday ... 6 = Saturday. */
export const weekday = (iso: ISODate): number => toDate(iso).getUTCDay();

export const isISODate = (s: unknown): s is ISODate => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(toDate(s).getTime());

/** First weekend (Thursday or Friday night stay, Egypt weekend) from a date: Friday check-in, Sunday check-out. */
export function nextWeekend(from: ISODate): { checkIn: ISODate; checkOut: ISODate } {
  let d = from;
  if (weekday(d) === 6) d = addDays(d, 1);
  while (weekday(d) !== 5) d = addDays(d, 1);
  return { checkIn: d, checkOut: addDays(d, 2) };
}
