/**
 * Shared domain types. Framework-free: imported by the web app (src/), the API (server/)
 * and, later, an Expo / React Native app. Never import React or DOM APIs in src/core.
 */

/** ISO calendar date, `YYYY-MM-DD`, always interpreted in El Gouna local time (Africa/Cairo). */
export type ISODate = string;

export type AreaKey = 'mangroovy' | 'westgolf' | 'marina' | 'ancient';
export type AreaFilter = AreaKey | 'all';

/** Quick-filter features (homepage pills). */
export type FeatureKey = 'sea' | 'pool' | 'marina' | 'golf' | 'family' | 'kite';

/** Deep Filter sections and their option keys. Option keys live in src/data/deepFilters.ts. */
export type DeepSectionKey = 'type' | 'water' | 'amenities' | 'policies' | 'perks';

export type RoomTier = 'master' | 'standard' | 'small';

export interface Room {
  id: string;
  tier: RoomTier;
  /** Max people who can sleep in the room. */
  sleeps: number;
}

export interface LocalizedPropertyText {
  name: string;
  /** One-line "best for" line. */
  bestFor: string;
  /** Short description for cards. */
  description: string;
}

export interface SeasonalRate {
  from: ISODate;
  /** Exclusive. */
  to: ISODate;
  /** Nightly EGP for nights inside the range. */
  nightlyRate: number;
  label?: string;
}

export interface Property {
  id: string;
  area: AreaKey;
  /** Main image file name in /public/img (without extension). */
  image: string;
  /** Progressive tour chapters: View -> Living -> Bedrooms -> Terrace & Pool. */
  gallery: { view: string; living: string; bedrooms: string; terrace: string };
  /** Extra listing photos, file names under /public/img without extension. */
  photos?: string[];
  bedrooms: number;
  bathrooms: number;
  maxGuests: number;
  /** Base nightly rate in EGP (single source of truth: server store). */
  nightlyRate: number;
  seasonalRates: SeasonalRate[];
  cleaningFee: number;
  /** Free cancellation until this many days before check-in. */
  freeCancelDays: number;
  rating: number;
  reviewCount: number;
  features: FeatureKey[];
  /** Deep Filter option keys this home matches. */
  deep: string[];
  rooms: Room[];
  text: Record<'en' | 'ar', LocalizedPropertyText>;

  /* ---- iCal two-way sync ---- */
  airbnbIcalUrl: string | null;
  bookingComIcalUrl: string | null;
  lastSyncedAt: string | null;
  /** Merged blocked nights (direct bookings + every imported feed). A night is the date you sleep. */
  blockedDates: ISODate[];
  /** Computed: free nights inside the rolling promotions window (see core/promotions). */
  unbookedDates: ISODate[];
}

export interface SearchState {
  checkIn: ISODate | null;
  checkOut: ISODate | null;
  guests: number;
  area: AreaFilter;
  /** 0 = Any. */
  bedrooms: number;
  /** 0 = Any. */
  bathrooms: number;
  /** Max nightly budget in EGP. */
  maxBudget: number;
  features: FeatureKey[];
  deep: string[];
}

export interface NightLine {
  date: ISODate;
  rate: number;
  discountPct: number;
  /** Rule that produced the discount (Auto Rewards). */
  ruleId: string | null;
  price: number;
}

export interface Quote {
  propertyId: string;
  checkIn: ISODate;
  checkOut: ISODate;
  nights: number;
  lines: NightLine[];
  /** Sum of nightly rates before discounts. */
  base: number;
  /** Total Auto Rewards discount (positive number). */
  discount: number;
  /** Loyalty credit applied (positive number). */
  loyaltyCredit: number;
  cleaning: number;
  service: number;
  total: number;
  currency: 'EGP';
}

export interface GuestInfo {
  name: string;
  email: string;
  phone: string;
  country?: string;
  notes?: string;
}

export type BookingStatus = 'preview' | 'confirmed' | 'cancelled';

export interface AddOnService {
  providerId: string;
  name: string;
  date: ISODate;
  price: number;
}

export interface Booking {
  ref: string;
  propertyId: string;
  checkIn: ISODate;
  checkOut: ISODate;
  guests: number;
  guest: GuestInfo;
  quote: Quote;
  addOns: AddOnService[];
  status: BookingStatus;
  source: 'web' | 'chat' | 'whatsapp' | 'partner' | 'channel-manager';
  createdAt: string;
}

export type NotifyChannel = 'whatsapp' | 'email' | 'call';

export interface NotifyRequest {
  id: string;
  name: string;
  channel: NotifyChannel;
  /** Phone (WhatsApp / call) or email address. */
  contact: string;
  from: ISODate;
  to: ISODate;
  area: AreaFilter;
  guests: number;
  createdAt: string;
  notifiedAt: string | null;
}

export type EventCategory = 'events' | 'parties' | 'competitions' | 'things';

export interface ElGounaEvent {
  id: string;
  category: EventCategory;
  title: string;
  summary: string;
  /** Start date (and optional end date, inclusive). */
  date: ISODate;
  endDate?: ISODate;
  venue: string;
  area: string;
  sourceUrl: string;
  sourceName: string;
  /** True for placeholder entries. The UI marks them as samples. */
  sample?: boolean;
}
