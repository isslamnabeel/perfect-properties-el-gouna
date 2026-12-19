/**
 * Outbound webhooks: every change in the store (rates, availability, bookings, promotions) is
 * pushed at once to subscribed channel managers, OTAs, mobile apps and partners.
 * Deliveries are signed: header `X-PP-Signature: sha256=<hex HMAC of the raw body>`.
 * Subscriptions live in a repo: in memory by default (Node), D1 on Cloudflare.
 */
import { createHmac, randomUUID } from 'node:crypto';
import type { ChangeEvent, Store } from '../src/core/store';
import type { WebhookEvent, WebhookSubscription } from '../src/services/partnerApi';

export interface WebhookRepo {
  all(): Promise<WebhookSubscription[]>;
  put(s: WebhookSubscription): Promise<void>;
  remove(id: string): Promise<boolean>;
}

export class MemoryWebhookRepo implements WebhookRepo {
  private subs = new Map<string, WebhookSubscription>();
  async all() { return [...this.subs.values()]; }
  async put(s: WebhookSubscription) { this.subs.set(s.id, s); }
  async remove(id: string) { return this.subs.delete(id); }
}

/** Keeps background work alive after the response (Cloudflare: ctx.waitUntil). */
export type Defer = (p: Promise<unknown>) => void;

export class Webhooks {
  constructor(store: Store, private repo: WebhookRepo = new MemoryWebhookRepo(), private defer: Defer = (p) => void p, private fetchImpl: typeof fetch = fetch) {
    store.onChange((e) => this.defer(this.deliver(e)));
  }
  async list() { return (await this.repo.all()).map(({ secret: _s, ...rest }) => { void _s; return rest; }); }
  async add(url: string, events: WebhookEvent[], secret?: string): Promise<WebhookSubscription> {
    if (!/^https:\/\//.test(url)) throw new Error('Webhook URL must be https');
    const s: WebhookSubscription = { id: randomUUID(), url, events, secret, createdAt: new Date().toISOString() };
    await this.repo.put(s);
    return s;
  }
  remove(id: string) { return this.repo.remove(id); }
  async deliver(e: ChangeEvent) {
    const body = JSON.stringify({ id: randomUUID(), at: new Date().toISOString(), ...e });
    const subs = (await this.repo.all()).filter((s) => s.events.includes(e.type as WebhookEvent));
    await Promise.allSettled(
      subs.map((s) =>
        this.fetchImpl(s.url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-PP-Event': e.type,
            ...(s.secret ? { 'X-PP-Signature': 'sha256=' + createHmac('sha256', s.secret).update(body).digest('hex') } : {}),
          },
          body,
          signal: AbortSignal.timeout(8000),
        }),
      ),
    );
  }
}
