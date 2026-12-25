import { useRef, useState } from 'react';
import { useApp } from '../app/state';
import { navigate } from '../app/router';
import { isFree } from '../core/availability';
import { HOT } from '../data/properties';
import { AREA_BY_KEY } from '../data/areas';
import { contentLang, useI18n } from '../i18n';
import { playClick } from '../hooks/useSound';
import { Ico } from './Icons';
import { PropertyImage } from './PropertyImage';

const TAG = { hot: 'tag_hot', top: 'tag_top', value: 'tag_value' } as const;

/**
 * "Hot Properties": 3-card depth stack above the search card. One card at a time; the outgoing
 * card slides out and fades while the next slides in (translate / opacity / z-index). Swipe,
 * prev/next arrows and dots. Look and motion come from the approved homepage mockup.
 */
export function HotProperties() {
  const { t, lang, dir } = useI18n();
  const { properties, quoteFor, money, search } = useApp();
  const cl = contentLang(lang);
  const items = HOT.map((h) => ({ ...h, p: properties.find((x) => x.id === h.id)! })).filter((x) => x.p);
  const [i, setI] = useState(0);
  const [out, setOut] = useState<{ idx: number; d: number } | null>(null);
  const busy = useRef(false);
  const x0 = useRef<number | null>(null);
  const moved = useRef(false);

  const show = (n: number, d: number) => {
    if (busy.current || n === i) return;
    busy.current = true;
    setOut({ idx: i, d: dir === 'rtl' ? -d : d });
    setI(n);
    setTimeout(() => { setOut(null); busy.current = false; }, 460);
  };
  const go = (d: number) => show((i + d + items.length) % items.length, d);

  if (!items.length) return null;
  return (
    <section className="sec hot-sec" id="hot" aria-labelledby="hotT">
      <div className="wrap">
        <div className="gband rv in">
          <div className="ghd">
            <h2 id="hotT">{t('h_hot')}</h2>
            <span className="ctag">{t(TAG[items[i].tag])}</span>
            <span className="hint">{t('hot_hint')}</span>
          </div>
          <div
            className="stack"
            aria-roledescription="carousel"
            aria-label={t('h_hot')}
            onPointerDown={(e) => { x0.current = e.clientX; moved.current = false; }}
            onPointerUp={(e) => {
              if (x0.current === null) return;
              const dx = e.clientX - x0.current;
              x0.current = null;
              if (Math.abs(dx) > 40) { moved.current = true; go((dx < 0) !== (dir === 'rtl') ? 1 : -1); playClick(); }
            }}
            onPointerCancel={() => { x0.current = null; }}
            onClickCapture={(e) => { if (moved.current) { e.stopPropagation(); e.preventDefault(); moved.current = false; } }}
          >
            {items.map(({ p, tag }, k) => {
              const on = k === i;
              const leaving = out?.idx === k;
              const free = search.checkIn && search.checkOut ? isFree(p, search.checkIn, search.checkOut) : true;
              const q = free ? quoteFor(p) : null;
              const style: React.CSSProperties = on
                ? { transform: 'translateX(0)', opacity: 1, zIndex: 2, visibility: 'visible' }
                : leaving
                  ? { transform: `translateX(${-out!.d * 60}%)`, opacity: 0, zIndex: 3, visibility: 'visible' }
                  : { transform: `translateX(${(out ? out.d : 1) * 60}%)`, opacity: 0, zIndex: 1, visibility: 'hidden', transition: 'none' };
              return (
                <article key={p.id} className="sc" style={style} aria-hidden={!on} onClick={() => navigate(`/stay/${p.id}`)}>
                  <PropertyImage src={p.image} width={1200} loading={k ? 'lazy' : 'eager'} sizes="(max-width: 640px) 90vw, 420px" />
                  <span className="ctag">{t(TAG[tag])}</span>
                  <div className="ov">
                    <span className="sar">{AREA_BY_KEY[p.area].text[cl].name}</span>
                    <h3>{p.text[cl].name}</h3>
                    <div className="row">
                      <span className="pr2">
                        {q ? <>{money(q.total)} <small>{t('total')}</small></> : free ? <small>{t('from_night', { x: money(p.nightlyRate) })}</small> : <small>{t('hot_na')}</small>}
                      </span>
                      <button type="button" className="vs" tabIndex={on ? 0 : -1} onClick={(e) => { e.stopPropagation(); navigate(`/stay/${p.id}`); }}>
                        {t('view_stay')}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
          <div className="gctrl">
            <button type="button" className="garr" aria-label={t('prev_h')} onClick={() => go(-1)}><Ico id="chev" className="ico prevI" /></button>
            <div className="gdots">
              {items.map(({ p }, k) => (
                <button key={p.id} type="button" aria-current={k === i} aria-label={t('show_n', { x: p.text[cl].name })} onClick={() => show(k, k > i ? 1 : -1)} />
              ))}
            </div>
            <button type="button" className="garr" aria-label={t('next_h')} onClick={() => go(1)}><Ico id="chev" className="ico nextI" /></button>
          </div>
        </div>
      </div>
    </section>
  );
}
