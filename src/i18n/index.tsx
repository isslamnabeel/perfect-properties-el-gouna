/**
 * i18n: 12 languages from day one, automatic browser-locale detection, manual switcher that
 * persists the choice, full RTL for Arabic. English is bundled; other locales load on demand.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import en, { type Key } from './locales/en';
import type { Locale } from './types';

export { LANGS, LANG_CODES, isLang, detectLang, langFromAcceptLanguage, STORE_KEY, type Lang } from './detect';
import { STORE_KEY, type Lang } from './detect';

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
