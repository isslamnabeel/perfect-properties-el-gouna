/**
 * Automated external service-provider dispatch. When a booking includes an experience, tour or
 * add-on, its provider gets the full details (guest name, dates, unit, price):
 *  - mode 'notify': by Email AND WhatsApp
 *  - mode 'api':    by a direct signed webhook into the provider's own booking system
 * Transports are adapters; without credentials they log instead of sending (dry run).
 */
import { createHmac } from 'node:crypto';
import type { Booking, Property } from '../src/core/types';

export interface Provider {
  id: string;
  name: string;
  mode: 'notify' | 'api';
  email?: string;
  /** E.164 WhatsApp number, e.g. +2010... */
  whatsapp?: string;
  webhookUrl?: string;
  webhookSecret?: string;
}

/** Providers come from the PROVIDERS_JSON env var (JSON array of Provider). */
export const loadProviders = (): Provider[] => {
  try { return JSON.parse(process.env.PROVIDERS_JSON ?? '[]') as Provider[]; } catch { return []; }
};

export interface Transports {
  email(to: string, subject: string, text: string): Promise<void>;
  whatsapp(to: string, text: string): Promise<void>;
  webhook(url: string, body: string, signature?: string): Promise<void>;
}

/** Real transports when configured (Resend for email, Twilio for WhatsApp); dry-run logs otherwise. */
export function defaultTransports(log: (m: string) => void = console.log): Transports {
  const { RESEND_API_KEY, MAIL_FROM, TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_WHATSAPP_FROM } = process.env;
  return {
    async email(to, subject, text) {
      if (!RESEND_API_KEY || !MAIL_FROM) return log(`[dispatch:dry-run] email to ${to}: ${subject}`);
      const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: `Bearer ${RESEND_API_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ from: MAIL_FROM, to, subject, text }) });
      if (!r.ok) throw new Error(`email ${r.status}`);
    },
    async whatsapp(to, text) {
      if (!TWILIO_ACCOUNT_SID || !TWILIO_AUTH_TOKEN || !TWILIO_WHATSAPP_FROM) return log(`[dispatch:dry-run] WhatsApp to ${to}`);
      const r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${TWILIO_ACCOUNT_SID}/Messages.json`, {
        method: 'POST',
        headers: { Authorization: 'Basic ' + Buffer.from(`${TWILIO_ACCOUNT_SID}:${TWILIO_AUTH_TOKEN}`).toString('base64'), 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ From: `whatsapp:${TWILIO_WHATSAPP_FROM}`, To: `whatsapp:${to}`, Body: text }),
      });
      if (!r.ok) throw new Error(`whatsapp ${r.status}`);
    },
    async webhook(url, body, signature) {
      const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(signature ? { 'X-PP-Signature': signature } : {}) }, body, signal: AbortSignal.timeout(8000) });
      if (!r.ok) throw new Error(`webhook ${r.status}`);
    },
  };
}

export function providerMessage(b: Booking, p: Property, addOnName: string, date: string, price: number) {
  return [
    `New booking for: ${addOnName}`,
    `Date: ${date}`,
    `Guest: ${b.guest.name} · ${b.guest.phone} · ${b.guest.email}`,
    `Unit: ${p.text.en.name} (${p.area})`,
    `Stay: ${b.checkIn} to ${b.checkOut} · ${b.guests} guests`,
    `Price: EGP ${price.toLocaleString('en-US')}`,
    `Booking ref: ${b.ref}`,
  ].join('\n');
}

export async function dispatchAddOns(b: Booking, p: Property, providers: Provider[], t: Transports) {
  const results: { providerId: string; ok: boolean; error?: string }[] = [];
  for (const a of b.addOns) {
    const pr = providers.find((x) => x.id === a.providerId);
    if (!pr) { results.push({ providerId: a.providerId, ok: false, error: 'unknown provider' }); continue; }
    try {
      if (pr.mode === 'api' && pr.webhookUrl) {
        const body = JSON.stringify({ type: 'addon.booked', booking: { ref: b.ref, checkIn: b.checkIn, checkOut: b.checkOut, guests: b.guests, guest: b.guest, unit: { id: p.id, name: p.text.en.name, area: p.area } }, addOn: a });
        await t.webhook(pr.webhookUrl, body, pr.webhookSecret ? 'sha256=' + createHmac('sha256', pr.webhookSecret).update(body).digest('hex') : undefined);
      } else {
        const text = providerMessage(b, p, a.name, a.date, a.price);
        await Promise.all([pr.email ? t.email(pr.email, `Perfect Properties booking ${b.ref}: ${a.name}`, text) : null, pr.whatsapp ? t.whatsapp(pr.whatsapp, text) : null]);
      }
      results.push({ providerId: pr.id, ok: true });
    } catch (e) {
      results.push({ providerId: pr.id, ok: false, error: (e as Error).message });
    }
  }
  return results;
}
