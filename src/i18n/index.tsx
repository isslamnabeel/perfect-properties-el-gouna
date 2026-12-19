/**
 * i18n: 12 languages from day one, automatic browser-locale detection, manual switcher that
 * persists the choice, full RTL for Arabic. English is bundled; other locales load on demand.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import en, { type Key } from './locales/en';
import type { Locale } from './types';

export const LANGS = [
  { code: 'ar', name: 'العربية' },
  { code: 'en', name: 'English' },
  { code: 'it', name: 'Italiano' },
  { code: 'fr', name: 'Français' },
  { code: 'de', name: 'Deutsch' },
  { code: 'zh', name: '中文' },
  { code: 'fi', name: 'Suomi' },
  { code: 'nl', name: 'Nederlands' },
  { code: 'cs', name: 'Čeština' },
  { code: 'pl', name: 'Polski' },
  { code: 'da', name: 'Dansk' },
  { code: 'es', name: 'Español' },
] as const;
export type Lang = (typeof LANGS)[number]['code'];
export const LANG_CODES = LANGS.map((l) => l.code) as Lang[];
export const isLang = (s: unknown): s is Lang => typeof s === 'string' && (LANG_CODES as string[]).includes(s);

const STORE_KEY = 'pp-lang';

/** Saved choice first, then the browser languages (navigator.languages / Accept-Language), else English. */
export function detectLang(saved: string | null = safeGet(STORE_KEY), prefs: readonly string[] = typeof navigator !== 'undefined' ? navigator.languages ?? [navigator.language] : []): Lang {
  if (isLang(saved)) return saved;
  for (const p of prefs) {
    const base = p.toLowerCase().split('-')[0];
    if (isLang(base)) return base;
  }
  return 'en';
}

/** Server-side variant for an `Accept-Language` header. */
export function langFromAcceptLanguage(header: string | null | undefined): Lang {
  const prefs = (header ?? '')
    .split(',')
    .map((part) => {
      const [tag, q] = part.trim().split(';q=');
      return { tag, q: q ? Number(q) : 1 };
    })
    .filter((x) => x.tag)
    .sort((a, b) => b.q - a.q)
    .map((x) => x.tag);
  return detectLang(null, prefs);
}

function safeGet(k: string) {
  try { return localStorage.getItem(k); } catch { return null; }
}

const loaders = import.meta.glob<{ default: Locale }>(['./locales/*.ts', '!./locales/en.ts']);
const cache: Partial<Record<Lang, Locale>> = { en };

export async function loadLocale(lang: Lang): Promise<Locale> {
  if (cache[lang]) return cache[lang]!;
  const mod = await loaders[`./locales/${lang}.ts`]();
  return (cache[lang] = mod.default);
}

/** BCP 47 tag used for dates and numbers. Latin digits everywhere so prices read the same in every language. */
const intlTag = (l: Lang) => (l === 'ar' ? 'ar-EG-u-nu-latn' : l === 'en' ? 'en-GB' : l === 'zh' ? 'zh-CN' : l);

export type Nouns = 'night' | 'guest' | 'home' | 'bed' | 'bath' | 'review';

interface Ctx {
  lang: Lang;
  dir: 'ltr' | 'rtl';
  setLang: (l: Lang) => void;
  t: (k: Key, v?: Record<string, string | number>) => string;
  cnt: (n: number, noun: Nouns) => string;
  date: (iso: string, o?: Intl.DateTimeFormatOptions) => string;
  intl: string;
}

const I18n = createContext<Ctx | null>(null);

export function I18nProvider({ initial, initialDict, children }: { initial: Lang; initialDict: Locale; children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initial);
  const [dict, setDict] = useState<Locale>(initialDict);

  const setLang = useCallback((l: Lang) => {
    try { localStorage.setItem(STORE_KEY, l); } catch { /* private mode */ }
    loadLocale(l).then((d) => {
      setDict(d);
      setLangState(l);
    });
  }, []);

  useEffect(() => {
    const h = document.documentElement;
    h.lang = lang;
    h.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  const value = useMemo<Ctx>(() => {
    const plural = new Intl.PluralRules(intlTag(lang));
    const fill = (s: string, v: Record<string, string | number> = {}) => s.replace(/\{(\w+)\}/g, (_, x) => String(v[x] ?? ''));
    const t: Ctx['t'] = (k, v) => fill((dict as Record<string, string>)[k] ?? en[k] ?? k, v);
    const cnt: Ctx['cnt'] = (n, noun) => {
      const d = dict as Record<string, string | undefined>;
      const form = n === 0 ? 'other' : plural.select(n);
      return fill(d[`n_${noun}_${form}`] ?? d[`n_${noun}_other`] ?? (en as Record<string, string>)[`n_${noun}_other`], { n });
    };
    const date: Ctx['date'] = (iso, o = { day: 'numeric', month: 'short' }) => {
      const [y, m, dd] = iso.split('-').map(Number);
      return new Date(Date.UTC(y, m - 1, dd, 12)).toLocaleDateString(intlTag(lang), { timeZone: 'UTC', ...o });
    };
    return { lang, dir: lang === 'ar' ? 'rtl' : 'ltr', setLang, t, cnt, date, intl: intlTag(lang) };
  }, [lang, dict, setLang]);

  return <I18n.Provider value={value}>{children}</I18n.Provider>;
}

export function useI18n() {
  const c = useContext(I18n);
  if (!c) throw new Error('useI18n outside I18nProvider');
  return c;
}

/** Property and area copy exists in English and Arabic; other languages read the English copy. */
export const contentLang = (l: Lang): 'en' | 'ar' => (l === 'ar' ? 'ar' : 'en');
