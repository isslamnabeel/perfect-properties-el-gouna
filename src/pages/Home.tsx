import { useEffect } from 'react';
import { Events } from '../components/Events';
import { StarfishSvg } from '../components/Icons';
import { Homes } from '../components/Homes';
import { HotProperties } from '../components/HotProperties';
import { Neighborhoods } from '../components/Neighborhoods';
import { QuickFilters } from '../components/QuickFilters';
import { SearchCard } from '../components/SearchCard';
import { prefersReducedMotion } from '../hooks/useTheme';
import { useI18n } from '../i18n';

function explore() {
  document.getElementById('search')?.scrollIntoView({
    behavior: prefersReducedMotion() ? 'instant' : 'smooth',
    block: 'start',
  });
  document.getElementById('fArea')?.focus({ preventScroll: true });
}

const toHomes = () => document.getElementById('homes')?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });

/**
 * Homepage, EXACT section order from the brief:
 *  1 Header (App) · 2 Hot Properties (above the search card) · 3 Search card · 4 Quick filters
 *  5 Explore by Neighborhood · 6 Available Homes · 7 What's Happening in El Gouna
 * The El Gouna sea with its light wave onto the sand stays at the top (no video), as in the mockup.
 */
export function Home() {
  const { t } = useI18n();
  useEffect(() => {
    const id = location.hash.slice(1);
    if (id) setTimeout(() => document.getElementById(id)?.scrollIntoView({ block: 'start' }), 50);
  }, []);
  return (
    <>
      <section className="hero sea" id="top" aria-labelledby="heroT">
        <div className="foam" aria-hidden="true" />
        <div className="wrap hc">
          <h1 id="heroT">{t('hero_t')}</h1>
          <p>{t('hero_s')}</p>
          <button type="button" className="sfb heroExplore" id="sfBtn" aria-controls="search" onClick={explore}>
            <StarfishSvg />
            <span>{t('sf_txt')}</span>
          </button>
        </div>
      </section>
      <HotProperties />
      <div className="wrap sw">
        <SearchCard onSearch={toHomes} />
        <QuickFilters />
      </div>
      <Neighborhoods onPick={toHomes} />
      <Homes />
      <Events />
    </>
  );
}
