import { useEffect, useRef, useState } from 'react';
import { useApp } from '../app/state';
import { matches } from '../core/search';
import type { AreaKey } from '../core/types';
import { AREAS } from '../data/areas';
import { prefersReducedMotion } from '../hooks/useTheme';
import { contentLang, useI18n } from '../i18n';
import { Ico } from './Icons';
import { PropertyImage } from './PropertyImage';

/**
 * "Explore by Neighborhood": centered snap cards with neighbours peeking on both sides.
 * Tap filters Available Homes; tap again resets to all.
 */
export function Neighborhoods({ onPick }: { onPick: () => void }) {
  const { t, lang, cnt } = useI18n();
  const { search, setSearch, properties } = useApp();
  const cl = contentLang(lang);
  const sc = useRef<HTMLDivElement>(null);
  const [idx, setIdx] = useState(0);

  const cards = () => [...(sc.current?.querySelectorAll<HTMLElement>('.ac') ?? [])];
  const current = () => {
    const el = sc.current, cs = cards();
    if (!el || !cs.length) return 0;
    const mid = el.getBoundingClientRect().left + el.clientWidth / 2;
    let best = 0, dist = Infinity;
    cs.forEach((c, i) => { const r = c.getBoundingClientRect(); const d = Math.abs(r.left + r.width / 2 - mid); if (d < dist) { dist = d; best = i; } });
    return best;
  };
  const goTo = (i: number) => {
    const cs = cards();
    const c = cs[Math.max(0, Math.min(cs.length - 1, i))];
    c?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'nearest', inline: 'center' });
  };
  useEffect(() => {
    const el = sc.current;
    if (!el) return;
    let tm: ReturnType<typeof setTimeout>;
    const f = () => { clearTimeout(tm); tm = setTimeout(() => setIdx(current()), 60); };
    el.addEventListener('scroll', f, { passive: true });
    return () => el.removeEventListener('scroll', f);
  }, []);

  const pick = (k: AreaKey) => {
    setSearch((s) => ({ ...s, area: s.area === k ? 'all' : k }));
    onPick();
  };

  return (
    <section className="sec" id="areas" aria-labelledby="areasT">
      <div className="wrap">
        <div className="gband rv in">
          <div className="ghd">
            <h2 id="areasT">{t('h_areas')}</h2>
            <span className="hint">{t('areas_hint')}</span>
          </div>
          <div className="nbw">
            <div className="nbs peek" ref={sc}>
              {AREAS.map((a) => {
                const n = properties.filter((p) => matches(p, { ...search, area: a.key })).length;
                const on = search.area === a.key;
                return (
                  <button key={a.key} type="button" className="ac" aria-pressed={on} onClick={() => pick(a.key)}>
                    <span className="ph2">
                      <PropertyImage src={a.image} width={720} height={480} />
                      <span className="wpill">{n ? cnt(n, 'home') : t('full_dates')}</span>
                    </span>
                    <span className="b">
                      <span className="an">{a.text[cl].name}</span>
                      <span className="ds">{a.text[cl].blurb}</span>
                      <span className="xa">{t(on ? 'showing' : 'explore')}</span>
                    </span>
                  </button>
                );
              })}
            </div>
            <button type="button" className="garr gp" aria-label={t('prev_a')} onClick={() => goTo(current() - 1)}><Ico id="chev" className="ico prevI" /></button>
            <button type="button" className="garr gn" aria-label={t('next_a')} onClick={() => goTo(current() + 1)}><Ico id="chev" className="ico nextI" /></button>
          </div>
          <div className="gctrl" style={{ marginTop: 12 }}>
            <div className="gdots">
              {AREAS.map((a, i) => <button key={a.key} type="button" aria-current={i === idx} aria-label={t('show_n', { x: a.text[cl].name })} onClick={() => goTo(i)} />)}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
