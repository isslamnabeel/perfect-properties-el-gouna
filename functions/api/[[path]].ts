/**
 * Cloudflare Pages Function: every /api/* request on Pages previews and production
 * is handled by the same Hono app the Node server and Worker use.
 */
import { handlePagesApi, type PagesEnv } from '../../server/pagesApi';

interface PagesContext {
  request: Request;
  env: PagesEnv;
  waitUntil(promise: Promise<unknown>): void;
}

export async function onRequest(context: PagesContext) {
  return handlePagesApi(context.request, context.env, (p) => context.waitUntil(p));
}
