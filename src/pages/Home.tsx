import { memo, useEffect, useRef } from 'react';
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

/** Isolated so header, search and starfish state changes cannot remount or reload the Hero clip. */
const HeroVideo = memo(function HeroVideo() {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    // iOS Safari only autoplays muted inline video; set the properties as well as the attributes.
    v.muted = true;
    v.defaultMuted = true;
    v.playsInline = true;
    if (prefersReducedMotion()) {
      v.pause();
      v.removeAttribute('autoplay');
      return;
    }
    const play = () => { if (v.paused) void v.play().catch(() => { /* poster stays visible if autoplay is blocked */ }); };
    play();
    const onVis = () => { if (document.hidden) v.pause(); else play(); };
    const onPause = () => { if (!document.hidden) play(); };
    document.addEventListener('visibilitychange', onVis);
    v.addEventListener('pause', onPause);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      v.removeEventListener('pause', onPause);
    };
  }, []);

  return (
    <video
      ref={videoRef}
      className="hero-vid"
      autoPlay
      muted
      loop
      playsInline
      poster="/assets/perfect-properties-poster.webp"
      preload="auto"
      aria-hidden="true"
      disablePictureInPicture
      disableRemotePlayback
    >
      <source src="/assets/perfect-properties-web.mp4" type="video/mp4" />
    </video>
  );
});

/**
 * Homepage, EXACT section order from the brief:
 *  1 Header (App) · 2 Hot Properties (above the search card) · 3 Search card · 4 Quick filters
 *  5 Explore by Neighborhood · 6 Available Homes · 7 What's Happening in El Gouna
 * The Hero is a full-bleed looping beach video (muted, inline) with a first-frame poster.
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
        <HeroVideo />
        <div className="scrim" aria-hidden="true" />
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
