import { isFree } from './availability';
import { fromPrice } from './pricing';
import type { Property, SearchState } from './types';

export const GUESTS_MIN = 1;
export const GUESTS_MAX = 10;
/** Bedrooms and bathrooms steppers: Any, 1+, 2+, 3+, 4+. */
export const ROOMS_MAX = 4;
export const BUDGET_MIN = 2000;
export const BUDGET_MAX = 50000;
export const BUDGET_STEP = 500;

/** Static filters only (no dates). */
export function fits(p: Property, s: SearchState): boolean {
  return (
    p.maxGuests >= s.guests &&
    (s.area === 'all' || p.area === s.area) &&
    (s.kind === 'all' || p.kind === s.kind) &&
    p.bedrooms >= s.bedrooms &&
    p.bathrooms >= s.bathrooms &&
    fromPrice(p) <= s.maxBudget &&
    s.features.every((f) => p.features.includes(f)) &&
    s.deep.every((d) => p.deep.includes(d))
  );
}

/** Static filters plus availability on the chosen dates. */
export function matches(p: Property, s: SearchState): boolean {
  if (!fits(p, s)) return false;
  if (!s.checkIn || !s.checkOut) return true;
  return isFree(p, s.checkIn, s.checkOut);
}

export const searchProperties = (props: Property[], s: SearchState) => props.filter((p) => matches(p, s));
