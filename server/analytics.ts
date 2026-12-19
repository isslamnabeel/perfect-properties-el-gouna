/**
 * Analytics collector: stores events (NDJSON under DATA_DIR) and keeps live aggregates for
 * GET /api/admin/analytics: entry/exit pages, most visited pages and properties, clicks,
 * booking funnel, locales and visitor countries (from the CDN header, never from IP storage).
 */
import { appendFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import type { AnalyticsEvent } from '../src/services/analytics';

type Counter = Record<string, number>;

/** Node default: append NDJSON to DATA_DIR/analytics.ndjson (off when STORE=memory). */
export function fileSink(dir = process.env.DATA_DIR ?? 'data/runtime') {
  if (process.env.STORE === 'memory') return null;
  return async (events: object[]) => {
    await mkdir(dir, { recursive: true });
    await appendFile(join(dir, 'analytics.ndjson'), events.map((e) => JSON.stringify(e)).join('\n') + '\n');
  };
}
const inc = (c: Counter, k: string | null | undefined) => { if (k) c[k] = (c[k] ?? 0) + 1; };
const top = (c: Counter, n = 20) => Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, n).map(([key, count]) => ({ key, count }));

export interface AnalyticsBackend {
  ingest(events: AnalyticsEvent[], meta: { country: string | null; entry: string | null }): Promise<number>;
  summary(): Promise<object>;
}

export class Analytics implements AnalyticsBackend {
  private agg = { events: 0, pages: {} as Counter, entries: {} as Counter, exits: {} as Counter, properties: {} as Counter, clicks: {} as Counter, funnel: {} as Counter, locales: {} as Counter, countries: {} as Counter, sessions: new Set<string>() };
  /** `persist` stores the raw events: NDJSON under DATA_DIR on Node, a D1 table on Cloudflare; null keeps them in memory only. */
  constructor(private persist: ((events: object[]) => Promise<void>) | null = fileSink()) {}

  async ingest(events: AnalyticsEvent[], meta: { country: string | null; entry: string | null }) {
    const clean = events.slice(0, 100).filter((e) => e && typeof e.type === 'string' && typeof e.path === 'string').map((e) => ({ ...e, country: meta.country }));
    for (const e of clean) {
      this.agg.events++;
      this.agg.sessions.add(e.sessionId);
      inc(this.agg.locales, e.locale);
      inc(this.agg.countries, meta.country ?? 'unknown');
      const path = e.path.split('?')[0];
      if (e.type === 'page_view') { inc(this.agg.pages, path); if (e.data?.entry) inc(this.agg.entries, path); }
      if (e.type === 'exit') inc(this.agg.exits, path);
      if (e.type === 'property_view') inc(this.agg.properties, String(e.data?.id ?? ''));
      if (e.type === 'click') inc(this.agg.clicks, String(e.data?.id || e.data?.label || ''));
      if (e.type === 'funnel') inc(this.agg.funnel, String(e.data?.step ?? ''));
    }
    if (clean.length && this.persist) await this.persist(clean);
    return clean.length;
  }

  async summary() {
    const a = this.agg;
    return { events: a.events, sessions: a.sessions.size, topPages: top(a.pages), entryPages: top(a.entries), exitPages: top(a.exits), topProperties: top(a.properties), topClicks: top(a.clicks), funnel: a.funnel, locales: top(a.locales), countries: top(a.countries) };
  }
}
