/**
 * Promotions umbrella -> Auto Rewards (Arabic: "مكافآت تلقائية") rules engine.
 *
 * Foundational layer: pricing (core/pricing.ts) asks this engine for the discount of every
 * night, so the website, the chatbot, the partner API and the channel manager all see the
 * same promoted price. Nobody applies a discount by hand.
 *
 * Pipeline (zero scraping):
 *   iCal feeds (Airbnb, Booking.com) + direct bookings -> property.blockedDates
 *   -> unbookedDates()  (free nights inside the rolling window, 4 to 6 weeks max)
 *   -> gaps()           (runs of consecutive free nights)
 *   -> rules            (owner default: no automatic discounts; every night is the regular rate)
 */
import { addDays, diffDays } from '../dates';
import type { ISODate, Property } from '../types';

/** Rolling window for Unbooked Dates offers: 4 weeks by default, never more than 6 weeks. */
export const WINDOW_MIN_DAYS = 28;
export const WINDOW_MAX_DAYS = 42;
export const clampWindow = (days: number) => Math.min(WINDOW_MAX_DAYS, Math.max(WINDOW_MIN_DAYS, Math.round(days || WINDOW_MIN_DAYS)));

export interface Gap {
  start: ISODate;
  /** Exclusive: the first booked night after the gap (or the window end). */
  end: ISODate;
  nights: number;
}

export interface AutoRewardRule {
  id: string;
  /** Shown to guests. Keys into i18n (`promo_rule_<id>`), English fallback here. */
  label: string;
  enabled: boolean;
  /** Only free nights within this many days from today get the discount (e.g. 7 = the coming week). */
  withinDays: number;
  minGapNights: number;
  maxGapNights: number;
  discountPct: number;
  /** Higher wins when two rules match the same night. */
  priority: number;
}

export interface AutoRewardsConfig {
  windowDays: number;
  rules: AutoRewardRule[];
}

/**
 * Automatic price discounts are off. The owner wants every unit at its full regular price.
 * Flip this only when discounts should apply again; stores also rewrite old D1 / snapshot rows.
 */
export const AUTOMATIC_DISCOUNTS_ENABLED = false;

/** Default rules. Empty, with every automatic discount disabled. */
export const DEFAULT_AUTO_REWARDS: AutoRewardsConfig = {
  windowDays: WINDOW_MIN_DAYS,
  rules: [],
};

/** True when a stored config still has a live percentage discount (e.g. the old Last-Minute 30% rule). */
export function promotionsNeedDisable(cfg: AutoRewardsConfig | null | undefined): boolean {
  if (!cfg) return true;
  return (cfg.rules ?? []).some((r) => r.enabled || r.discountPct > 0);
}

/** Stored or default config with every automatic discount rule removed. */
export function withoutAutomaticDiscounts(cfg: AutoRewardsConfig = DEFAULT_AUTO_REWARDS): AutoRewardsConfig {
  return { windowDays: clampWindow(cfg.windowDays), rules: [] };
}

/** Config the rest of the app should price with. Old D1 rows cannot turn discounts back on. */
export function activePromotions(cfg: AutoRewardsConfig | null | undefined): AutoRewardsConfig {
  const base = cfg ?? DEFAULT_AUTO_REWARDS;
  return AUTOMATIC_DISCOUNTS_ENABLED ? { windowDays: clampWindow(base.windowDays), rules: base.rules ?? [] } : withoutAutomaticDiscounts(base);
}

/** Free nights from today up to the window end. */
export function unbookedDates(blocked: Iterable<ISODate>, today: ISODate, windowDays = WINDOW_MIN_DAYS): ISODate[] {
  const busy = new Set(blocked);
  const days = clampWindow(windowDays);
  const out: ISODate[] = [];
  for (let i = 0; i < days; i++) {
    const d = addDays(today, i);
    if (!busy.has(d)) out.push(d);
  }
  return out;
}

/** Groups sorted free nights into runs of consecutive nights. */
export function gaps(free: ISODate[]): Gap[] {
  const out: Gap[] = [];
  let start: ISODate | null = null;
  let prev: ISODate | null = null;
  for (const d of [...free].sort()) {
    if (start && prev && diffDays(prev, d) === 1) {
      prev = d;
      continue;
    }
    if (start && prev) out.push({ start, end: addDays(prev, 1), nights: diffDays(start, addDays(prev, 1)) });
    start = d;
    prev = d;
  }
  if (start && prev) out.push({ start, end: addDays(prev, 1), nights: diffDays(start, addDays(prev, 1)) });
  return out;
}

export interface NightDiscount {
  date: ISODate;
  ruleId: string;
  discountPct: number;
  gap: Gap;
}

/** Discount for every promoted night of one property. Map key: ISO night. */
export function promotedNights(p: Pick<Property, 'blockedDates'>, today: ISODate, cfg: AutoRewardsConfig = DEFAULT_AUTO_REWARDS): Map<ISODate, NightDiscount> {
  const map = new Map<ISODate, NightDiscount>();
  const live = activePromotions(cfg);
  if (!AUTOMATIC_DISCOUNTS_ENABLED) return map;
  const free = unbookedDates(p.blockedDates, today, live.windowDays);
  const rules = live.rules.filter((r) => r.enabled && r.discountPct > 0).sort((a, b) => b.priority - a.priority);
  for (const g of gaps(free)) {
    for (let d = g.start; d < g.end; d = addDays(d, 1)) {
      const rule = rules.find((r) => diffDays(today, d) < r.withinDays && g.nights >= r.minGapNights && g.nights <= r.maxGapNights);
      if (rule && !map.has(d)) map.set(d, { date: d, ruleId: rule.id, discountPct: rule.discountPct, gap: g });
    }
  }
  return map;
}

export interface UnbookedOffer {
  propertyId: string;
  ruleId: string;
  discountPct: number;
  start: ISODate;
  end: ISODate;
  nights: number;
}

/** Offers listed under Promotions -> Unbooked Dates. */
export function unbookedOffers(props: Property[], today: ISODate, cfg: AutoRewardsConfig = DEFAULT_AUTO_REWARDS): UnbookedOffer[] {
  const out: UnbookedOffer[] = [];
  for (const p of props) {
    // Consecutive promoted nights with the same rule become one offer.
    const nights = [...promotedNights(p, today, cfg).values()].sort((a, b) => (a.date < b.date ? -1 : 1));
    let cur: UnbookedOffer | null = null;
    for (const n of nights) {
      if (cur && cur.end === n.date && cur.ruleId === n.ruleId) {
        cur.end = addDays(cur.end, 1);
        cur.nights++;
        continue;
      }
      cur = { propertyId: p.id, ruleId: n.ruleId, discountPct: n.discountPct, start: n.date, end: addDays(n.date, 1), nights: 1 };
      out.push(cur);
    }
  }
  return out.sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : b.discountPct - a.discountPct));
}
