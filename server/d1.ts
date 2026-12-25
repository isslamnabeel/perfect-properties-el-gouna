/**
 * Cloudflare D1 adapters: the same Store, webhook repo and analytics backend the Node server
 * uses, kept in D1 (SQLite) so every Worker instance reads one source of truth.
 * Schema: migrations/0001_init.sql.
 */
import type { AutoRewardsConfig } from '../src/core/promotions/autoRewards';
import { activePromotions, DEFAULT_AUTO_REWARDS, promotionsNeedDisable, withoutAutomaticDiscounts } from '../src/core/promotions/autoRewards';
import type { ChangeEvent, ChatSession, SplitTripConfig, Store } from '../src/core/store';
import type { Booking, NotifyRequest, Property } from '../src/core/types';
import { buildSampleProperties, missingCatalogProperties, refreshCatalogProperties } from '../src/data/properties';
import type { AnalyticsEvent } from '../src/services/analytics';
import type { WebhookSubscription } from '../src/services/partnerApi';
import { Analytics, type AnalyticsBackend } from './analytics';
import type { WebhookRepo } from './webhooks';

/* Minimal D1 typings (the parts used here), so no extra type package is needed. */
export interface D1Result<T> { results: T[] }
export interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<D1Result<T>>;
  run(): Promise<{ meta?: { changes?: number } }>;
}
export interface D1Database {
  prepare(sql: string): D1PreparedStatement;
  batch(statements: D1PreparedStatement[]): Promise<unknown[]>;
}

const SCHEMA = [
  'CREATE TABLE IF NOT EXISTS records (ns TEXT NOT NULL, id TEXT NOT NULL, v TEXT NOT NULL, updated_at TEXT NOT NULL, PRIMARY KEY (ns, id))',
  'CREATE TABLE IF NOT EXISTS analytics (seq INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL, v TEXT NOT NULL)',
  `CREATE TABLE IF NOT EXISTS contracts (
    id TEXT PRIMARY KEY, token TEXT NOT NULL UNIQUE, status TEXT NOT NULL,
    created_at TEXT NOT NULL, updated_at TEXT NOT NULL, v TEXT NOT NULL
  )`,
  'CREATE INDEX IF NOT EXISTS contracts_created ON contracts (created_at DESC)',
  'CREATE INDEX IF NOT EXISTS contracts_status ON contracts (status)',
  `CREATE TABLE IF NOT EXISTS contract_settings (
    id TEXT PRIMARY KEY, v TEXT NOT NULL, updated_at TEXT NOT NULL
  )`,
];

type Ns = 'property' | 'booking' | 'notify' | 'chat' | 'split' | 'config' | 'webhook';

class Records {
  constructor(private db: D1Database) {}
  async get<T>(ns: Ns, id: string): Promise<T | null> {
    const r = await this.db.prepare('SELECT v FROM records WHERE ns = ? AND id = ?').bind(ns, id).first<{ v: string }>();
    return r ? (JSON.parse(r.v) as T) : null;
  }
  async list<T>(ns: Ns, order = 'id'): Promise<T[]> {
    const r = await this.db.prepare(`SELECT v FROM records WHERE ns = ? ORDER BY ${order === 'updated' ? 'updated_at DESC' : 'id'}`).bind(ns).all<{ v: string }>();
    return r.results.map((x) => JSON.parse(x.v) as T);
  }
  stmt(ns: Ns, id: string, v: unknown) {
    return this.db
      .prepare('INSERT INTO records (ns, id, v, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT (ns, id) DO UPDATE SET v = excluded.v, updated_at = excluded.updated_at')
      .bind(ns, id, JSON.stringify(v), new Date().toISOString());
  }
  async put(ns: Ns, id: string, v: unknown) { await this.stmt(ns, id, v).run(); }
  async remove(ns: Ns, id: string) {
    const r = await this.db.prepare('DELETE FROM records WHERE ns = ? AND id = ?').bind(ns, id).run();
    return (r.meta?.changes ?? 0) > 0;
  }
  batch(stmts: D1PreparedStatement[]) { return this.db.batch(stmts); }
}

export class D1Store implements Store {
  private rec: Records;
  private listeners = new Set<(e: ChangeEvent) => void>();
  constructor(private db: D1Database) { this.rec = new Records(db); }

  /**
   * First request after a deploy: make sure the tables exist (same SQL as migrations/0001_init.sql,
   * so no manual migration step is needed), then load the sample homes into an empty database.
   */
  async ensureSeeded() {
    await this.rec.batch(SCHEMA.map((sql) => this.db.prepare(sql)));
    const one = await this.rec.list<Property>('property');
    if (!one.length) {
      await this.rec.batch(buildSampleProperties().map((p) => this.rec.stmt('property', p.id, p)));
    } else {
      const missing = missingCatalogProperties(one);
      if (missing.length) await this.rec.batch(missing.map((p) => this.rec.stmt('property', p.id, p)));
      const refreshed = refreshCatalogProperties([...one, ...missing]).filter((p) => p.id.startsWith('g'));
      if (refreshed.length) await this.rec.batch(refreshed.map((p) => this.rec.stmt('property', p.id, p)));
      const penthouse = buildSampleProperties().find((p) => p.id === 'mb1-2-102');
      const existing = [...one, ...missing].find((p) => p.id === 'mb1-2-102');
      if (penthouse) {
        await this.rec.put('property', penthouse.id, existing ? { ...penthouse, blockedDates: existing.blockedDates, unbookedDates: existing.unbookedDates } : penthouse);
      }
    }
    // Production D1 may still hold the old Last-Minute 30% rule. Rewrite it on boot so
    // GET /api/v1/promotions returns offers: [] without a manual SQL step.
    await this.disableStoredDiscounts();
  }

  /** Persist a promotions row with no automatic discount rules. */
  async disableStoredDiscounts() {
    const stored = await this.rec.get<AutoRewardsConfig>('config', 'promotions');
    if (!stored || promotionsNeedDisable(stored) || (stored.rules?.length ?? 0) > 0) {
      await this.savePromotions(withoutAutomaticDiscounts(stored ?? DEFAULT_AUTO_REWARDS));
    }
  }

  listProperties() { return this.rec.list<Property>('property'); }
  getProperty(id: string) { return this.rec.get<Property>('property', id); }
  saveProperty(p: Property) { return this.rec.put('property', p.id, p); }
  listBookings() { return this.rec.list<Booking>('booking', 'updated'); }
  getBooking(ref: string) { return this.rec.get<Booking>('booking', ref); }
  saveBooking(b: Booking) { return this.rec.put('booking', b.ref, b); }
  async getPromotions() { return activePromotions((await this.rec.get<AutoRewardsConfig>('config', 'promotions')) ?? structuredClone(DEFAULT_AUTO_REWARDS)); }
  savePromotions(c: AutoRewardsConfig) { return this.rec.put('config', 'promotions', activePromotions(c)); }
  listNotify() { return this.rec.list<NotifyRequest>('notify'); }
  saveNotify(n: NotifyRequest) { return this.rec.put('notify', n.id, n); }
  getChat(id: string) { return this.rec.get<ChatSession>('chat', id); }
  saveChat(s: ChatSession) { return this.rec.put('chat', s.id, s); }
  listChats() { return this.rec.list<ChatSession>('chat', 'updated'); }
  getSplitTrip(propertyId: string) { return this.rec.get<SplitTripConfig>('split', propertyId); }
  saveSplitTrip(c: SplitTripConfig) { return this.rec.put('split', c.propertyId, c); }
  onChange(fn: (e: ChangeEvent) => void) { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; }
  emit(e: ChangeEvent) { this.listeners.forEach((fn) => { try { fn(e); } catch { /* a bad listener never breaks a write */ } }); }
}

export class D1WebhookRepo implements WebhookRepo {
  private rec: Records;
  constructor(db: D1Database) { this.rec = new Records(db); }
  all() { return this.rec.list<WebhookSubscription>('webhook'); }
  put(s: WebhookSubscription) { return this.rec.put('webhook', s.id, s); }
  remove(id: string) { return this.rec.remove('webhook', id); }
}

/** Raw events go to the `analytics` table; the admin summary is built from the latest rows. */
export class D1Analytics implements AnalyticsBackend {
  constructor(private db: D1Database, private window = 50_000) {}
  async ingest(events: AnalyticsEvent[], meta: { country: string | null; entry: string | null }) {
    const sink = async (clean: object[]) => {
      const at = new Date().toISOString();
      await this.db.batch(clean.map((e) => this.db.prepare('INSERT INTO analytics (at, v) VALUES (?, ?)').bind(at, JSON.stringify(e))));
    };
    return new Analytics(sink).ingest(events, meta);
  }
  async summary() {
    const r = await this.db.prepare('SELECT v FROM analytics ORDER BY seq DESC LIMIT ?').bind(this.window).all<{ v: string }>();
    const a = new Analytics(null);
    for (const row of r.results.reverse()) {
      const e = JSON.parse(row.v) as AnalyticsEvent & { country?: string | null };
      await a.ingest([e], { country: e.country ?? null, entry: null });
    }
    return a.summary();
  }
}
