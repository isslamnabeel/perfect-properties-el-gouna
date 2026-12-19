/**
 * Customer analytics & marketing insights. Privacy-first, no third-party script:
 * entry and exit pages, page views, clicks (`data-track` or any button/link), booking funnel
 * steps, property views, locale, and country (the server adds it from the edge header).
 * Events batch to POST /api/analytics with sendBeacon. Plug GA4 / PostHog later by adding a sink.
 */
export type FunnelStep = 'search' | 'view_property' | 'start_booking' | 'guest_details' | 'confirm_booking' | 'booking_confirmed';

export interface AnalyticsEvent {
  type: 'page_view' | 'click' | 'funnel' | 'property_view' | 'exit' | 'search';
  path: string;
  at: string;
  sessionId: string;
  locale: string;
  data?: Record<string, string | number | boolean | null>;
}

type Sink = (events: AnalyticsEvent[]) => void;

const ENDPOINT = ((import.meta.env.VITE_API_BASE as string | undefined) ?? '') + '/api/analytics';
let queue: AnalyticsEvent[] = [];
let timer: ReturnType<typeof setTimeout> | null = null;
const sinks: Sink[] = [
  (events) => {
    const body = JSON.stringify({ events, referrer: document.referrer || null, entry: sessionStorage.getItem('pp-entry') });
    if (!navigator.sendBeacon?.(ENDPOINT, new Blob([body], { type: 'application/json' }))) {
      fetch(ENDPOINT, { method: 'POST', body, headers: { 'Content-Type': 'application/json' }, keepalive: true }).catch(() => {});
    }
  },
];

const sid = () => {
  let s = sessionStorage.getItem('pp-sid');
  if (!s) {
    s = Math.random().toString(36).slice(2) + Date.now().toString(36);
    sessionStorage.setItem('pp-sid', s);
    sessionStorage.setItem('pp-entry', location.pathname);
  }
  return s;
};

function flush() {
  if (!queue.length) return;
  const batch = queue;
  queue = [];
  sinks.forEach((s) => { try { s(batch); } catch { /* never break the page */ } });
}

export function track(type: AnalyticsEvent['type'], data?: AnalyticsEvent['data']) {
  if (typeof window === 'undefined' || navigator.doNotTrack === '1') return;
  queue.push({ type, path: location.pathname + location.search, at: new Date().toISOString(), sessionId: sid(), locale: document.documentElement.lang, data });
  if (timer) clearTimeout(timer);
  timer = setTimeout(flush, 2000);
}

export const funnel = (step: FunnelStep, data?: AnalyticsEvent['data']) => track('funnel', { step, ...data });
export const addSink = (s: Sink) => sinks.push(s);

let started = false;
export function startAnalytics() {
  if (started || typeof window === 'undefined') return;
  started = true;
  track('page_view', { entry: true });
  document.addEventListener(
    'click',
    (e) => {
      const el = (e.target as HTMLElement).closest<HTMLElement>('[data-track],button,a');
      if (!el) return;
      track('click', { id: el.dataset.track ?? el.id ?? null, label: (el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 60) });
    },
    { capture: true, passive: true },
  );
  addEventListener('pagehide', () => {
    track('exit');
    flush();
  });
}

export const pageView = () => track('page_view');
