/**
 * Node entry: `npm run dev:api` (port 8787) in development; in production it also serves the
 * built web app from dist/ with SPA fallback, so one process runs the whole site.
 */
import { serve } from '@hono/node-server';
import { serveStatic } from '@hono/node-server/serve-static';
import { existsSync, readFileSync } from 'node:fs';
import { createApp } from './app';
import { ensureDemoContract } from '../src/core/contracts';
import { createNodeContractRepo, createNodeContractSettingsRepo, createStore } from './store';

const contractRepo = createNodeContractRepo();
await ensureDemoContract(contractRepo, { reset: process.env.STORE !== 'd1' });
const app = createApp(createStore(), { contractRepo, contractSettings: createNodeContractSettingsRepo() });

if (existsSync('dist/index.html')) {
  const index = readFileSync('dist/index.html', 'utf8');
  app.use('/*', serveStatic({ root: './dist' }));
  app.get('*', (c) => c.html(index));
}

const port = Number(process.env.PORT ?? 8787);
serve({ fetch: app.fetch, port }, () => console.log(`Perfect Properties API on http://localhost:${port}`));
