/**
 * Shared domain types. Framework-free: imported by the web app (src/), the API (server/)
 * and, later, an Expo / React Native app. Never import React or DOM APIs in src/core.
 */

/** ISO calendar date, `YYYY-MM-DD`, always interpreted in El Gouna local time (Africa/Cairo). */
export type ISODate = string;

export const AREA_KEYS = [
  'mangroovy', 'westgolf', 'marina', 'ancient',
  'downtown', 'scarab', 'southmarina', 'newmarina', 'kamaran', 'sabina',
  'tawila', 'whitevillas', 'cyan', 'shedwan', 'maraya', 'sholan',
  'hills', 'ancienthills', 'uppernubia', 'oldnubia', 'thenines', 'southgolf',
] as const;
export type AreaKey = (typeof AREA_KEYS)[number];
export type AreaFilter = AreaKey | 'all';

export const PROPERTY_KINDS = ['apartment', 'townhouse', 'villa', 'chalet', 'penthouse'] as const;
export type PropertyKind = (typeof PROPERTY_KINDS)[number];
export type KindFilter = PropertyKind | 'all';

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
  /** Longer copy for the property page. Falls back to description. */
  details?: string;
  /** Room and bedroom breakdown, cleaned of marketplace boilerplate. */
  space?: string;
}

export interface PropertyPhoto {
  url: string;
  /** Original room / space caption, when the source listing provided one. */
  room: string | null;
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
  /** Apartment, townhouse, villa, chalet or penthouse. */
  kind: PropertyKind;
  /** Main image: a file name in /public/img (without extension) or a full photo URL. */
  image: string;
  /** Progressive tour chapters: View -> Living -> Bedrooms -> Terrace & Pool. */
  gallery: { view: string; living: string; bedrooms: string; terrace: string };
  /** Full photo gallery in the original listing order. Empty for the original sample homes. */
  photos: PropertyPhoto[];
  bedrooms: number;
  /** Sleeping beds, which can be more than the bedroom count. */
  beds: number;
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
  /** Guest-facing amenity labels. */
  amenities: string[];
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
  kind: KindFilter;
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
