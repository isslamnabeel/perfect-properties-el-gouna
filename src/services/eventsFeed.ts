/**
 * Typed loader for the agent-refreshable events feed (src/data/elGounaEvents.json).
 * An AI routine updates ONLY the JSON file (see AGENTS.md -> Events feed contract); the UI never
 * needs to change. Invalid entries are dropped, past events are hidden, the list is sorted by date.
 */
import feed from '../data/elGounaEvents.json';
import { cairoToday, isISODate } from '../core/dates';
import type { ElGounaEvent, EventCategory, ISODate } from '../core/types';

export const EVENT_CATEGORIES: EventCategory[] = ['events', 'parties', 'competitions', 'things'];

export function validateEvent(e: unknown): e is ElGounaEvent {
  if (!e || typeof e !== 'object') return false;
  const x = e as Record<string, unknown>;
  return (
    typeof x.id === 'string' &&
    EVENT_CATEGORIES.includes(x.category as EventCategory) &&
    typeof x.title === 'string' &&
    typeof x.summary === 'string' &&
    isISODate(x.date) &&
    (x.endDate === undefined || isISODate(x.endDate)) &&
    typeof x.venue === 'string' &&
    typeof x.area === 'string' &&
    typeof x.sourceUrl === 'string' &&
    /^https:\/\//.test(x.sourceUrl) &&
    typeof x.sourceName === 'string'
  );
}

export function loadEvents(today: ISODate = cairoToday(), raw: unknown = feed): ElGounaEvent[] {
  const list = (raw as { events?: unknown[] }).events ?? [];
  return list
    .filter(validateEvent)
    .filter((e) => (e.endDate ?? e.date) >= today)
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

export const feedMeta = { updatedAt: (feed as { updatedAt: string }).updatedAt, updatedBy: (feed as { updatedBy: string }).updatedBy };
