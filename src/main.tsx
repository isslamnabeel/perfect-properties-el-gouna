import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { AppProvider } from './app/state';
import { detectLang, I18nProvider, loadLocale } from './i18n';
import { startAnalytics } from './services/analytics';
import { wireClickSounds } from './hooks/useSound';
import './styles/mockup.css';
import './styles/app.css';

/*
 * After a new deploy the files of the previous build are gone. A page that was already open then
 * fails to load a lazy part (a page, a language). Reload once to pick up the new build instead of
 * leaving a broken page; the flag stops a reload loop if the files are really missing.
 */
const RELOAD_KEY = 'pp-reloaded-for-new-build';
function reloadOnce() {
  try {
    if (sessionStorage.getItem(RELOAD_KEY)) return;
    sessionStorage.setItem(RELOAD_KEY, '1');
  } catch { /* private mode: still reload once */ }
  location.reload();
}
window.addEventListener('vite:preloadError', (e) => { e.preventDefault(); reloadOnce(); });
setTimeout(() => { try { sessionStorage.removeItem(RELOAD_KEY); } catch { /* ignore */ } }, 15000);

const lang = detectLang();
loadLocale(lang).catch((err) => { reloadOnce(); throw err; }).then((dict) => {
  wireClickSounds();
  startAnalytics();
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <I18nProvider initial={lang} initialDict={dict}>
        <AppProvider>
          <App />
        </AppProvider>
      </I18nProvider>
    </StrictMode>,
  );
});
