/**
 * Outbound webhooks: every change in the store (rates, availability, bookings, promotions) is
 * pushed at once to subscribed channel managers, OTAs, mobile apps and partners.
 * Deliveries are signed: header `X-PP-Signature: sha256=<hex HMAC of the raw body>`.
 */
import { createHmac, randomUUID } from 'node:crypto';
import type { ChangeEvent, Store } from '../src/core/store';
import type { WebhookEvent, WebhookSubscription } from '../src/services/partnerApi';

export class Webhooks {
  private subs = new Map<string, WebhookSubscription>();
  constructor(store: Store, private fetchImpl: typeof fetch = fetch) {
    store.onChange((e) => void this.deliver(e));
  }
  list() { return [...this.subs.values()].map(({ secret: _s, ...rest }) => { void _s; return rest; }); }
  add(url: string, events: WebhookEvent[], secret?: string): WebhookSubscription {
    if (!/^https:\/\//.test(url)) throw new Error('Webhook URL must be https');
    const s: WebhookSubscription = { id: randomUUID(), url, events, secret, createdAt: new Date().toISOString() };
    this.subs.set(s.id, s);
    return s;
  }
  remove(id: string) { return this.subs.delete(id); }
  async deliver(e: ChangeEvent) {
    const body = JSON.stringify({ id: randomUUID(), at: new Date().toISOString(), ...e });
    await Promise.allSettled(
      [...this.subs.values()]
        .filter((s) => s.events.includes(e.type as WebhookEvent))
        .map((s) =>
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
