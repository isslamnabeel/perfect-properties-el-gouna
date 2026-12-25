/**
 * Server store: the single source of truth for pricing, availability, bookings, promotions,
 * notify-me requests, chat transcripts and admin-set split-trip prices.
 * Default adapter: in memory, snapshotted to DATA_DIR/store.json (good for one small server).
 * For production, implement `Store` (src/core/store.ts) on a database; nothing else changes.
 */
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { MemoryContractRepo, MemoryContractSettingsRepo, type RentalContract } from '../src/core/contracts';
import { MemoryStore, type ChatSession, type SplitTripConfig } from '../src/core/store';
import { withoutAutomaticDiscounts, type AutoRewardsConfig } from '../src/core/promotions/autoRewards';
import type { Booking, NotifyRequest, Property } from '../src/core/types';
import { buildSampleProperties, missingCatalogProperties, refreshCatalogProperties } from '../src/data/properties';

interface Snapshot {
  properties: Property[];
  bookings: Booking[];
  notify: NotifyRequest[];
  chats: ChatSession[];
  splits: SplitTripConfig[];
  promotions: AutoRewardsConfig;
}

export class FileStore extends MemoryStore {
  private timer: ReturnType<typeof setTimeout> | null = null;
  constructor(private file: string | null) {
    super();
    const snap = file && existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as Snapshot) : null;
    (snap?.properties ?? buildSampleProperties()).forEach((p) => this.props.set(p.id, p));
    missingCatalogProperties([...this.props.values()]).forEach((p) => this.props.set(p.id, p));
    refreshCatalogProperties([...this.props.values()]).forEach((p) => this.props.set(p.id, p));
    const penthouse = buildSampleProperties().find((p) => p.id === 'mb1-2-102');
    if (penthouse) {
      const existing = this.props.get(penthouse.id);
      this.props.set(penthouse.id, existing ? { ...penthouse, blockedDates: existing.blockedDates, unbookedDates: existing.unbookedDates } : penthouse);
    }
    snap?.bookings.forEach((b) => this.bookings.set(b.ref, b));
    snap?.notify.forEach((n) => this.notify.set(n.id, n));
    snap?.chats.forEach((c) => this.chats.set(c.id, c));
    snap?.splits.forEach((s) => this.splits.set(s.propertyId, s));
    this.promotions = withoutAutomaticDiscounts(snap?.promotions);
    this.onChange(() => this.persist());
    if (snap?.promotions) this.persist();
  }
  /** Debounced atomic write. */
  persist() {
    if (!this.file) return;
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      const snap: Snapshot = {
        properties: [...this.props.values()],
        bookings: [...this.bookings.values()],
        notify: [...this.notify.values()],
        chats: [...this.chats.values()],
        splits: [...this.splits.values()],
        promotions: this.promotions,
      };
      const tmp = this.file + '.tmp';
      writeFileSync(tmp, JSON.stringify(snap));
      renameSync(tmp, this.file!);
    }, 300);
  }
  override async saveNotify(n: NotifyRequest) { await super.saveNotify(n); this.persist(); }
  override async saveChat(s: ChatSession) { await super.saveChat(s); this.persist(); }
  override async saveSplitTrip(c: SplitTripConfig) { await super.saveSplitTrip(c); this.persist(); }
  override async saveBooking(b: Booking) { await super.saveBooking(b); this.persist(); }
}

export function createStore() {
  const dir = process.env.DATA_DIR ?? 'data/runtime';
  if (process.env.STORE === 'memory') return new FileStore(null);
  mkdirSync(dir, { recursive: true });
  return new FileStore(join(dir, 'store.json'));
}

/** Node persistence for rental agreements. Memory when STORE=memory; otherwise DATA_DIR/contracts.json. */
export class FileContractRepo extends MemoryContractRepo {
  constructor(private file: string | null) {
    super();
    if (file && existsSync(file)) {
      const snap = JSON.parse(readFileSync(file, 'utf8')) as RentalContract[];
      snap.forEach((c) => this.items.set(c.id, c));
    }
  }
  override async save(c: RentalContract) {
    await super.save(c);
    this.persist();
  }
  persist() {
    if (!this.file) return;
    mkdirSync(dirname(this.file), { recursive: true });
    const tmp = this.file + '.tmp';
    writeFileSync(tmp, JSON.stringify([...this.items.values()]));
    renameSync(tmp, this.file);
  }
}

export function createNodeContractRepo() {
  if (process.env.STORE === 'memory') return new FileContractRepo(null);
  const dir = process.env.DATA_DIR ?? 'data/runtime';
  mkdirSync(dir, { recursive: true });
  return new FileContractRepo(join(dir, 'contracts.json'));
}

export class FileContractSettingsRepo extends MemoryContractSettingsRepo {
  constructor(private file: string | null) {
    super();
    if (file && existsSync(file)) {
      const snap = JSON.parse(readFileSync(file, 'utf8')) as { firstPartySignature?: string | null };
      this.signature = snap.firstPartySignature ?? null;
    }
  }
  override async saveFirstPartySignature(dataUrl: string) {
    await super.saveFirstPartySignature(dataUrl);
    if (!this.file) return;
    mkdirSync(dirname(this.file), { recursive: true });
    const tmp = this.file + '.tmp';
    writeFileSync(tmp, JSON.stringify({ firstPartySignature: dataUrl }));
    renameSync(tmp, this.file);
  }
}

export function createNodeContractSettingsRepo() {
  if (process.env.STORE === 'memory') return new FileContractSettingsRepo(null);
  const dir = process.env.DATA_DIR ?? 'data/runtime';
  mkdirSync(dir, { recursive: true });
  return new FileContractSettingsRepo(join(dir, 'contract-settings.json'));
}
