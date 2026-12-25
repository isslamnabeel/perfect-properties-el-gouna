/**
 * Business operations, written once. Used by:
 *  - server/ (Hono REST API, webhooks, chatbot tools)
 *  - src/services/apiClient.ts in-browser fallback (static preview with no API)
 *  - a future Expo / React Native app (through the REST API)
 */
import { freeCancelUntil, isFree, mergeBlocked } from './availability';
import { addDays, cairoToday, isISODate, nightsBetween, nightsOf } from './dates';
import { LOYALTY_DISCOUNTS_ENABLED, nightRewardsCredit, nightRewardsStatus, NIGHT_REWARDS } from './loyalty';
import { quote } from './pricing';
import { activePromotions, clampWindow, unbookedDates, unbookedOffers, type AutoRewardsConfig } from './promotions/autoRewards';
import { searchProperties } from './search';
import type { Store } from './store';
import type { AddOnService, Booking, GuestInfo, ISODate, NotifyChannel, NotifyRequest, Property, Quote, SearchState, SeasonalRate } from './types';

export class ServiceError extends Error {
  constructor(public code: 'not_found' | 'invalid' | 'unavailable', message: string) {
    super(message);
  }
}

export interface BookingRequest {
  propertyId: string;
  checkIn: ISODate;
  checkOut: ISODate;
  guests: number;
  guest: GuestInfo;
  addOns?: AddOnService[];
  source?: Booking['source'];
  /** 'preview' (default): reserve nothing, no payment. 'confirmed' only from trusted callers. */
  status?: 'preview' | 'confirmed';
}

const id = (prefix: string) => `${prefix}${Date.now().toString(36).toUpperCase()}${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
const emailOk = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);

export function createService(store: Store, clock: () => ISODate = () => cairoToday()) {
  const withUnbooked = async (p: Property): Promise<Property> => {
    const promo = activePromotions(await store.getPromotions());
    return {
      ...p,
      kind: p.kind ?? 'apartment',
      beds: p.beds ?? p.bedrooms,
      photos: (p.photos ?? []).map((ph) => (typeof ph === 'string' ? { url: ph, room: null } : ph)),
      amenities: p.amenities ?? [],
      unbookedDates: unbookedDates(p.blockedDates, clock(), promo.windowDays),
    };
  };

  const requireProperty = async (pid: string) => {
    const p = await store.getProperty(pid);
    if (!p) throw new ServiceError('not_found', `No property ${pid}`);
    return p;
  };

  const checkStay = (checkIn: unknown, checkOut: unknown) => {
    if (!isISODate(checkIn) || !isISODate(checkOut)) throw new ServiceError('invalid', 'checkIn and checkOut must be YYYY-MM-DD');
    if (checkOut <= checkIn) throw new ServiceError('invalid', 'checkOut must be after checkIn');
    if (checkIn < clock()) throw new ServiceError('invalid', 'checkIn is in the past');
    if (nightsBetween(checkIn, checkOut) > 60) throw new ServiceError('invalid', 'Stays are limited to 60 nights');
  };

  /** Nights booked by a guest (by email) and Night Rewards used, from confirmed bookings. */
  const guestHistory = async (email: string) => {
    const mine = (await store.listBookings()).filter((b) => b.status === 'confirmed' && b.guest.email.toLowerCase() === email.toLowerCase());
    return { nights: mine.reduce((n, b) => n + b.quote.nights, 0), rewardsUsed: mine.filter((b) => b.quote.loyaltyCredit > 0).length };
  };

  const svc = {
    async listProperties(s?: Partial<SearchState>): Promise<Property[]> {
      const all = await Promise.all((await store.listProperties()).map(withUnbooked));
      if (!s) return all;
      const state: SearchState = { checkIn: null, checkOut: null, guests: 1, area: 'all', kind: 'all', bedrooms: 0, bathrooms: 0, maxBudget: Infinity, features: [], deep: [], ...s };
      return searchProperties(all, state);
    },

    async getProperty(pid: string) {
      const p = await store.getProperty(pid);
      return p ? withUnbooked(p) : null;
    },

    async availability(pid: string, from?: ISODate, to?: ISODate) {
      const p = await withUnbooked(await requireProperty(pid));
      const f = from ?? clock();
      const t = to ?? addDays(f, 90);
      return { propertyId: pid, from: f, to: t, blockedDates: p.blockedDates.filter((d) => d >= f && d < t), unbookedDates: p.unbookedDates, lastSyncedAt: p.lastSyncedAt };
    },

    async quote(pid: string, checkIn: ISODate, checkOut: ISODate, guestEmail?: string): Promise<Quote & { freeCancelUntil: ISODate | null; available: boolean }> {
      checkStay(checkIn, checkOut);
      const p = await requireProperty(pid);
      const promotions = activePromotions(await store.getPromotions());
      let loyaltyCredit = 0;
      if (LOYALTY_DISCOUNTS_ENABLED && guestEmail && emailOk(guestEmail)) {
        const h = await guestHistory(guestEmail);
        if (nightRewardsStatus(h.nights, h.rewardsUsed).eligible) {
          const pre = quote(p, checkIn, checkOut, { today: clock(), promotions });
          loyaltyCredit = nightRewardsCredit(pre.base - pre.discount, (pre.base - pre.discount) / pre.nights, NIGHT_REWARDS);
        }
      }
      const q = quote(p, checkIn, checkOut, { today: clock(), promotions, loyaltyCredit });
      const cx = freeCancelUntil(p, checkIn);
      return { ...q, freeCancelUntil: cx >= clock() ? cx : null, available: isFree(p, checkIn, checkOut) };
    },

    async createBooking(req: BookingRequest): Promise<Booking> {
      checkStay(req.checkIn, req.checkOut);
      const p = await requireProperty(req.propertyId);
      if (!req.guest?.name?.trim() || !emailOk(req.guest.email ?? '') || !(req.guest.phone ?? '').trim()) throw new ServiceError('invalid', 'Guest name, a valid email and a phone are required');
      if (!(req.guests >= 1 && req.guests <= p.maxGuests)) throw new ServiceError('invalid', `This home sleeps up to ${p.maxGuests}`);
      if (!isFree(p, req.checkIn, req.checkOut)) throw new ServiceError('unavailable', 'These dates are no longer free');
      const q = await svc.quote(p.id, req.checkIn, req.checkOut, req.guest.email);
      const { freeCancelUntil: _f, available: _a, ...plain } = q;
      void _f; void _a;
      const booking: Booking = {
        ref: id('PP-'),
        propertyId: p.id,
        checkIn: req.checkIn,
        checkOut: req.checkOut,
        guests: req.guests,
        guest: { ...req.guest, name: req.guest.name.trim() },
        quote: plain,
        addOns: req.addOns ?? [],
        status: req.status ?? 'preview',
        source: req.source ?? 'web',
        createdAt: new Date().toISOString(),
      };
      await store.saveBooking(booking);
      if (booking.status === 'confirmed') {
        await store.saveProperty({ ...p, blockedDates: mergeBlocked(p.blockedDates, nightsOf(req.checkIn, req.checkOut)) });
        store.emit({ type: 'availability.updated', propertyId: p.id });
      }
      store.emit({ type: 'booking.created', ref: booking.ref, propertyId: p.id });
      return booking;
    },

    async getBooking(ref: string) {
      return store.getBooking(ref);
    },

    async listBookings(status?: Booking['status']) {
      const all = await store.listBookings();
      return all.filter((b) => !status || b.status === status).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    },

    /** Team or channel manager accepts a booking request: blocks its nights everywhere. */
    async confirmBooking(ref: string) {
      const b = await store.getBooking(ref);
      if (!b) throw new ServiceError('not_found', `No booking ${ref}`);
      if (b.status === 'confirmed') return b;
      if (b.status === 'cancelled') throw new ServiceError('invalid', 'This booking was cancelled');
      const p = await requireProperty(b.propertyId);
      if (!isFree(p, b.checkIn, b.checkOut)) throw new ServiceError('unavailable', 'These dates are no longer free');
      const updated: Booking = { ...b, status: 'confirmed' };
      await store.saveBooking(updated);
      await store.saveProperty({ ...p, blockedDates: mergeBlocked(p.blockedDates, nightsOf(b.checkIn, b.checkOut)) });
      store.emit({ type: 'availability.updated', propertyId: p.id });
      store.emit({ type: 'booking.confirmed', ref, propertyId: p.id });
      return updated;
    },

    async cancelBooking(ref: string) {
      const b = await store.getBooking(ref);
      if (!b) throw new ServiceError('not_found', `No booking ${ref}`);
      const updated: Booking = { ...b, status: 'cancelled' };
      await store.saveBooking(updated);
      if (b.status === 'confirmed') {
        const p = await requireProperty(b.propertyId);
        const freed = new Set(nightsOf(b.checkIn, b.checkOut));
        await store.saveProperty({ ...p, blockedDates: p.blockedDates.filter((d) => !freed.has(d)) });
        store.emit({ type: 'availability.updated', propertyId: p.id });
      }
      store.emit({ type: 'booking.cancelled', ref, propertyId: b.propertyId });
      return updated;
    },

    /* ---- channel manager: rates and availability (single source of truth) ---- */
    async setRates(pid: string, body: { nightlyRate?: number; seasonalRates?: SeasonalRate[]; cleaningFee?: number }) {
      const p = await requireProperty(pid);
      const next = { ...p };
      if (body.nightlyRate !== undefined) {
        if (!(body.nightlyRate > 0)) throw new ServiceError('invalid', 'nightlyRate must be > 0');
        next.nightlyRate = Math.round(body.nightlyRate);
      }
      if (body.cleaningFee !== undefined) next.cleaningFee = Math.max(0, Math.round(body.cleaningFee));
      if (body.seasonalRates) {
        for (const s of body.seasonalRates) if (!isISODate(s.from) || !isISODate(s.to) || s.to <= s.from || !(s.nightlyRate > 0)) throw new ServiceError('invalid', 'Bad seasonal rate');
        next.seasonalRates = body.seasonalRates;
      }
      await store.saveProperty(next);
      store.emit({ type: 'rates.updated', propertyId: pid });
      return next;
    },

    async setBlocked(pid: string, body: { block?: ISODate[]; unblock?: ISODate[] }) {
      const p = await requireProperty(pid);
      const un = new Set(body.unblock ?? []);
      const blockedDates = mergeBlocked(p.blockedDates.filter((d) => !un.has(d)), (body.block ?? []).filter(isISODate));
      await store.saveProperty({ ...p, blockedDates });
      store.emit({ type: 'availability.updated', propertyId: pid });
      return withUnbooked({ ...p, blockedDates });
    },

    /* ---- promotions umbrella ---- */
    async promotions() {
      const config = activePromotions(await store.getPromotions());
      const props = await store.listProperties();
      return { config, today: clock(), windowEnd: addDays(clock(), clampWindow(config.windowDays)), offers: unbookedOffers(props, clock(), config) };
    },

    async setPromotions(c: AutoRewardsConfig) {
      const next = activePromotions({ ...c, windowDays: clampWindow(c.windowDays) });
      await store.savePromotions(next);
      store.emit({ type: 'promotions.updated' });
      return next;
    },

    async notifyMe(body: { name: string; channel: NotifyChannel; contact: string; from: ISODate; to: ISODate; area?: NotifyRequest['area']; guests?: number }) {
      if (!['whatsapp', 'email', 'call'].includes(body.channel)) throw new ServiceError('invalid', 'channel must be whatsapp, email or call');
      if (body.channel === 'email' ? !emailOk(body.contact) : !/^\+?[0-9 ()-]{7,20}$/.test(body.contact ?? '')) throw new ServiceError('invalid', 'Check the contact detail');
      if (!isISODate(body.from) || !isISODate(body.to) || body.to < body.from) throw new ServiceError('invalid', 'Check the dates');
      const n: NotifyRequest = { id: id('N-'), name: (body.name ?? '').trim(), channel: body.channel, contact: body.contact.trim(), from: body.from, to: body.to, area: body.area ?? 'all', guests: body.guests ?? 2, createdAt: new Date().toISOString(), notifiedAt: null };
      await store.saveNotify(n);
      return n;
    },

    /** Requests whose window now has free nights; the server sends the alerts. */
    async dueNotifications() {
      const props = await store.listProperties();
      const today = clock();
      const promo = activePromotions(await store.getPromotions());
      return (await store.listNotify())
        .filter((n) => !n.notifiedAt)
        .map((n) => ({
          request: n,
          matches: props.filter((p) => (n.area === 'all' || p.area === n.area) && p.maxGuests >= n.guests && unbookedDates(p.blockedDates, today, promo.windowDays).some((d) => d >= n.from && d <= n.to)).map((p) => p.id),
        }))
        .filter((x) => x.matches.length);
    },

    async loyalty(email: string) {
      if (!emailOk(email)) throw new ServiceError('invalid', 'A valid email is required');
      const h = await guestHistory(email);
      return { ...nightRewardsStatus(h.nights, h.rewardsUsed), rule: NIGHT_REWARDS };
    },
  };
  return svc;
}

export type PerfectPropertiesService = ReturnType<typeof createService>;
