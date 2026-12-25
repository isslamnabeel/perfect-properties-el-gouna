/**
 * Perfect Properties API (Hono). Runtime-agnostic: Node (server/node.ts), Cloudflare Workers,
 * Vercel or Bun can serve `createApp()`. Every client (website, Expo app, chatbot, channel
 * managers, OTAs, partners) uses these same endpoints. Contract: src/services/partnerApi.ts.
 */
import { Hono, type Context } from 'hono';
import { cors } from 'hono/cors';
import { timingSafeEqual } from 'node:crypto';
import { createService, ServiceError } from '../src/core/service';
import type { Store } from '../src/core/store';
import {
  adminContractView, applySignature, assertSignaturePng, buildContract, ContractError, DEMO_SIGN_PATH, ensureDemoContract,
  MemoryContractRepo, MemoryContractSettingsRepo, publicContractView,
  type ContractRepo, type ContractSettingsRepo, type CreateContractInput, type SignContractInput,
} from '../src/core/contracts';
import type { AreaFilter, FeatureKey, KindFilter } from '../src/core/types';
import { AREAS } from '../src/data/areas';
import { DEEP_FILTERS } from '../src/data/deepFilters';
import { BUDGET_MAX, BUDGET_MIN, BUDGET_STEP, GUESTS_MAX, GUESTS_MIN, ROOMS_MAX } from '../src/core/search';
import { loadEvents } from '../src/services/eventsFeed';
import { generateIcs, syncProperty } from '../src/services/icalSync';
import { langFromAcceptLanguage } from '../src/i18n/detect';
import type { ChatRequest, FiltersResponse, WebhookEvent } from '../src/services/partnerApi';
import { Analytics, type AnalyticsBackend } from './analytics';
import { createChatbot } from './chatbot';
import { defaultTransports, dispatchAddOns, loadProviders } from './dispatch';
import { openapi } from './openapi';
import { Webhooks, type Defer, type WebhookRepo } from './webhooks';

const keys = () => (process.env.PARTNER_API_KEYS ?? '').split(',').map((k) => k.trim()).filter(Boolean);
const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
const bearer = (c: Context) => (c.req.header('authorization') ?? '').replace(/^Bearer\s+/i, '');
const isPartner = (c: Context) => keys().some((k) => same(k, bearer(c)));
const isAdmin = (c: Context) => !!process.env.ADMIN_TOKEN && same(process.env.ADMIN_TOKEN, bearer(c));
/** Local/dev fallback when ADMIN_TOKEN is unset. Production (STORE=d1) stays closed until the secret is set. */
export const DEV_ADMIN_PASSCODE = 'perfect-dev';
export function contractAdminSecret() {
  if (process.env.ADMIN_TOKEN) return process.env.ADMIN_TOKEN;
  // Pages previews have no ADMIN_TOKEN by default; keep the demo passcode so /contract can be tested.
  if (process.env.CF_PAGES) return DEV_ADMIN_PASSCODE;
  if (process.env.STORE === 'd1') return '';
  return DEV_ADMIN_PASSCODE;
}
const isContractAdmin = (c: Context) => {
  const secret = contractAdminSecret();
  return !!secret && same(secret, bearer(c));
};

export interface AppOptions {
  /** Where webhook subscriptions live (default: memory). */
  webhookRepo?: WebhookRepo;
  /** Analytics backend (default: in-memory aggregates + NDJSON file). */
  analytics?: AnalyticsBackend;
  /** Keep background work (webhooks, provider dispatch) alive after the response. */
  defer?: Defer;
  /** Rental-agreement store. Defaults to in-memory so local preview works without D1. */
  contractRepo?: ContractRepo;
  /** First Party signature and other contract settings. Defaults to in-memory. */
  contractSettings?: ContractSettingsRepo;
}

/** Pull every property's Airbnb / Booking.com iCal feed and merge it with direct bookings. */
export async function syncAllIcal(store: Store) {
  const results = [];
  const promo = await store.getPromotions();
  const bookings = await store.listBookings();
  for (const p of await store.listProperties()) {
    if (!p.airbnbIcalUrl && !p.bookingComIcalUrl) continue;
    const direct = bookings.filter((b) => b.propertyId === p.id && b.status === 'confirmed').flatMap((b) => {
      const out: string[] = [];
      for (let d = b.checkIn; d < b.checkOut; d = new Date(Date.parse(d + 'T12:00:00Z') + 864e5).toISOString().slice(0, 10)) out.push(d);
      return out;
    });
    const r = await syncProperty(p, direct, fetch, { windowDays: promo.windowDays });
    await store.saveProperty({ ...p, blockedDates: r.blockedDates, unbookedDates: r.unbookedDates, lastSyncedAt: r.lastSyncedAt });
    store.emit({ type: 'availability.updated', propertyId: p.id });
    results.push(r);
  }
  return results;
}

export function createApp(store: Store, opts: AppOptions = {}) {
  const defer: Defer = opts.defer ?? ((p) => void p);
  const svc = createService(store);
  const hooks = new Webhooks(store, opts.webhookRepo, defer);
  const analytics = opts.analytics ?? new Analytics();
  const chat = createChatbot(store, svc);
  const providers = loadProviders();
  const transports = defaultTransports();
  const contracts = opts.contractRepo ?? new MemoryContractRepo();
  const settings = opts.contractSettings ?? new MemoryContractSettingsRepo();
  const firstPartySig = () => settings.getFirstPartySignature();
  let demoReady: Promise<unknown> | null = null;
  const readyContracts = () => (demoReady ??= ensureDemoContract(contracts));
  const app = new Hono();

  const origins = (process.env.CORS_ORIGINS ?? '').split(',').map((o) => o.trim()).filter(Boolean);
  app.use('/api/*', cors({ origin: (o) => (origins.length ? (origins.includes(o) ? o : null) : o), allowHeaders: ['Content-Type', 'Authorization'], allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'] }));

  app.onError((e, c) => {
    if (e instanceof ServiceError) return c.json({ error: e.message, code: e.code }, e.code === 'not_found' ? 404 : e.code === 'unavailable' ? 409 : 400);
    if (e instanceof ContractError) return c.json({ error: e.message, code: e.code }, e.code === 'not_found' ? 404 : e.code === 'locked' ? 409 : e.code === 'unauthorized' ? 401 : 400);
    console.error(e);
    return c.json({ error: 'Internal error', code: 'internal' }, 500);
  });
  const partnerOnly = (c: Context) => (isPartner(c) || isAdmin(c) ? null : c.json({ error: 'Partner API key required', code: 'unauthorized' }, 401));
  const adminOnly = (c: Context) => (isAdmin(c) ? null : c.json({ error: 'Admin token required', code: 'unauthorized' }, 401));
  const contractAdminOnly = (c: Context) => (isContractAdmin(c) ? null : c.json({ error: 'Admin token required', code: 'unauthorized' }, 401));
  const clientIp = (c: Context) => c.req.header('cf-connecting-ip') ?? c.req.header('x-forwarded-for')?.split(',')[0]?.trim() ?? c.req.header('x-real-ip') ?? null;
  const body = async <T>(c: Context): Promise<T> => { try { return (await c.req.json()) as T; } catch { throw new ServiceError('invalid', 'Body must be JSON'); } };

  app.get('/api/health', (c) => c.json({ ok: true, chat: process.env.ANTHROPIC_API_KEY ? 'claude' : 'offline', locale: langFromAcceptLanguage(c.req.header('accept-language')) }));
  app.get('/api/v1/openapi.json', (c) => c.json(openapi));

  /* ---- properties, filters, availability, pricing ---- */
  app.get('/api/v1/properties', async (c) => {
    const q = c.req.query();
    const list = (s?: string) => (s ? s.split(',').filter(Boolean) : []);
    const hasFilter = Object.keys(q).length > 0;
    const data = await svc.listProperties(hasFilter ? {
      checkIn: q.checkIn ?? null, checkOut: q.checkOut ?? null, guests: Number(q.guests ?? 1), area: (q.area as AreaFilter) ?? 'all',
      kind: (q.kind as KindFilter) ?? 'all',
      bedrooms: Number(q.bedrooms ?? 0), bathrooms: Number(q.bathrooms ?? 0), maxBudget: Number(q.maxBudget ?? Infinity) || Infinity,
      features: list(q.features) as FeatureKey[], deep: list(q.deep),
    } : undefined);
    return c.json({ data, count: data.length, currency: 'EGP' });
  });
  app.get('/api/v1/properties/:id', async (c) => {
    const p = await svc.getProperty(c.req.param('id'));
    return p ? c.json(p) : c.json({ error: 'Not found', code: 'not_found' }, 404);
  });
  app.get('/api/v1/properties/:id/availability', async (c) => c.json(await svc.availability(c.req.param('id'), c.req.query('from'), c.req.query('to'))));
  app.put('/api/v1/properties/:id/availability', async (c) => partnerOnly(c) ?? c.json(await svc.setBlocked(c.req.param('id'), await body(c))));
  app.put('/api/v1/properties/:id/rates', async (c) => partnerOnly(c) ?? c.json(await svc.setRates(c.req.param('id'), await body(c))));
  app.post('/api/v1/quote', async (c) => {
    const b = await body<{ propertyId: string; checkIn: string; checkOut: string; guestEmail?: string }>(c);
    return c.json(await svc.quote(b.propertyId, b.checkIn, b.checkOut, b.guestEmail));
  });
  app.get('/api/v1/filters', (c) => c.json({
    areas: [{ key: 'all', name: 'All Areas' }, ...AREAS.map((a) => ({ key: a.key, name: a.text.en.name }))],
    features: ['sea', 'pool', 'marina', 'golf', 'family', 'kite'],
    deep: DEEP_FILTERS,
    guests: { min: GUESTS_MIN, max: GUESTS_MAX },
    rooms: { max: ROOMS_MAX },
    budget: { min: BUDGET_MIN, max: BUDGET_MAX, step: BUDGET_STEP, currency: 'EGP' },
  } satisfies FiltersResponse));

  /* ---- bookings ---- */
  app.post('/api/v1/bookings', async (c) => {
    const b = await body<Parameters<typeof svc.createBooking>[0]>(c);
    // Only partners/admin may create confirmed bookings (e.g. a channel manager pushing an OTA booking).
    const trusted = isPartner(c) || isAdmin(c);
    const booking = await svc.createBooking({ ...b, status: trusted && b.status === 'confirmed' ? 'confirmed' : 'preview', source: trusted ? b.source ?? 'partner' : b.source === 'chat' || b.source === 'whatsapp' ? b.source : 'web' });
    if (booking.addOns.length) {
      const p = (await svc.getProperty(booking.propertyId))!;
      defer(dispatchAddOns(booking, p, providers, transports).then((r) => r.some((x) => !x.ok) && console.warn('[dispatch]', r)));
    }
    return c.json(booking, 201);
  });
  app.get('/api/v1/bookings/:ref', async (c) => {
    const b = await svc.getBooking(c.req.param('ref'));
    if (!b) return c.json({ error: 'Not found', code: 'not_found' }, 404);
    // Guests see their own booking with ref + email; partners/admin see all.
    if (!(isPartner(c) || isAdmin(c)) && c.req.query('email')?.toLowerCase() !== b.guest.email.toLowerCase()) return c.json({ error: 'Not found', code: 'not_found' }, 404);
    return c.json(b);
  });
  app.post('/api/v1/bookings/:ref/confirm', async (c) => partnerOnly(c) ?? c.json(await svc.confirmBooking(c.req.param('ref'))));
  app.get('/api/admin/bookings', async (c) => adminOnly(c) ?? c.json({ data: await svc.listBookings((c.req.query('status') as never) || undefined) }));
  app.post('/api/v1/bookings/:ref/cancel', async (c) => partnerOnly(c) ?? c.json(await svc.cancelBooking(c.req.param('ref'))));
  app.post('/api/v1/inquiries', async (c) => {
    const b = await body<{ name: string; contact: string; message: string }>(c);
    if (!b.name || !b.contact || !b.message) throw new ServiceError('invalid', 'name, contact and message are required');
    const id = `INQ-${Date.now().toString(36).toUpperCase()}`;
    console.log('[inquiry]', id, JSON.stringify(b).slice(0, 500));
    return c.json({ id }, 201);
  });

  /* ---- promotions umbrella: Auto Rewards, Unbooked Dates, Notify Me; loyalty ---- */
  app.get('/api/v1/promotions', async (c) => c.json(await svc.promotions()));
  app.put('/api/v1/promotions/rules', async (c) => adminOnly(c) ?? c.json(await svc.setPromotions(await body(c))));
  app.post('/api/v1/promotions/notify', async (c) => c.json(await svc.notifyMe(await body(c)), 201));
  app.get('/api/admin/notify', async (c) => adminOnly(c) ?? c.json({ requests: await store.listNotify(), due: await svc.dueNotifications() }));
  app.get('/api/v1/loyalty', async (c) => c.json(await svc.loyalty(c.req.query('email') ?? '')));

  /* ---- split the trip: base price set by admin ---- */
  app.get('/api/v1/split-trip/:id', async (c) => {
    const s = await store.getSplitTrip(c.req.param('id'));
    return s ? c.json(s) : c.json({ error: 'No admin price set', code: 'not_found' }, 404);
  });
  app.put('/api/v1/split-trip/:id', async (c) => {
    const denied = adminOnly(c);
    if (denied) return denied;
    const b = await body<{ checkIn: string; checkOut: string; basePrice: number }>(c);
    if (!(b.basePrice > 0)) throw new ServiceError('invalid', 'basePrice must be > 0');
    const cfg = { propertyId: c.req.param('id'), checkIn: b.checkIn, checkOut: b.checkOut, basePrice: Math.round(b.basePrice), updatedAt: new Date().toISOString() };
    await store.saveSplitTrip(cfg);
    return c.json(cfg);
  });

  /* ---- events feed ---- */
  app.get('/api/v1/events', (c) => c.json({ data: loadEvents() }));

  /* ---- iCal two-way sync ---- */
  app.get('/api/ical/:file', async (c) => {
    const id = c.req.param('file').replace(/\.ics$/, '');
    const p = await svc.getProperty(id);
    if (!p) return c.text('Not found', 404);
    return c.body(generateIcs({ id: p.id, name: p.text.en.name, blockedDates: p.blockedDates }), 200, { 'Content-Type': 'text/calendar; charset=utf-8', 'Cache-Control': 'max-age=300' });
  });
  app.post('/api/ical/sync', async (c) => {
    const denied = partnerOnly(c);
    if (denied) return denied;
    const results = await syncAllIcal(store);
    return c.json({ synced: results.length, results });
  });
  app.put('/api/v1/properties/:id/ical', async (c) => {
    const denied = partnerOnly(c);
    if (denied) return denied;
    const p = await svc.getProperty(c.req.param('id'));
    if (!p) throw new ServiceError('not_found', 'No such property');
    const b = await body<{ airbnbIcalUrl?: string | null; bookingComIcalUrl?: string | null }>(c);
    const ok = (u: unknown) => u === null || u === undefined || (typeof u === 'string' && /^https:\/\//.test(u));
    if (!ok(b.airbnbIcalUrl) || !ok(b.bookingComIcalUrl)) throw new ServiceError('invalid', 'iCal URLs must be https');
    await store.saveProperty({ ...p, airbnbIcalUrl: b.airbnbIcalUrl ?? p.airbnbIcalUrl, bookingComIcalUrl: b.bookingComIcalUrl ?? p.bookingComIcalUrl });
    store.emit({ type: 'property.updated', propertyId: p.id, fields: ['airbnbIcalUrl', 'bookingComIcalUrl'] });
    return c.json({ ok: true });
  });

  /* ---- webhooks (channel managers, partners) ---- */
  app.get('/api/v1/webhooks', async (c) => partnerOnly(c) ?? c.json({ data: await hooks.list() }));
  app.post('/api/v1/webhooks', async (c) => {
    const denied = partnerOnly(c);
    if (denied) return denied;
    const b = await body<{ url: string; events: WebhookEvent[]; secret?: string }>(c);
    try { const { secret: _s, ...sub } = await hooks.add(b.url, b.events ?? [], b.secret); void _s; return c.json(sub, 201); } catch (e) { throw new ServiceError('invalid', (e as Error).message); }
  });
  app.delete('/api/v1/webhooks/:id', async (c) => partnerOnly(c) ?? c.json({ deleted: await hooks.remove(c.req.param('id')) }));

  /* ---- AI concierge ---- */
  app.post('/api/chat', async (c) => {
    const b = await body<ChatRequest>(c);
    if (!b.message?.trim()) throw new ServiceError('invalid', 'message is required');
    return c.json(await chat({ ...b, locale: b.locale ?? langFromAcceptLanguage(c.req.header('accept-language')) }));
  });
  app.get('/api/admin/chats', async (c) => adminOnly(c) ?? c.json({ data: (await store.listChats()).map(({ apiMessages: _a, ...s }) => { void _a; return s; }) }));

  /* ---- analytics ---- */
  app.post('/api/analytics', async (c) => {
    let b: { events?: unknown[]; entry?: string | null } = {};
    try { b = JSON.parse(await c.req.text()); } catch { /* ignore */ }
    const country = c.req.header('cf-ipcountry') ?? c.req.header('x-vercel-ip-country') ?? null;
    const n = await analytics.ingest((b.events ?? []) as never[], { country, entry: b.entry ?? null });
    return c.json({ ok: true, n });
  });
  app.get('/api/admin/analytics', async (c) => adminOnly(c) ?? c.json(await analytics.summary()));

  /* ---- Arabic short-term rental agreements (e-sign) ---- */
  app.get('/api/admin/contracts/meta', async (c) => {
    await readyContracts();
    return c.json({
      configured: !!contractAdminSecret(),
      devFallback: !process.env.ADMIN_TOKEN && (!!process.env.CF_PAGES || process.env.STORE !== 'd1'),
      demoSignPath: DEMO_SIGN_PATH,
    });
  });
  app.post('/api/admin/contracts/login', async (c) => {
    const secret = contractAdminSecret();
    if (!secret) return c.json({ error: 'Admin is not configured. Set ADMIN_TOKEN.', code: 'unauthorized' }, 401);
    const b = await body<{ passcode?: string }>(c);
    if (!b.passcode || !same(secret, b.passcode)) return c.json({ error: 'Wrong passcode', code: 'unauthorized' }, 401);
    return c.json({ ok: true, token: secret });
  });
  app.get('/api/admin/contracts', async (c) => {
    const denied = contractAdminOnly(c);
    if (denied) return denied;
    await readyContracts();
    const sig = await firstPartySig();
    return c.json({ data: (await contracts.list()).map((row) => adminContractView(row, sig)) });
  });
  app.get('/api/admin/contracts/signature', async (c) => {
    const denied = contractAdminOnly(c);
    if (denied) return denied;
    return c.json({ signatureDataUrl: await firstPartySig() });
  });
  app.put('/api/admin/contracts/signature', async (c) => {
    const denied = contractAdminOnly(c);
    if (denied) return denied;
    const b = await body<{ signatureDataUrl?: string }>(c);
    assertSignaturePng(b.signatureDataUrl ?? '');
    await settings.saveFirstPartySignature(b.signatureDataUrl!);
    return c.json({ signatureDataUrl: b.signatureDataUrl });
  });
  app.post('/api/admin/contracts/demo/reset', async (c) => {
    const denied = contractAdminOnly(c);
    if (denied) return denied;
    const demo = await ensureDemoContract(contracts, { reset: true });
    return c.json(adminContractView(demo, await firstPartySig()));
  });
  app.post('/api/admin/contracts', async (c) => {
    const denied = contractAdminOnly(c);
    if (denied) return denied;
    const created = buildContract(await body<CreateContractInput>(c));
    await contracts.save(created);
    return c.json(adminContractView(created, await firstPartySig()), 201);
  });
  app.get('/api/admin/contracts/:id', async (c) => {
    const denied = contractAdminOnly(c);
    if (denied) return denied;
    const row = await contracts.getById(c.req.param('id'));
    if (!row) throw new ContractError('not_found', 'Contract not found');
    return c.json(adminContractView(row, await firstPartySig()));
  });
  app.get('/api/contracts/sign/:token', async (c) => {
    await readyContracts();
    const row = await contracts.getByToken(c.req.param('token'));
    if (!row) throw new ContractError('not_found', 'Contract not found');
    return c.json(publicContractView(row, await firstPartySig()));
  });
  app.post('/api/contracts/sign/:token', async (c) => {
    await readyContracts();
    const row = await contracts.getByToken(c.req.param('token'));
    if (!row) throw new ContractError('not_found', 'Contract not found');
    const signed = applySignature(row, await body<SignContractInput>(c), { ip: clientIp(c), userAgent: c.req.header('user-agent') ?? null });
    await contracts.save(signed);
    return c.json(publicContractView(signed, await firstPartySig()));
  });

  app.all('/api/*', (c) => c.json({ error: 'Not found', code: 'not_found' }, 404));
  return app;
}
