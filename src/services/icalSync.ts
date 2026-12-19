/**
 * iCal two-way sync (RFC 5545), zero scraping.
 *  - Import: fetch each property's Airbnb / Booking.com `.ics` export URL, read VEVENT blocks,
 *    turn DTSTART..DTEND into blocked nights, merge them with direct bookings.
 *  - Export: build a valid `.ics` per property so Airbnb / Booking.com can import our bookings.
 * Pure functions + one `syncProperty` helper that takes a `fetch`. Runs in the browser, Node,
 * Cloudflare Workers or Vercel. The API exposes it at GET /api/ical/:id.ics and POST /api/ical/sync.
 */
import { mergeBlocked } from '../core/availability';
import { addDays, cairoToday, nightsOf } from '../core/dates';
import { unbookedDates } from '../core/promotions/autoRewards';
import type { ISODate, Property } from '../core/types';

export interface IcalEvent {
  uid: string;
  summary: string;
  /** First blocked night. */
  start: ISODate;
  /** Exclusive end (check-out day). */
  end: ISODate;
}

/** Unfold folded lines (RFC 5545 §3.1). */
const unfold = (text: string) => text.replace(/\r\n/g, '\n').replace(/\n[ \t]/g, '');

/** Reads `20270105`, `20270105T140000Z` or `20270105T140000` as a calendar date. */
function icsDate(v: string): ISODate | null {
  const m = /^(\d{4})(\d{2})(\d{2})/.exec(v.trim());
  return m ? `${m[1]}-${m[2]}-${m[3]}` : null;
}

export function parseIcs(text: string): IcalEvent[] {
  const out: IcalEvent[] = [];
  const blocks = unfold(text).split('BEGIN:VEVENT').slice(1);
  for (const raw of blocks) {
    const body = raw.split('END:VEVENT')[0];
    const field = (name: string) => {
      const line = body.split('\n').find((l) => l.toUpperCase().startsWith(name + ':') || l.toUpperCase().startsWith(name + ';'));
      return line ? line.slice(line.indexOf(':') + 1).trim() : '';
    };
    const start = icsDate(field('DTSTART'));
    if (!start) continue;
    const endRaw = icsDate(field('DTEND'));
    const end = endRaw && endRaw > start ? endRaw : addDays(start, 1);
    out.push({ uid: field('UID') || `${start}-${end}`, summary: field('SUMMARY'), start, end });
  }
  return out;
}

export const blockedFromEvents = (events: IcalEvent[]): ISODate[] => mergeBlocked(...events.map((e) => nightsOf(e.start, e.end)));

const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
const ics = (d: ISODate) => d.replace(/-/g, '');
/** Fold lines longer than 75 octets. */
const fold = (line: string) => line.match(/.{1,74}/g)!.join('\r\n ');

/** Groups blocked nights into stays and writes a feed other platforms can import. */
export function generateIcs(p: Pick<Property, 'id' | 'blockedDates'> & { name: string }, now: Date = new Date()): string {
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const nights = [...p.blockedDates].sort();
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Perfect Properties//El Gouna Holiday Rentals//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', fold(`X-WR-CALNAME:${esc(p.name)}`)];
  let i = 0;
  while (i < nights.length) {
    const start = nights[i];
    let end = addDays(start, 1);
    while (i + 1 < nights.length && nights[i + 1] === end) {
      i++;
      end = addDays(end, 1);
    }
    lines.push('BEGIN:VEVENT', `UID:${p.id}-${ics(start)}@perfect-properties`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${ics(start)}`, `DTEND;VALUE=DATE:${ics(end)}`, 'SUMMARY:Not available', 'TRANSP:OPAQUE', 'END:VEVENT');
    i++;
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}

export interface SyncResult {
  propertyId: string;
  imported: number;
  blockedDates: ISODate[];
  unbookedDates: ISODate[];
  lastSyncedAt: string;
  errors: string[];
}

/**
 * Pulls both external feeds, merges them with `directBlocked` (our own bookings) and recomputes
 * unbookedDates for the Promotions engine. Failed feeds keep the property's previous nights.
 */
export async function syncProperty(
  p: Property,
  directBlocked: ISODate[],
  fetchImpl: typeof fetch = fetch,
  opts: { today?: ISODate; windowDays?: number } = {},
): Promise<SyncResult> {
  const errors: string[] = [];
  const feeds = [p.airbnbIcalUrl, p.bookingComIcalUrl].filter((u): u is string => !!u);
  const imported: ISODate[][] = [];
  for (const url of feeds) {
    try {
      const res = await fetchImpl(url, { headers: { Accept: 'text/calendar' } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      imported.push(blockedFromEvents(parseIcs(await res.text())));
    } catch (e) {
      errors.push(`${new URL(url).host}: ${(e as Error).message}`);
      imported.push(p.blockedDates);
    }
  }
  const today = opts.today ?? cairoToday();
  const blockedDates = mergeBlocked(directBlocked, ...imported);
  return {
    propertyId: p.id,
    imported: imported.reduce((n, l) => n + l.length, 0),
    blockedDates,
    unbookedDates: unbookedDates(blockedDates, today, opts.windowDays),
    lastSyncedAt: new Date().toISOString(),
    errors,
  };
}
