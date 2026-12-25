/**
 * Partner API contract: one typed surface for the website, the AI Concierge (chat / voice),
 * OTAs, channel managers, partner companies, data aggregators and a future Expo app.
 *
 * The server (server/app.ts) implements exactly these routes; the OpenAPI document is served at
 * GET /api/v1/openapi.json and summarised in AGENTS.md. Prices are EGP integers.
 */
import type { AutoRewardsConfig, UnbookedOffer } from '../core/promotions/autoRewards';
import type { NightRewardsConfig, NightRewardsStatus } from '../core/loyalty';
import type { BookingRequest } from '../core/service';
import type { AreaFilter, Booking, DeepSectionKey, FeatureKey, ISODate, KindFilter, NotifyChannel, NotifyRequest, Property, Quote, SeasonalRate } from '../core/types';

export const API_VERSION = 'v1';

export const ROUTES = {
  properties: '/api/v1/properties',
  property: (id: string) => `/api/v1/properties/${encodeURIComponent(id)}`,
  availability: (id: string) => `/api/v1/properties/${encodeURIComponent(id)}/availability`,
  rates: (id: string) => `/api/v1/properties/${encodeURIComponent(id)}/rates`,
  quote: '/api/v1/quote',
  bookings: '/api/v1/bookings',
  booking: (ref: string) => `/api/v1/bookings/${encodeURIComponent(ref)}`,
  inquiries: '/api/v1/inquiries',
  promotions: '/api/v1/promotions',
  promotionRules: '/api/v1/promotions/rules',
  notify: '/api/v1/promotions/notify',
  loyalty: '/api/v1/loyalty',
  filters: '/api/v1/filters',
  events: '/api/v1/events',
  webhooks: '/api/v1/webhooks',
  ical: (id: string) => `/api/ical/${encodeURIComponent(id)}.ics`,
  icalSync: '/api/ical/sync',
  chat: '/api/chat',
  analytics: '/api/analytics',
  splitTrip: (id: string) => `/api/v1/split-trip/${encodeURIComponent(id)}`,
  openapi: '/api/v1/openapi.json',
} as const;

export interface PropertyQuery {
  checkIn?: ISODate;
  checkOut?: ISODate;
  guests?: number;
  area?: AreaFilter;
  kind?: KindFilter;
  bedrooms?: number;
  bathrooms?: number;
  maxBudget?: number;
  features?: FeatureKey[];
  deep?: string[];
}

export interface QuoteRequest {
  propertyId: string;
  checkIn: ISODate;
  checkOut: ISODate;
  guestEmail?: string;
}

export type QuoteResponse = Quote & { freeCancelUntil: ISODate | null; available: boolean };

export interface AvailabilityResponse {
  propertyId: string;
  from: ISODate;
  to: ISODate;
  blockedDates: ISODate[];
  unbookedDates: ISODate[];
  lastSyncedAt: string | null;
}

export interface RatesUpdate {
  nightlyRate?: number;
  cleaningFee?: number;
  seasonalRates?: SeasonalRate[];
}

export interface PromotionsResponse {
  config: AutoRewardsConfig;
  today: ISODate;
  windowEnd: ISODate;
  offers: UnbookedOffer[];
}

export interface NotifyBody {
  name: string;
  channel: NotifyChannel;
  contact: string;
  from: ISODate;
  to: ISODate;
  area?: AreaFilter;
  guests?: number;
}

export interface InquiryBody {
  propertyId?: string;
  checkIn?: ISODate;
  checkOut?: ISODate;
  guests?: number;
  name: string;
  contact: string;
  message: string;
  source?: string;
}

export interface FiltersResponse {
  areas: { key: AreaFilter; name: string }[];
  features: FeatureKey[];
  deep: { section: DeepSectionKey; options: string[] }[];
  guests: { min: number; max: number };
  rooms: { max: number };
  budget: { min: number; max: number; step: number; currency: 'EGP' };
}

export type WebhookEvent = 'property.updated' | 'availability.updated' | 'rates.updated' | 'booking.created' | 'booking.confirmed' | 'booking.cancelled' | 'promotions.updated';

export interface WebhookSubscription {
  id: string;
  url: string;
  events: WebhookEvent[];
  /** HMAC-SHA256 secret; deliveries carry `X-PP-Signature: sha256=<hex>` over the raw body. */
  secret?: string;
  createdAt: string;
}

export interface ChatRequest {
  sessionId?: string;
  message: string;
  locale: string;
  channel?: 'web' | 'whatsapp-inapp';
}

export interface ChatReply {
  sessionId: string;
  reply: string;
  /** Structured suggestions the UI can render as buttons (e.g. a stay to book). */
  actions: ChatAction[];
  /** 'claude' when the Claude API answered, 'offline' when the built-in fallback did. */
  engine: 'claude' | 'offline';
}

export type ChatAction =
  | { type: 'view'; propertyId: string; checkIn?: ISODate; checkOut?: ISODate }
  | { type: 'book'; propertyId: string; checkIn: ISODate; checkOut: ISODate; guests: number; total: number };

export interface SplitTripResponse {
  propertyId: string;
  checkIn: ISODate;
  checkOut: ISODate;
  basePrice: number;
  updatedAt: string;
}

/** The operations every client relies on. `apiClient` implements it over HTTP with a local fallback. */
export interface PerfectPropertiesApi {
  listProperties(q?: PropertyQuery): Promise<Property[]>;
  getProperty(id: string): Promise<Property | null>;
  availability(id: string, from?: ISODate, to?: ISODate): Promise<AvailabilityResponse>;
  quote(req: QuoteRequest): Promise<QuoteResponse>;
  createBooking(req: BookingRequest): Promise<Booking>;
  promotions(): Promise<PromotionsResponse>;
  notifyMe(body: NotifyBody): Promise<NotifyRequest>;
  loyalty(email: string): Promise<NightRewardsStatus & { rule: NightRewardsConfig }>;
  splitTrip(propertyId: string): Promise<SplitTripResponse | null>;
  chat(req: ChatRequest): Promise<ChatReply>;
}

/** Thin typed HTTP client for partners (server-to-server). */
export class PartnerApiClient {
  constructor(private baseUrl: string, private apiKey?: string, private fetchImpl: typeof fetch = fetch) {}
  private async call<T>(path: string, init: RequestInit = {}): Promise<T> {
    const res = await this.fetchImpl(this.baseUrl.replace(/\/$/, '') + path, {
      ...init,
      headers: { 'Content-Type': 'application/json', ...(this.apiKey ? { Authorization: `Bearer ${this.apiKey}` } : {}), ...(init.headers ?? {}) },
    });
    if (!res.ok) throw new Error(`${res.status} ${(await res.text()).slice(0, 200)}`);
    return (await res.json()) as T;
  }
  listProperties(q: PropertyQuery = {}) {
    const p = new URLSearchParams();
    Object.entries(q).forEach(([k, v]) => v !== undefined && p.set(k, Array.isArray(v) ? v.join(',') : String(v)));
    return this.call<{ data: Property[] }>(`${ROUTES.properties}?${p}`).then((r) => r.data);
  }
  availability(id: string, from?: ISODate, to?: ISODate) {
    return this.call<AvailabilityResponse>(`${ROUTES.availability(id)}?${new URLSearchParams({ ...(from ? { from } : {}), ...(to ? { to } : {}) })}`);
  }
  quote(req: QuoteRequest) { return this.call<QuoteResponse>(ROUTES.quote, { method: 'POST', body: JSON.stringify(req) }); }
  createBooking(req: BookingRequest) { return this.call<Booking>(ROUTES.bookings, { method: 'POST', body: JSON.stringify(req) }); }
  confirmBooking(ref: string) { return this.call<Booking>(`${ROUTES.booking(ref)}/confirm`, { method: 'POST' }); }
  cancelBooking(ref: string) { return this.call<Booking>(`${ROUTES.booking(ref)}/cancel`, { method: 'POST' }); }
  setAvailability(id: string, body: { block?: ISODate[]; unblock?: ISODate[] }) { return this.call<AvailabilityResponse>(ROUTES.availability(id), { method: 'PUT', body: JSON.stringify(body) }); }
  inquiry(body: InquiryBody) { return this.call<{ id: string }>(ROUTES.inquiries, { method: 'POST', body: JSON.stringify(body) }); }
  setRates(id: string, body: RatesUpdate) { return this.call<Property>(ROUTES.rates(id), { method: 'PUT', body: JSON.stringify(body) }); }
  subscribe(url: string, events: WebhookEvent[], secret?: string) { return this.call<WebhookSubscription>(ROUTES.webhooks, { method: 'POST', body: JSON.stringify({ url, events, secret }) }); }
}
