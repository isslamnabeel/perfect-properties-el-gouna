import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { AppProvider } from './app/state';
import { detectLang, I18nProvider, loadLocale } from './i18n';
import { startAnalytics } from './services/analytics';
import { wireClickSounds } from './hooks/useSound';
import './styles/mockup.css';
import './styles/app.css';
import './styles/lagoon.css';

const lang = detectLang();
loadLocale(lang).then((dict) => {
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
