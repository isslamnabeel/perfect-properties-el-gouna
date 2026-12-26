# Perfect Properties — El Gouna Holiday Rentals

Production web app for holiday homes in El Gouna, Red Sea: search, property tours, a two-step booking,
Auto Rewards promotions, Split the Trip, an El Gouna events feed and a Claude concierge, in 12 languages.

- **Web:** Vite + React 19 + TypeScript, plain CSS taken from the approved homepage mockup (the look is fixed; see `AGENTS.md`).
- **API:** Hono (Cloudflare Workers + D1, or Node), decoupled from the web so the future Expo app, channel managers and partners use the same endpoints.
- **Core:** framework-free TypeScript in `src/core` (pricing, availability, promotions, split-trip, bookings). The web, the API and a future mobile app all run the same code, so there is one source of truth for prices, availability and bookings.

## Quick start

```bash
npm install
cp .env.example .env        # optional, everything works without it
npm run dev                  # web on http://localhost:5173, API on http://localhost:8787 (Vite proxies /api)
```

| Script | What it does |
|---|---|
| `npm run dev` | Web + API together, with reload |
| `npm run dev:web` / `npm run dev:api` | One side only |
| `npm run build` | Type-check and build the web into `dist/` |
| `npm run start:api` | Run the API on Node; it also serves `dist/` with SPA fallback, so one process hosts the whole site |
| `npm run cf:check` / `cf:dev` / `cf:deploy` | Cloudflare: bundle check, local Worker with D1, deploy |
| `npm test` | Vitest: pricing, Auto Rewards window, iCal round trip, split-the-trip sums, all 12 locales |
| `npm run typecheck` | TypeScript only |

The web also works as a static site with no API: `src/services/apiClient.ts` falls back to running the core service in the browser on the sample data. Use that for design previews only; real bookings need the API.

## Deploy on Cloudflare (free plan)

The whole site runs as one Cloudflare Worker: the built web app is served as static assets (with SPA fallback), `/api/*`
runs the same Hono app as Node (`server/worker.ts`), data lives in a D1 database (`server/d1.ts`; tables are created on
the first request, the sample homes are loaded into an empty database), and a cron pulls Airbnb / Booking.com iCal feeds
every 30 minutes. Everything fits the free plan to start (bundle about 270 KB gzipped).

**One-time setup in the Cloudflare dashboard**

1. Create a free Cloudflare account.
2. Nothing to do for the database: `wrangler.jsonc` names the D1 database `perfect-properties` without an id, so the
   first deploy creates it in the account (or binds the existing one with that name), and the Worker creates its tables.
3. **Workers & Pages → Create → Import a repository** → connect GitHub and allow Cloudflare access to
   `perfect-properties-el-gouna` → build command `npm run build`, deploy command `npx wrangler deploy`.
   Every push to `main` deploys again. The site is then live at `perfect-properties.<account>.workers.dev`.
4. **Worker → Settings → Variables and Secrets:** add `ADMIN_TOKEN` and `PARTNER_API_KEYS` as secrets
   (later `ANTHROPIC_API_KEY`, `PROVIDERS_JSON`, `RESEND_API_KEY`, `MAIL_FROM`, `TWILIO_*`).
   Under **Build → Variables**, add `VITE_WA_NUMBER` (it is baked into the web build).

**Own domain: perfectproperties.net**

5. The domain is already active on Cloudflare (nameservers moved from Hostinger). Do the steps above in **the same
   Cloudflare account that holds the domain**.
6. `wrangler.jsonc` already lists `perfectproperties.net` and `www.perfectproperties.net` as custom domains, so the deploy
   attaches them. Before the first deploy, in **DNS → Records**, delete old A / AAAA / CNAME records for the root (`@`)
   and `www` (for example ones copied from Hostinger's parking page); keep mail records (MX, TXT).

Local checks: `npm run cf:check` (builds and bundles without deploying), `npm run cf:dev` (runs the Worker with a local D1).

Cloudflare Pages branch previews (`*.pages.dev`) publish the static `dist/` build. `/api/*` is handled by `functions/api/[[path]].ts`, which runs the same Hono app. If the Pages project has no D1 binding, the preview uses in-memory storage. Demo signing links such as `/contract/demo-mb1-2-102` stay live and show an encrypted privacy screen.

## Deploy on a Node server (alternative)

One Node 20+ process is enough: `npm ci && npm run build && npm run start:api` behind HTTPS (Render, Fly, Railway, a VPS). Set `PORT`, `ADMIN_TOKEN`, `PARTNER_API_KEYS` and `DATA_DIR` on a persistent disk.
To host the web on a CDN and the API elsewhere, build with `VITE_API_BASE=https://api.example.com` and set `CORS_ORIGINS` on the API.

Storage on Node is a JSON snapshot (`STORE=file`, `DATA_DIR/store.json`). Both it and D1 sit behind the `Store` interface in `src/core/store.ts`; another database only needs that interface.

## Environment

See `.env.example`. Nothing secret is committed. Without keys every integration runs as a safe stub:

| Variable | Without it |
|---|---|
| `ANTHROPIC_API_KEY`, `CHAT_MODEL` (default `claude-opus-5-5`) | Chat answers from the offline helper (search, free dates, prices) |
| `ADMIN_TOKEN` | Admin endpoints are closed. Local `npm run dev` still opens `/contract` with the passcode `perfect-dev` |
| `PARTNER_API_KEYS` | Partner/channel-manager writes are closed |
| `PROVIDERS_JSON`, `RESEND_API_KEY`, `MAIL_FROM`, `TWILIO_*` | Provider dispatch and Notify Me messages are logged (dry run), not sent |
| `VITE_WA_NUMBER` | WhatsApp buttons open WhatsApp without a number |

## Payments

No card is collected anywhere. Booking step 2 sends a **request** (status `preview`, the nights are not blocked yet) and the team confirms it with `POST /api/v1/bookings/:ref/confirm`, which blocks the nights on every channel; `confirmed` bookings can only be created by a partner or admin key. valU installments in Split the Trip are an estimate before gateway fees. Plug a payment gateway into `POST /api/v1/bookings` when one is chosen.

## API

OpenAPI: `GET /api/v1/openapi.json`. Typed client for partners and the Expo app: `src/services/partnerApi.ts`.

| Area | Endpoints |
|---|---|
| Homes | `GET /api/v1/properties` (search: area, dates, guests, bedrooms, bathrooms, budget, filters), `GET /api/v1/properties/:id`, `GET /api/v1/filters` |
| Availability & rates (single source of truth) | `GET/PUT /api/v1/properties/:id/availability`, `PUT /api/v1/properties/:id/rates`, `POST /api/v1/quote` |
| Bookings | `POST /api/v1/bookings`, `GET /api/v1/bookings/:ref?email=`, `POST /api/v1/bookings/:ref/confirm` and `/cancel` (partner), `GET /api/admin/bookings?status=`, `POST /api/v1/inquiries` |
| Promotions | `GET /api/v1/promotions`, `PUT /api/v1/promotions/rules` (admin), `POST /api/v1/promotions/notify`, `GET /api/admin/notify` |
| Loyalty | `GET /api/v1/loyalty?email=` (Night Rewards, placeholder) |
| Split the Trip | `GET /api/v1/split-trip/:id`, `PUT /api/v1/split-trip/:id` (admin: base price, room tiers, installments) |
| Events | `GET /api/v1/events` |
| iCal | `GET /api/ical/:id.ics` (export), `PUT /api/v1/properties/:id/ical` (set Airbnb/Booking.com feed URLs), `POST /api/ical/sync` |
| Webhooks | `GET/POST /api/v1/webhooks`, `DELETE /api/v1/webhooks/:id` — events `booking.created`, `booking.confirmed`, `booking.cancelled`, `availability.updated`, `rates.updated`, `promotions.updated`, signed with `X-PP-Signature: sha256=<hmac>` |
| Concierge | `POST /api/chat`, `GET /api/admin/chats` (transcripts) |
| Analytics | `POST /api/analytics`, `GET /api/admin/analytics` |
| Rental contracts | `POST /api/admin/contracts/login`, `GET/POST /api/admin/contracts`, `GET /api/contracts/sign/:token`, `POST /api/contracts/sign/:token` |

## Arabic rental agreements (e-sign)

Islam's contracts folder is `/contract`. He creates a contract there and shares `/contract/<token>` on WhatsApp. `/contracts/admin` and `/sign/<token>` still redirect to the new paths. Demo links `/contract/demo-mb1-2-102` and `/contract/demo-mb35-0-104` stay live and show an encrypted privacy screen with no personal data. Local admin passcode: `perfect-dev`. The guest reads the May 2026 Arabic master (with the approved cancellation, numbering, email and annex fixes), uploads an ID photo, and signs on the phone. Signed PDFs download from the confirmation screen and from the admin list.

D1: table `contracts` in `migrations/0002_contracts.sql`. The Worker also creates the table on first request. If the D1 binding is missing, contracts stay in memory so local preview still works. Apply remotely with `npm run cf:db:migrate` after deploy. Set `ADMIN_TOKEN` before production; never rely on the `perfect-dev` fallback on the live site.

Auth: `Authorization: Bearer <PARTNER_API_KEY>` for partner writes, `Bearer <ADMIN_TOKEN>` for admin.

## iCal two-way sync

- **Out:** give Airbnb and Booking.com `https://<site>/api/ical/<propertyId>.ics`. It lists every blocked night (bookings made here and blocks from other channels).
- **In:** save each channel's export URL with `PUT /api/v1/properties/:id/ical` (`airbnbIcalUrl`, `bookingComIcalUrl`), then call `POST /api/ical/sync` on a schedule (every 15–30 minutes, e.g. a cron job or GitHub Action). Imported nights block the calendar and fire `availability.updated`.

## El Gouna events feed

`src/data/elGounaEvents.json`, validated by `elGounaEvents.schema.json`. The entries shipped now are **samples** (`"sample": true`), not real dates. Replace them with real events from the official El Gouna sources; past events hide themselves. Contract in `AGENTS.md`.

## Languages

English, Arabic (Egyptian, RTL), German, French, Italian, Spanish, Dutch, Danish, Finnish, Chinese, Polish, Czech. The browser language is detected on first visit (and from `Accept-Language` on the API); the visitor's choice is remembered. Add a key to `src/i18n/locales/en.ts` and to every other locale — the tests fail if one is missing.

## Still needed before launch

- Real homes (names, photos, nightly prices, cleaning fee, cancellation policy). The Drive "Apartments" folder has about 30 homes with photos and description PDFs but no prices.
- WhatsApp number, exchange rates (EUR/USD are placeholders), provider list for add-ons.
- The starfish logo image and the click sound file meant for the site (the mockup's own starfish and click are used for now).
- Real El Gouna events.
- Payment gateway and an Anthropic API key when ready.
