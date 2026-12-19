/**
 * The web app's only door to data. It calls the REST API; when no API answers (static preview,
 * offline), it runs the very same service layer (src/core/service.ts) in the browser on sample
 * data, so every screen still works. Swap nothing in the UI when the real backend goes live.
 */
import { MemoryStore } from '../core/store';
import { createService, ServiceError } from '../core/service';
import { buildSampleProperties } from '../data/properties';
import { offlineReply } from './chatOffline';
import { ROUTES, type ChatReply, type PerfectPropertiesApi, type PropertyQuery } from './partnerApi';

const BASE = (import.meta.env.VITE_API_BASE as string | undefined)?.replace(/\/$/, '') ?? '';

let local: ReturnType<typeof createService> | null = null;
const localSvc = () => (local ??= createService(new MemoryStore(buildSampleProperties())));

let apiUp: boolean | null = null;

async function http<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(BASE + path, { ...init, headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) } });
  const type = res.headers.get('content-type') ?? '';
  if (!type.includes('application/json')) throw new TypeError('no-api');
  const body = await res.json();
  if (!res.ok) throw new ServiceError(body.code ?? 'invalid', body.error ?? `HTTP ${res.status}`);
  return body as T;
}

/** HTTP first; on network failure or missing API, the local service. Business errors pass through. */
async function call<T>(remote: () => Promise<T>, fallback: () => Promise<T>): Promise<T> {
  if (apiUp === false) return fallback();
  try {
    const r = await remote();
    apiUp = true;
    return r;
  } catch (e) {
    if (e instanceof ServiceError) throw e;
    apiUp = false;
    return fallback();
  }
}

const qs = (q: PropertyQuery) => {
  const p = new URLSearchParams();
  Object.entries(q).forEach(([k, v]) => v !== undefined && v !== null && p.set(k, Array.isArray(v) ? v.join(',') : String(v)));
  return p.toString();
};

export const api: PerfectPropertiesApi & { mode: () => 'api' | 'local' | 'unknown' } = {
  mode: () => (apiUp === null ? 'unknown' : apiUp ? 'api' : 'local'),
  listProperties: (q = {}) =>
    call(
      () => http<{ data: import('../core/types').Property[] }>(`${ROUTES.properties}?${qs(q)}`).then((r) => r.data),
      () => localSvc().listProperties(Object.keys(q).length ? { ...q, checkIn: q.checkIn ?? null, checkOut: q.checkOut ?? null } : undefined),
    ),
  getProperty: (id) => call(() => http(ROUTES.property(id)), () => localSvc().getProperty(id)),
  availability: (id, from, to) => call(() => http(`${ROUTES.availability(id)}?${qs({ from, to } as PropertyQuery)}`), () => localSvc().availability(id, from, to)),
  quote: (req) => call(() => http(ROUTES.quote, { method: 'POST', body: JSON.stringify(req) }), () => localSvc().quote(req.propertyId, req.checkIn, req.checkOut, req.guestEmail)),
  createBooking: (req) => call(() => http(ROUTES.bookings, { method: 'POST', body: JSON.stringify(req) }), () => localSvc().createBooking(req)),
  promotions: () => call(() => http(ROUTES.promotions), () => localSvc().promotions()),
  notifyMe: (body) => call(() => http(ROUTES.notify, { method: 'POST', body: JSON.stringify(body) }), () => localSvc().notifyMe(body)),
  loyalty: (email) => call(() => http(`${ROUTES.loyalty}?email=${encodeURIComponent(email)}`), () => localSvc().loyalty(email)),
  splitTrip: (id) => call(() => http(ROUTES.splitTrip(id)), async () => null),
  chat: (req) =>
    call<ChatReply>(
      () => http(ROUTES.chat, { method: 'POST', body: JSON.stringify(req) }),
      async () => offlineReply(req, await localSvc().listProperties()),
    ),
};
