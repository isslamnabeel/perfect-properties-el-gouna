import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The web app talks to the API only over HTTP (/api/*). In dev, Vite proxies /api to the
// Hono server (server/node.ts, port 8787). In production, deploy the API next to the static
// build (same origin) or set VITE_API_BASE. If no API answers, the app falls back to the
// same core logic in the browser (src/services/apiClient.ts), so the static build still works.
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy: { '/api': 'http://localhost:8787' } },
  preview: { proxy: { '/api': 'http://localhost:8787' } },
  build: { target: 'es2022', cssCodeSplit: true, sourcemap: false },
});
