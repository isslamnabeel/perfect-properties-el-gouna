/**
 * Shared Cloudflare entry for Pages Functions and any Worker that should serve the Hono API.
 * D1 is used when the DB binding exists; otherwise the API falls back to in-memory stores.
 * Demo signing tokens return an encrypted privacy payload and are never seeded.
 */
import { MemoryStore } from '../src/core/store';
import { buildSampleProperties } from '../src/data/properties';
import { createApp } from './app';
import { Analytics } from './analytics';
import { D1ContractRepo, D1ContractSettingsRepo, memoryContractRepo, memoryContractSettingsRepo } from './contracts';
import { D1Analytics, D1Store, D1WebhookRepo, type D1Database } from './d1';

export interface PagesEnv {
  DB?: D1Database;
  ADMIN_TOKEN?: string;
  PARTNER_API_KEYS?: string;
  ANTHROPIC_API_KEY?: string;
  CHAT_MODEL?: string;
  STORE?: string;
  CORS_ORIGINS?: string;
  [key: string]: unknown;
}

const memoryStore = new MemoryStore(buildSampleProperties());
let d1Ready: Promise<D1Store> | null = null;

function applyEnv(env: PagesEnv) {
  process.env.CF_PAGES = process.env.CF_PAGES || '1';
  for (const [key, value] of Object.entries(env)) {
    if (typeof value === 'string') process.env[key] = value;
  }
}

async function storeFor(env: PagesEnv) {
  if (!env.DB) return memoryStore;
  d1Ready ??= (async () => {
    const store = new D1Store(env.DB!);
    await store.ensureSeeded();
    return store;
  })();
  return d1Ready;
}

export async function handlePagesApi(request: Request, env: PagesEnv, waitUntil?: (p: Promise<unknown>) => void) {
  applyEnv(env);
  const store = await storeFor(env);
  const app = createApp(store, {
    webhookRepo: env.DB ? new D1WebhookRepo(env.DB) : undefined,
    analytics: env.DB ? new D1Analytics(env.DB) : new Analytics(null),
    contractRepo: env.DB ? new D1ContractRepo(env.DB) : memoryContractRepo(),
    contractSettings: env.DB ? new D1ContractSettingsRepo(env.DB) : memoryContractSettingsRepo(),
    defer: waitUntil ? (p) => waitUntil(p.catch((e) => console.error('[background]', e))) : undefined,
  });
  return app.fetch(request, env);
}
