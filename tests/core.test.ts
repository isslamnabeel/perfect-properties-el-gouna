import { describe, expect, it } from 'vitest';
import { addDays } from '../src/core/dates';
import { quote } from '../src/core/pricing';
import { AUTOMATIC_DISCOUNTS_ENABLED, DEFAULT_AUTO_REWARDS, gaps, promotedNights, unbookedDates, unbookedOffers, WINDOW_MAX_DAYS, type AutoRewardsConfig } from '../src/core/promotions/autoRewards';
import { D1Store, type D1Database, type D1PreparedStatement } from '../server/d1';
import { nightRewardsStatus } from '../src/core/loyalty';
import { buildParties, defaultRooms, splitTrip, suggestAssignment } from '../src/core/splitTrip';
import { createService } from '../src/core/service';
import { MemoryStore } from '../src/core/store';
import { buildSampleProperties } from '../src/data/properties';
import { imgSrc } from '../src/data/images';
import { matches } from '../src/core/search';
import { BUDGET_MAX } from '../src/core/search';
import { blockedFromEvents, generateIcs, parseIcs } from '../src/services/icalSync';
import { loadEvents, validateEvent } from '../src/services/eventsFeed';

const TODAY = '2026-12-19';
const props = () => buildSampleProperties(TODAY);

describe('Auto Rewards', () => {
  it('caps the unbooked window at 6 weeks', () => {
    expect(unbookedDates([], TODAY, 90)).toHaveLength(WINDOW_MAX_DAYS);
    expect(unbookedDates([], TODAY, 1)).toHaveLength(28);
  });
  it('groups free nights into gaps', () => {
    expect(gaps(['2026-12-20', '2026-12-21', '2026-12-25'])).toEqual([
      { start: '2026-12-20', end: '2026-12-22', nights: 2 },
      { start: '2026-12-25', end: '2026-12-26', nights: 1 },
    ]);
  });
  it('keeps automatic discounts off, even if an old Last-Minute 30% rule is passed in', () => {
    expect(AUTOMATIC_DISCOUNTS_ENABLED).toBe(false);
    expect(DEFAULT_AUTO_REWARDS.rules).toEqual([]);
    const oldLastMinute: AutoRewardsConfig = {
      windowDays: 28,
      rules: [{ id: 'last-minute', label: 'Last-Minute', enabled: true, withinDays: 7, minGapNights: 1, maxGapNights: 42, discountPct: 30, priority: 10 }],
    };
    const blocked = [addDays(TODAY, 3), addDays(TODAY, 4)];
    expect(promotedNights({ blockedDates: blocked }, TODAY).size).toBe(0);
    expect(promotedNights({ blockedDates: blocked }, TODAY, oldLastMinute).size).toBe(0);
  });
  it('lists no automatic discount offers', () => {
    expect(unbookedOffers(props(), TODAY)).toEqual([]);
    expect(unbookedOffers(props(), TODAY, {
      windowDays: 28,
      rules: [{ id: 'last-minute', label: 'Last-Minute', enabled: true, withinDays: 7, minGapNights: 1, maxGapNights: 42, discountPct: 30, priority: 10 }],
    })).toEqual([]);
  });
});

describe('pricing', () => {
  it('adds cleaning and a 5% service fee to the full regular nights', () => {
    const p = props().find((x) => x.id === 'p3')!;
    const q = quote(p, '2027-01-10', '2027-01-12', { today: TODAY, promotions: DEFAULT_AUTO_REWARDS });
    expect(q.base).toBe(29000);
    expect(q.discount).toBe(0);
    expect(q.loyaltyCredit).toBe(0);
    expect(q.service).toBe(1450);
    expect(q.total).toBe(29000 + 900 + 1450);
  });
  it('charges the full regular price on last-minute nights', () => {
    const p = props().find((x) => x.id === 'mb1-2-102')!;
    const q = quote(p, TODAY, addDays(TODAY, 2), {
      today: TODAY,
      promotions: { windowDays: 28, rules: [{ id: 'last-minute', label: 'Last-Minute', enabled: true, withinDays: 7, minGapNights: 1, maxGapNights: 42, discountPct: 30, priority: 10 }] },
    });
    expect(q.discount).toBe(0);
    expect(q.lines.every((l) => l.discountPct === 0 && l.price === l.rate)).toBe(true);
    expect(q.total).toBe(q.base + q.cleaning + q.service);
  });
  it('uses seasonal rates', () => {
    const p = props().find((x) => x.id === 'p3')!;
    const q = quote(p, '2026-12-31', '2027-01-01', { today: TODAY });
    expect(q.lines[0].rate).toBe(18100);
  });
});

describe('service (single source of truth)', () => {
  it('rejects a booking over booked nights and blocks nights once confirmed', async () => {
    const store = new MemoryStore(props());
    const svc = createService(store, () => TODAY);
    const guest = { name: 'A', email: 'a@example.com', phone: '1' };
    await expect(svc.createBooking({ propertyId: 'p2', checkIn: TODAY, checkOut: addDays(TODAY, 2), guests: 2, guest })).rejects.toThrow();
    const b = await svc.createBooking({ propertyId: 'p2', checkIn: addDays(TODAY, 20), checkOut: addDays(TODAY, 22), guests: 2, guest, status: 'confirmed' });
    expect(b.ref).toMatch(/^PP-/);
    expect((await svc.availability('p2')).blockedDates).toContain(addDays(TODAY, 21));
  });
  it('emits a change event when rates change', async () => {
    const store = new MemoryStore(props());
    const events: string[] = [];
    store.onChange((e) => events.push(e.type));
    await createService(store, () => TODAY).setRates('p1', { nightlyRate: 7000 });
    expect(events).toContain('rates.updated');
  });
  it('tracks Night Rewards', () => {
    expect(nightRewardsStatus(7, 0).eligible).toBe(true);
    expect(nightRewardsStatus(5, 0).nightsToNext).toBe(2);
  });
  it('returns no promotion offers and full quotes even if the store still has the old Last-Minute rule', async () => {
    const store = new MemoryStore(props());
    await store.savePromotions({
      windowDays: 28,
      rules: [{ id: 'last-minute', label: 'Last-Minute', enabled: true, withinDays: 7, minGapNights: 1, maxGapNights: 42, discountPct: 30, priority: 10 }],
    });
    const svc = createService(store, () => TODAY);
    const promo = await svc.promotions();
    expect(promo.config.rules).toEqual([]);
    expect(promo.offers).toEqual([]);
    const q = await svc.quote('mb1-2-102', TODAY, addDays(TODAY, 2));
    expect(q.discount).toBe(0);
    expect(q.loyaltyCredit).toBe(0);
    expect(q.lines.every((l) => l.discountPct === 0 && l.price === l.rate)).toBe(true);
  });
});

function memoryD1(seed: Record<string, unknown> = {}): D1Database {
  const rows = new Map<string, string>(Object.entries(seed).map(([k, v]) => [k, JSON.stringify(v)]));
  const key = (ns: unknown, id: unknown) => `${ns}:${id}`;
  return {
    prepare(sql: string) {
      let binds: unknown[] = [];
      const stmt: D1PreparedStatement = {
        bind(...values: unknown[]) { binds = values; return stmt; },
        async first<T>() {
          if (sql.includes('SELECT v FROM records')) {
            const v = rows.get(key(binds[0], binds[1]));
            return (v ? { v } : null) as T | null;
          }
          return null;
        },
        async all<T>() {
          if (sql.includes('FROM records WHERE ns')) {
            const ns = String(binds[0]);
            return { results: [...rows.entries()].filter(([k]) => k.startsWith(`${ns}:`)).map(([, v]) => ({ v })) as T[] };
          }
          return { results: [] as T[] };
        },
        async run() {
          if (sql.includes('INSERT INTO records')) rows.set(key(binds[0], binds[1]), String(binds[2]));
          return { meta: { changes: 1 } };
        },
      };
      return stmt;
    },
    async batch(statements: D1PreparedStatement[]) {
      for (const s of statements) await s.run();
      return [];
    },
  };
}

describe('D1 promotions boot', () => {
  it('rewrites a seeded Last-Minute 30% row so promotions return no offers', async () => {
    const db = memoryD1({
      'config:promotions': {
        windowDays: 28,
        rules: [{ id: 'last-minute', label: 'Last-Minute', enabled: true, withinDays: 7, minGapNights: 1, maxGapNights: 42, discountPct: 30, priority: 10 }],
      },
      'property:p1': props().find((p) => p.id === 'p1'),
    });
    const store = new D1Store(db);
    await store.ensureSeeded();
    const saved = await store.getPromotions();
    expect(saved.rules).toEqual([]);
    const promo = await createService(store, () => TODAY).promotions();
    expect(promo.offers).toEqual([]);
    expect(promo.config.rules).toEqual([]);
  });
});

describe('iCal', () => {
  it('round-trips blocked nights', () => {
    const ics = generateIcs({ id: 'p1', name: 'Lagoon Loft', blockedDates: ['2027-01-02', '2027-01-03', '2027-01-07'] });
    const ev = parseIcs(ics);
    expect(ev).toHaveLength(2);
    expect(blockedFromEvents(ev)).toEqual(['2027-01-02', '2027-01-03', '2027-01-07']);
  });
  it('reads Airbnb-style folded feeds with DATE-TIME values', () => {
    const feed = 'BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nDTSTART;VALUE=DATE:20270105\r\nDTEND;VALUE=DATE:20270108\r\nSUMMARY:Reserved\r\n  (Airbnb)\r\nUID:abc\r\nEND:VEVENT\r\nBEGIN:VEVENT\r\nDTSTART:20270110T140000Z\r\nDTEND:20270111T100000Z\r\nEND:VEVENT\r\nEND:VCALENDAR';
    expect(blockedFromEvents(parseIcs(feed))).toEqual(['2027-01-05', '2027-01-06', '2027-01-07', '2027-01-10']);
  });
});

describe('Split the Trip', () => {
  it('shares add up exactly to the base price and master costs more than small', () => {
    const parties = buildParties({ families: 1, couples: 1, singles: 1, children: 1 });
    const rooms = defaultRooms(3);
    const r = splitTrip(30000, parties, rooms, suggestAssignment(parties, rooms));
    expect(r.shares.reduce((n, s) => n + s.amount, 0)).toBe(30000);
    const fam = r.shares.find((s) => s.type === 'family')!;
    const single = r.shares.find((s) => s.type === 'single')!;
    expect(fam.roomTier).toBe('master');
    expect(fam.amount).toBeGreaterThan(single.amount);
  });
  it('splits a shared room between its parties', () => {
    const parties = buildParties({ families: 0, couples: 0, singles: 2, children: 0 });
    const rooms = defaultRooms(1);
    const r = splitTrip(1000, parties, rooms, { 'single-1': 'room-1', 'single-2': 'room-1' });
    expect(r.shares.every((s) => s.shared && s.amount === 500)).toBe(true);
  });
});

describe('events feed contract', () => {
  it('validates entries and hides past events', () => {
    expect(validateEvent({ id: 'x', category: 'parties', title: 't', summary: 's', date: '2027-01-01', venue: 'v', area: 'a', sourceUrl: 'http://x', sourceName: 'x' })).toBe(false);
    expect(loadEvents('2030-01-01')).toHaveLength(0);
    expect(loadEvents('2026-12-01').length).toBeGreaterThan(0);
  });
});

describe('El Gouna catalogue', () => {
  it('keeps the nine sample homes and adds 55 cleaned units', () => {
    const all = props();
    expect(all.filter((p) => p.id.startsWith('p'))).toHaveLength(9);
    expect(all.filter((p) => p.id.startsWith('g'))).toHaveLength(55);
    expect(new Set(all.map((p) => p.id)).size).toBe(all.length);
    expect(all.find((p) => p.id === 'p1')?.text.en.name).toBe('Lagoon Loft');
  });
  it('strips marketplace branding, host names and town-access boilerplate', () => {
    const banned = /airbnb|nest in|cl[eé]mence|superhost|qr code|orascom|passport|national id|other things to note/i;
    for (const p of props().filter((x) => x.id.startsWith('g'))) {
      const blob = JSON.stringify(p.text);
      expect(blob, p.id).not.toMatch(banned);
      expect(p.photos.length).toBeGreaterThan(0);
      expect(p.photos.every((ph) => ph.url.startsWith('https://'))).toBe(true);
      expect(p.image.startsWith('https://')).toBe(true);
      expect(p.image).toBe(p.photos[0].url);
      expect(p.text.en.description.length).toBeGreaterThan(40);
      expect(p.text.ar.description.length).toBeGreaterThan(20);
    }
  });
  it('filters by type, bedrooms and neighbourhood', () => {
    const all = props();
    const base = { checkIn: null, checkOut: null, guests: 2, area: 'all' as const, kind: 'all' as const, bedrooms: 0, bathrooms: 0, maxBudget: BUDGET_MAX, features: [], deep: [] };
    expect(all.filter((p) => matches(p, { ...base, kind: 'villa' })).every((p) => p.kind === 'villa')).toBe(true);
    expect(all.filter((p) => matches(p, { ...base, area: 'kamaran' })).length).toBeGreaterThan(0);
    expect(all.filter((p) => matches(p, { ...base, bedrooms: 4 })).every((p) => p.bedrooms >= 4)).toBe(true);
  });
  it('requests smaller card images and 2560px gallery images', () => {
    const unit = props().find((p) => p.id.startsWith('g'))!;
    const photo = unit.image;
    expect(imgSrc(photo, 720)).toContain('im_w=720');
    expect(imgSrc(photo, 2560)).toContain('im_w=2560');
    expect(imgSrc('lagoon-2')).toBe('/img/lagoon-2.webp');
    expect(unit.photos[0].url).toBe(unit.image);
    expect(unit.text.en.details?.length ?? 0).toBeGreaterThan(80);
  });
  it('keeps every catalogue photo in source order with room captions', async () => {
    const { readFileSync } = await import('node:fs');
    const catalog = JSON.parse(readFileSync('src/data/catalog.json', 'utf8')) as { id: string; image: string; photos: { url: string; room: string | null }[]; text: { en: { details?: string; space?: string } } }[];
    expect(catalog).toHaveLength(55);
    expect(catalog.reduce((n, u) => n + u.photos.length, 0)).toBe(1961);
    for (const unit of catalog) {
      expect(unit.photos[0].url).toBe(unit.image);
      expect(unit.photos.every((p) => p.url.includes('muscache.com') && !p.url.includes('?'))).toBe(true);
      expect(unit.text.en.details?.length ?? 0).toBeGreaterThan(40);
    }
    const withRooms = catalog.filter((u) => u.photos.some((p) => p.room));
    expect(withRooms.length).toBeGreaterThan(50);
  });
});

describe('booking requests', () => {
  it('a request does not block nights until confirmed', async () => {
    const store = new MemoryStore(props());
    const svc = createService(store, () => TODAY);
    const guest = { name: 'A', email: 'a@example.com', phone: '1' };
    const b = await svc.createBooking({ propertyId: 'p2', checkIn: addDays(TODAY, 30), checkOut: addDays(TODAY, 32), guests: 2, guest });
    expect(b.status).toBe('preview');
    expect((await svc.availability('p2')).blockedDates).not.toContain(addDays(TODAY, 30));
    await svc.confirmBooking(b.ref);
    expect((await svc.availability('p2')).blockedDates).toContain(addDays(TODAY, 30));
    expect((await svc.listBookings('confirmed')).map((x) => x.ref)).toContain(b.ref);
  });
});
