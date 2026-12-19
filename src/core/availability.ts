import { addDays, nightsOf } from './dates';
import type { ISODate, Property } from './types';

export const isFree = (p: Pick<Property, 'blockedDates'>, checkIn: ISODate, checkOut: ISODate): boolean => {
  const busy = new Set(p.blockedDates);
  return nightsOf(checkIn, checkOut).every((n) => !busy.has(n));
};

/** Free-cancellation deadline for a stay. */
export const freeCancelUntil = (p: Pick<Property, 'freeCancelDays'>, checkIn: ISODate): ISODate => addDays(checkIn, -p.freeCancelDays);

/** Merge blocked nights from many sources into one sorted, unique list. */
export const mergeBlocked = (...lists: Iterable<ISODate>[]): ISODate[] => [...new Set(lists.flatMap((l) => [...l]))].sort();
