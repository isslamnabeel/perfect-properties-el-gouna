/**
 * Loyalty Program umbrella. For now it holds only Night Rewards; the rest of the program is a
 * placeholder until the team defines it.
 *
 * Night Rewards: a guest who has booked `nightsRequired` nights earns a reward on the next booking.
 * The numbers below are placeholders; set the real rule in one place.
 */
export interface NightRewardsConfig {
  nightsRequired: number;
  reward: { type: 'percent'; value: number } | { type: 'free-nights'; value: number };
  /** Max credit per booking in EGP (0 = no cap). */
  maxCreditEGP: number;
}

/** Automatic loyalty credits are off with the rest of the price discounts. */
export const LOYALTY_DISCOUNTS_ENABLED = false;

export const NIGHT_REWARDS: NightRewardsConfig = {
  nightsRequired: 7,
  reward: { type: 'percent', value: 0 },
  maxCreditEGP: 0,
};

export interface NightRewardsStatus {
  nightsBooked: number;
  nightsRequired: number;
  rewardsEarned: number;
  nightsToNext: number;
  /** True when the next booking gets the reward. */
  eligible: boolean;
}

export function nightRewardsStatus(nightsBooked: number, rewardsUsed: number, cfg: NightRewardsConfig = NIGHT_REWARDS): NightRewardsStatus {
  const earned = Math.floor(nightsBooked / cfg.nightsRequired);
  const available = Math.max(0, earned - rewardsUsed);
  return {
    nightsBooked,
    nightsRequired: cfg.nightsRequired,
    rewardsEarned: earned,
    nightsToNext: cfg.nightsRequired - (nightsBooked % cfg.nightsRequired),
    eligible: available > 0,
  };
}

/** EGP credit for a booking whose subtotal (after Auto Rewards) and average nightly price are given. */
export function nightRewardsCredit(subtotal: number, avgNight: number, cfg: NightRewardsConfig = NIGHT_REWARDS): number {
  const raw = cfg.reward.type === 'percent' ? (subtotal * cfg.reward.value) / 100 : avgNight * cfg.reward.value;
  const capped = cfg.maxCreditEGP > 0 ? Math.min(raw, cfg.maxCreditEGP) : raw;
  return Math.round(Math.min(capped, subtotal) / 10) * 10;
}
