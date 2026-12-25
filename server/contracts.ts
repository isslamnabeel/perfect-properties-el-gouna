/**
 * Contract persistence for Cloudflare D1 (`contracts` table) and an in-memory fallback
 * when D1 is not bound. Node file snapshots live in server/store.ts (fs stays there).
 */
import { MemoryContractRepo, MemoryContractSettingsRepo, type ContractRepo, type ContractSettingsRepo, type RentalContract } from '../src/core/contracts';
import type { D1Database } from './d1';

export const CONTRACTS_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS contracts (
    id TEXT PRIMARY KEY,
    token TEXT NOT NULL UNIQUE,
    status TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    v TEXT NOT NULL
  )`,
  'CREATE INDEX IF NOT EXISTS contracts_created ON contracts (created_at DESC)',
  'CREATE INDEX IF NOT EXISTS contracts_status ON contracts (status)',
  `CREATE TABLE IF NOT EXISTS contract_settings (
    id TEXT PRIMARY KEY,
    v TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
];

export class D1ContractRepo implements ContractRepo {
  private ready: Promise<void> | null = null;
  constructor(private db: D1Database) {}

  ensure() {
    this.ready ??= this.db.batch(CONTRACTS_SCHEMA.map((sql) => this.db.prepare(sql))).then(() => undefined);
    return this.ready;
  }

  async list() {
    await this.ensure();
    const r = await this.db.prepare('SELECT v FROM contracts ORDER BY created_at DESC').all<{ v: string }>();
    return r.results.map((x) => JSON.parse(x.v) as RentalContract);
  }
  async getById(id: string) {
    await this.ensure();
    const r = await this.db.prepare('SELECT v FROM contracts WHERE id = ?').bind(id).first<{ v: string }>();
    return r ? (JSON.parse(r.v) as RentalContract) : null;
  }
  async getByToken(token: string) {
    await this.ensure();
    const r = await this.db.prepare('SELECT v FROM contracts WHERE token = ?').bind(token).first<{ v: string }>();
    return r ? (JSON.parse(r.v) as RentalContract) : null;
  }
  async save(c: RentalContract) {
    await this.ensure();
    await this.db
      .prepare('INSERT INTO contracts (id, token, status, created_at, updated_at, v) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (id) DO UPDATE SET token = excluded.token, status = excluded.status, updated_at = excluded.updated_at, v = excluded.v')
      .bind(c.id, c.token, c.status, c.createdAt, c.updatedAt, JSON.stringify(c))
      .run();
  }
}

export class D1ContractSettingsRepo implements ContractSettingsRepo {
  private ready: Promise<void> | null = null;
  constructor(private db: D1Database) {}
  ensure() {
    this.ready ??= this.db.batch(CONTRACTS_SCHEMA.map((sql) => this.db.prepare(sql))).then(() => undefined);
    return this.ready;
  }
  async getFirstPartySignature() {
    await this.ensure();
    const r = await this.db.prepare('SELECT v FROM contract_settings WHERE id = ?').bind('first_party_signature').first<{ v: string }>();
    return r?.v ?? null;
  }
  async saveFirstPartySignature(dataUrl: string) {
    await this.ensure();
    await this.db
      .prepare('INSERT INTO contract_settings (id, v, updated_at) VALUES (?, ?, ?) ON CONFLICT (id) DO UPDATE SET v = excluded.v, updated_at = excluded.updated_at')
      .bind('first_party_signature', dataUrl, new Date().toISOString())
      .run();
  }
}

const memorySingleton = new MemoryContractRepo();
const memorySettings = new MemoryContractSettingsRepo();

/** In-memory fallback used when the Worker has no D1 binding (preview / misconfig). */
export function memoryContractRepo() {
  return memorySingleton;
}
export function memoryContractSettingsRepo() {
  return memorySettings;
}

export type { ContractRepo };
