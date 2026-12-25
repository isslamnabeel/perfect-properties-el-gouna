/** App-wide state: data from the API, the search, currency, favourites, compare and toasts. */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { cairoToday, nextWeekend } from '../core/dates';
import { quote } from '../core/pricing';
import { activePromotions, DEFAULT_AUTO_REWARDS, type AutoRewardsConfig } from '../core/promotions/autoRewards';
import { BUDGET_MAX } from '../core/search';
import type { ISODate, Property, Quote, SearchState } from '../core/types';
import { buildSampleProperties } from '../data/properties';
import { api } from '../services/apiClient';
import { useI18n } from '../i18n';

export type Currency = 'EGP' | 'EUR' | 'USD';
/** SAMPLE exchange rates (EGP per unit). Replace with the real ones (see AGENTS.md -> Open items). */
export const RATES: Record<Currency, number> = { EGP: 1, EUR: 55, USD: 50 };

const get = (k: string, d: string) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } };
const set = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* ignore */ } };

interface AppCtx {
  today: ISODate;
  properties: Property[];
  promotions: AutoRewardsConfig;
  ready: boolean;
  search: SearchState;
  setSearch: (fn: (s: SearchState) => SearchState) => void;
  currency: Currency;
  setCurrency: (c: Currency) => void;
  money: (egp: number) => string;
  quoteFor: (p: Property, checkIn?: ISODate | null, checkOut?: ISODate | null) => Quote | null;
  favs: Set<string>;
  toggleFav: (id: string) => boolean;
  compare: string[];
  toggleCompare: (id: string) => 'added' | 'removed' | 'full';
  clearCompare: () => void;
  toast: (msg: string) => void;
  toastMsg: string;
  refresh: () => void;
}

const Ctx = createContext<AppCtx | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const { lang } = useI18n();
  const today = useMemo(() => cairoToday(), []);
  // Sample data renders instantly; the API (or the local fallback) replaces it a moment later.
  const [properties, setProperties] = useState<Property[]>(() => buildSampleProperties(today));
  const [promotions, setPromotions] = useState<AutoRewardsConfig>(DEFAULT_AUTO_REWARDS);
  const [ready, setReady] = useState(false);
  const [search, setSearchState] = useState<SearchState>(() => {
    const w = nextWeekend(today);
    return { checkIn: w.checkIn, checkOut: w.checkOut, guests: 2, area: 'all', kind: 'all', bedrooms: 0, bathrooms: 0, maxBudget: BUDGET_MAX, features: [], deep: [] };
  });
  const [currency, setCur] = useState<Currency>(() => (['EGP', 'EUR', 'USD'].includes(get('pp-cur', 'EGP')) ? (get('pp-cur', 'EGP') as Currency) : 'EGP'));
  const [favs, setFavs] = useState<Set<string>>(() => new Set(get('pp-favs', '').split(',').filter(Boolean)));
  const [compare, setCompare] = useState<string[]>([]);
  const [toastMsg, setToast] = useState('');
  const tt = useRef<ReturnType<typeof setTimeout>>(undefined);

  const refresh = useCallback(() => {
    Promise.all([api.listProperties(), api.promotions()])
      .then(([ps, pr]) => {
        setProperties(ps);
        setPromotions(activePromotions(pr.config));
      })
      .catch(() => { /* keep sample data */ })
      .finally(() => setReady(true));
  }, []);
  useEffect(refresh, [refresh]);

  const money = useCallback(
    (egp: number) => {
      const n = Math.round(egp / RATES[currency]).toLocaleString('en-US');
      if (currency === 'EGP') return lang === 'ar' ? `${n} ج.م` : `EGP ${n}`;
      return (currency === 'EUR' ? '€' : '$') + n;
    },
    [currency, lang],
  );

  const quoteFor = useCallback(
    (p: Property, a: ISODate | null = search.checkIn, b: ISODate | null = search.checkOut) => (a && b && b > a ? quote(p, a, b, { today, promotions }) : null),
    [search.checkIn, search.checkOut, today, promotions],
  );

  const value: AppCtx = {
    today,
    properties,
    promotions,
    ready,
    search,
    setSearch: setSearchState,
    currency,
    setCurrency: (c) => { setCur(c); set('pp-cur', c); },
    money,
    quoteFor,
    favs,
    toggleFav: (id) => {
      const next = new Set(favs);
      const on = !next.has(id);
      on ? next.add(id) : next.delete(id);
      setFavs(next);
      set('pp-favs', [...next].join(','));
      return on;
    },
    compare,
    toggleCompare: (id) => {
      if (compare.includes(id)) { setCompare(compare.filter((x) => x !== id)); return 'removed'; }
      if (compare.length >= 3) return 'full';
      setCompare([...compare, id]);
      return 'added';
    },
    clearCompare: () => setCompare([]),
    toast: (m) => { setToast(m); clearTimeout(tt.current); tt.current = setTimeout(() => setToast(''), 3200); },
    toastMsg,
    refresh,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useApp outside AppProvider');
  return c;
}

/** WhatsApp business number: not given yet, so links let the guest pick a chat. Set VITE_WA_NUMBER. */
const WA_NUMBER = ((import.meta.env.VITE_WA_NUMBER as string | undefined) ?? '').replace(/\D/g, '');
export const waLink = (msg: string) => `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(msg)}`;
