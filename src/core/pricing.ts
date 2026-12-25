/**
 * Single pricing function used everywhere (web, chatbot, partner API, channel manager).
 * Price = nightly rates (seasonal overrides) - Auto Rewards discounts - loyalty credit
 *         + cleaning fee + service fee (5% of the nights). Automatic discounts are off by default.
 */
import { nightsOf } from './dates';
import { activePromotions, DEFAULT_AUTO_REWARDS, promotedNights, type AutoRewardsConfig } from './promotions/autoRewards';
import type { ISODate, NightLine, Property, Quote } from './types';

export const SERVICE_FEE_RATE = 0.05;
const round10 = (n: number) => Math.round(n / 10) * 10;

export function nightlyRate(p: Pick<Property, 'nightlyRate' | 'seasonalRates'>, night: ISODate): number {
  const s = p.seasonalRates.find((r) => night >= r.from && night < r.to);
  return s ? s.nightlyRate : p.nightlyRate;
}

export interface QuoteOptions {
  today: ISODate;
  promotions?: AutoRewardsConfig;
  loyaltyCredit?: number;
}

export function quote(p: Property, checkIn: ISODate, checkOut: ISODate, opts: QuoteOptions): Quote {
  const promo = promotedNights(p, opts.today, activePromotions(opts.promotions ?? DEFAULT_AUTO_REWARDS));
  const lines: NightLine[] = nightsOf(checkIn, checkOut).map((date) => {
    const rate = nightlyRate(p, date);
    const d = promo.get(date);
    const pct = d ? d.discountPct : 0;
    return { date, rate, discountPct: pct, ruleId: d ? d.ruleId : null, price: round10(rate * (1 - pct / 100)) };
  });
  const base = lines.reduce((s, l) => s + l.rate, 0);
  const nightsTotal = lines.reduce((s, l) => s + l.price, 0);
  const discount = base - nightsTotal;
  const loyaltyCredit = Math.min(opts.loyaltyCredit ?? 0, nightsTotal);
  const service = round10((nightsTotal - loyaltyCredit) * SERVICE_FEE_RATE);
  return {
    propertyId: p.id,
    checkIn,
    checkOut,
    nights: lines.length,
    lines,
    base,
    discount,
    loyaltyCredit,
    cleaning: p.cleaningFee,
    service,
    total: nightsTotal - loyaltyCredit + p.cleaningFee + service,
    currency: 'EGP',
  };
}

/** Lowest nightly price inside a date range, used for "from" prices. */
export const fromPrice = (p: Property) => Math.min(p.nightlyRate, ...p.seasonalRates.map((s) => s.nightlyRate));
