/**
 * Cloudflare Workers entry (free plan friendly).
 * - Static site: dist/ served by Workers Static Assets with SPA fallback (wrangler.jsonc).
 * - API: /api/* runs the same Hono app as Node, on a D1 database (binding DB).
 * - Cron: pulls Airbnb / Booking.com iCal feeds every 30 minutes.
 * Secrets and settings (ADMIN_TOKEN, PARTNER_API_KEYS, ANTHROPIC_API_KEY …) come from
 * `wrangler secret put` / the dashboard and reach the app as process.env (nodejs_compat).
 */
import { createApp, syncAllIcal } from './app';
import { D1Analytics, D1Store, D1WebhookRepo, type D1Database } from './d1';

interface Env {
  DB: D1Database;
  ASSETS: { fetch(req: Request): Promise<Response> };
}
interface Ctx { waitUntil(p: Promise<unknown>): void }

let seeded = false;
async function storeFor(env: Env) {
  const store = new D1Store(env.DB);
  if (!seeded) { await store.ensureSeeded(); seeded = true; }
  return store;
}

export default {
  async fetch(req: Request, env: Env, ctx: Ctx): Promise<Response> {
    const url = new URL(req.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(req);
    const store = await storeFor(env);
    const app = createApp(store, {
      webhookRepo: new D1WebhookRepo(env.DB),
      analytics: new D1Analytics(env.DB),
      defer: (p) => ctx.waitUntil(p.catch((e) => console.error('[background]', e))),
    });
    return app.fetch(req, env, ctx as never);
  },

  async scheduled(_evt: unknown, env: Env, ctx: Ctx) {
    ctx.waitUntil((async () => {
      const store = await storeFor(env);
      // Webhooks still fire for availability changes found by the sync.
      createApp(store, { webhookRepo: new D1WebhookRepo(env.DB), analytics: new D1Analytics(env.DB), defer: (p) => ctx.waitUntil(p) });
      const r = await syncAllIcal(store);
      console.log(`[cron] iCal synced ${r.length} homes`);
    })());
  },
};
