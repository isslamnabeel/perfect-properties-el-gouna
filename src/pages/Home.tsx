import { useEffect } from 'react';
import { Events } from '../components/Events';
import { HeroLagoon } from '../components/HeroLagoon';
import { Homes } from '../components/Homes';
import { HotProperties } from '../components/HotProperties';
import { Neighborhoods } from '../components/Neighborhoods';
import { QuickFilters } from '../components/QuickFilters';
import { SearchCard } from '../components/SearchCard';
import { prefersReducedMotion } from '../hooks/useTheme';

const toHomes = () => document.getElementById('homes')?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });

/**
 * Homepage, EXACT section order from the brief:
 *  1 Header (App) · 2 Hot Properties (above the search card) · 3 Search card · 4 Quick filters
 *  5 Explore by Neighborhood · 6 Available Homes · 7 What's Happening in El Gouna
 * Preview Hero: high-altitude top-down aerial (no video) until the look is approved.
 */
export function Home() {
  useEffect(() => {
    const id = location.hash.slice(1);
    if (id) setTimeout(() => document.getElementById(id)?.scrollIntoView({ block: 'start' }), 50);
  }, []);
  return (
    <>
      <HeroLagoon />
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
