import { useCallback, useEffect, useState } from 'react';

/** Light sand theme by default (Iss's choice); the moon button switches to dark and is remembered. */
export function useTheme() {
  const [dark, setDark] = useState(() => { try { return localStorage.getItem('pp-theme') === 'dark'; } catch { return false; } });
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', dark ? '#0B1F26' : '#F8F4EC');
    try { localStorage.setItem('pp-theme', dark ? 'dark' : 'light'); } catch { /* ignore */ }
  }, [dark]);
  return { dark, toggle: useCallback(() => setDark((d) => !d), []) };
}

export const prefersReducedMotion = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
