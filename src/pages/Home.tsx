import { useEffect } from 'react';
import { Events } from '../components/Events';
import { Homes } from '../components/Homes';
import { HotProperties } from '../components/HotProperties';
import { Neighborhoods } from '../components/Neighborhoods';
import { QuickFilters } from '../components/QuickFilters';
import { SearchCard } from '../components/SearchCard';
import { prefersReducedMotion } from '../hooks/useTheme';
import { useI18n } from '../i18n';

const toHomes = () => document.getElementById('homes')?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });

/**
 * Homepage, EXACT section order from the brief:
 *  1 Header (App) · 2 Hot Properties (above the search card) · 3 Search card · 4 Quick filters
 *  5 Explore by Neighborhood · 6 Available Homes · 7 What's Happening in El Gouna
 * The El Gouna sea with its light wave onto the sand stays at the top (aerial preview), as in the mockup.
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
        <video aria-hidden="true" muted playsInline loop autoPlay={!prefersReducedMotion()} poster="/img/sea.webp" src="/img/gouna-shore.mp4" />
        <div aria-hidden="true" style={{position:'absolute',inset:0,background:'linear-gradient(to bottom,rgba(0,36,52,.48),rgba(0,47,55,.28) 40%,transparent 66%)'}} />
        <div className="wrap hc">
          <h1 id="heroT">{t('hero_t')}</h1>
          <p>{t('hero_s')}</p>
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
