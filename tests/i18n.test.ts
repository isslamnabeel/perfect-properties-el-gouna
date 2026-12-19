import { readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import en from '../src/i18n/locales/en';
import { LANG_CODES, detectLang, langFromAcceptLanguage } from '../src/i18n/detect';

describe('i18n', () => {
  it('ships exactly the 12 languages', () => {
    const files = readdirSync('src/i18n/locales').map((f) => f.replace('.ts', '')).sort();
    expect(files).toEqual([...LANG_CODES].sort());
    expect(LANG_CODES).toHaveLength(12);
  });
  it.each(LANG_CODES)('%s has every English key, non-empty', async (code) => {
    const d = (await import(`../src/i18n/locales/${code}.ts`)).default as Record<string, string>;
    for (const k of Object.keys(en)) expect(d[k], `${code}.${k}`).toBeTruthy();
  });
  it('detects the browser language and falls back to English', () => {
    expect(detectLang(null, ['de-DE', 'en'])).toBe('de');
    expect(detectLang(null, ['ja-JP'])).toBe('en');
    expect(detectLang('ar', ['de'])).toBe('ar');
    expect(langFromAcceptLanguage('fr-CH, fr;q=0.9, en;q=0.8')).toBe('fr');
  });
});
