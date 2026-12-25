import { useEffect, useRef } from 'react';
import { prefersReducedMotion } from '../hooks/useTheme';

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
const ramp = (p: number, a: number, b: number) => clamp01((p - a) / (b - a));

/**
 * Fixed ambient drone layer. One passive scroll listener + rAF writes CSS variables
 * on the layer itself — no React state, so scrolling never re-renders the tree.
 */
export function DroneJourney() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const reduce = prefersReducedMotion();
    let ticking = false;

    const paint = () => {
      ticking = false;
      const max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
      const p = clamp01(scrollY / max);
      const sand = ramp(p, 0.02, 0.14);
      const life = ramp(p, 0.16, 0.28) * (1 - ramp(p, 0.52, 0.64));
      const lagoon = ramp(p, 0.48, 0.64);
      const open = ramp(p, 0.72, 0.88);
      const kayak = ramp(p, 0.54, 0.66) * (1 - ramp(p, 0.78, 0.9));
      const kite = ramp(p, 0.78, 0.9);
      el.style.setProperty('--p', p.toFixed(4));
      el.style.setProperty('--sand', sand.toFixed(4));
      el.style.setProperty('--life', life.toFixed(4));
      el.style.setProperty('--lagoon', lagoon.toFixed(4));
      el.style.setProperty('--open', open.toFixed(4));
      el.style.setProperty('--kayak', kayak.toFixed(4));
      el.style.setProperty('--kite', kite.toFixed(4));
      if (!reduce) {
        el.style.setProperty('--life-y', `${(p * 80).toFixed(1)}px`);
        el.style.setProperty('--kayak-x', `${((p - 0.54) * 180).toFixed(1)}px`);
        el.style.setProperty('--kite-x', `${((p - 0.78) * 220).toFixed(1)}px`);
        el.style.setProperty('--water-y', `${(open * -40).toFixed(1)}px`);
      }
    };

    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(paint);
    };

    paint();
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', onScroll, { passive: true });
    return () => {
      removeEventListener('scroll', onScroll);
      removeEventListener('resize', onScroll);
    };
  }, []);

  return (
    <div className="drone" ref={ref} aria-hidden="true">
      <div className="drone-sand" />
      <div className="drone-life">
        <img className="fig walker" src="/img/fig-walker.webp" alt="" />
        <img className="fig relax" src="/img/fig-relax.webp" alt="" />
        <img className="fig carry" src="/img/fig-carry.webp" alt="" />
      </div>
      <div className="drone-lagoon">
        <img className="fig kayak" src="/img/fig-kayak.webp" alt="" />
      </div>
      <div className="drone-open">
        <img className="fig kite" src="/img/fig-kite.webp" alt="" />
      </div>
    </div>
  );
}
