/** Pure language helpers (no React, no Vite): used by the web app and the API server. */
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

export const STORE_KEY = 'pp-lang';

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
