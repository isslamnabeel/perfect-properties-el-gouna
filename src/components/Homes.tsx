import { useApp, waLink } from '../app/state';
import { navigate } from '../app/router';
import { freeCancelUntil } from '../core/availability';
import { matches } from '../core/search';
import type { KindFilter, Property } from '../core/types';
import { AREA_BY_KEY } from '../data/areas';
import { contentLang, useI18n } from '../i18n';
import type { Key } from '../i18n/locales/en';
import { Ico } from './Icons';
import { PropertyImage } from './PropertyImage';
import { Sheet } from './Sheet';
import { useEffect, useState } from 'react';

const KINDS: { key: KindFilter; label: Key }[] = [
  { key: 'all', label: 'type_all' },
  { key: 'villa', label: 'df_villa' },
  { key: 'townhouse', label: 'df_townhouse' },
  { key: 'apartment', label: 'df_apartment' },
];

const BEDS = [0, 1, 2, 3, 4] as const;

function HomeCard({ p }: { p: Property }) {
  const { t, lang, cnt, date } = useI18n();
  const { quoteFor, money, search, favs, toggleFav, compare, toggleCompare, toast, today } = useApp();
  const cl = contentLang(lang);
  const d = p.text[cl];
  const q = quoteFor(p);
  const cx = search.checkIn ? freeCancelUntil(p, search.checkIn) : null;
  const deal = q?.lines.find((l) => l.ruleId && l.discountPct > 0);
  const fav = favs.has(p.id);
  const cmpOn = compare.includes(p.id);
  const share = t('wa_share', { h: d.name, a: AREA_BY_KEY[p.area].text[cl].name, p: q ? money(q.total) : money(p.nightlyRate), d: search.checkIn && search.checkOut ? `${date(search.checkIn)} – ${date(search.checkOut)}` : '', l: `${location.origin}/stay/${p.id}` });
  const open = () => navigate(`/stay/${p.id}`);
  return (
    <article className="hc2" id={p.id}>
      <div className="ph">
        <button type="button" className="op" aria-label={d.name} onClick={open}>
          <PropertyImage src={p.image} width={720} height={450} />
        </button>
        <span className="loc"><Ico id="pin" className="ico s" />{AREA_BY_KEY[p.area].text[cl].name}</span>
        {deal && <span className="dealtag">{t('promo_badge', { p: deal.discountPct, r: t(`rule_${deal.ruleId!.replace('-', '_')}` as Key) })}</span>}
        <button type="button" className="fav" aria-pressed={fav} aria-label={t('fav')} onClick={() => toast(t(toggleFav(p.id) ? 'fav_on' : 'fav_off'))}><Ico id="fav" /></button>
      </div>
      <div className="b">
        <h3><button type="button" onClick={open}>{d.name}</button></h3>
        <p className="pr2">{q ? <>{money(q.total)} <small>{t('total')}</small></> : <small>{t('from_night', { x: money(p.nightlyRate) })}</small>}</p>
        <p className="ds2">{d.description}</p>
        <p className="fx">
          <span><Ico id="users" className="ico s" />{cnt(p.maxGuests, 'guest')}</span>
          <span><Ico id="bed" className="ico s" />{cnt(p.bedrooms, 'bed')}</span>
          <span><Ico id="bath" className="ico s" />{Number.isInteger(p.bathrooms) ? cnt(p.bathrooms, 'bath') : t('baths_n', { n: p.bathrooms })}</span>
        </p>
        {q && search.checkIn && search.checkOut && <div className="n">{t('incl', { n: cnt(q.nights, 'night'), d: `${date(search.checkIn)} – ${date(search.checkOut)}` })}</div>}
        {cx && cx >= today && <div className="fc"><Ico id="check" className="ico s" />{t('free_cx', { d: date(cx) })}</div>}
        <div className="ft3">
          {p.reviewCount > 0 ? (
            <span className="rt3"><span className="st" aria-hidden="true">★</span> <span aria-label={`${p.rating.toFixed(2)} / 5, ${cnt(p.reviewCount, 'review')}`}>{p.rating.toFixed(1)}</span> <small>({p.reviewCount})</small></span>
          ) : (
            <span className="rt3">{t(`df_${p.kind}` as Key)}</span>
          )}
          <div className="acts">
            <button type="button" className="btn2" aria-pressed={cmpOn} onClick={() => toggleCompare(p.id) === 'full' && toast(t('cmp_max'))}>
              <Ico id={cmpOn ? 'check' : 'plus'} className="ico s" />{t(cmpOn ? 'cmp_on' : 'cmp_add')}
            </button>
            <a className="wab" href={waLink(share)} target="_blank" rel="noopener" aria-label={t('share')} title={t('share')}><Ico id="wa" /><span className="sr">{t('share')}</span></a>
          </div>
        </div>
      </div>
    </article>
  );
}

function CompareTray() {
  const { t, lang, cnt, date } = useI18n();
  const { compare, clearCompare, properties, quoteFor, money, search, today } = useApp();
  const [open, setOpen] = useState(false);
  const cl = contentLang(lang);
  const hs = compare.map((id) => properties.find((p) => p.id === id)!).filter(Boolean);
  useEffect(() => { document.body.classList.toggle('trayon', hs.length > 0); }, [hs.length]);
  if (!hs.length) return null;
  const cell = (f: (p: Property) => React.ReactNode) => hs.map((p) => <td key={p.id}>{f(p)}</td>);
  return (
    <>
      <div className="tray">
        <div className="th">{hs.map((p) => <PropertyImage key={p.id} src={p.image} alt={p.text[cl].name} width={240} />)}</div>
        <div className="tx">{t('cmp_sel', { n: hs.length })}</div>
        <button type="button" className="tlink" onClick={clearCompare}>{t('cmp_clear')}</button>
        <button type="button" className="btn" disabled={hs.length < 2} style={hs.length < 2 ? { opacity: 0.5 } : undefined} onClick={() => setOpen(true)}>{t('cmp_btn')}</button>
      </div>
      <Sheet open={open} onClose={() => setOpen(false)} label={t('cmp_title')}>
        <h3>{t('cmp_title')}</h3>
        <div style={{ overflowX: 'auto' }}>
          <table className="cmp">
            <tbody>
              <tr><th />{cell((p) => <><PropertyImage src={p.image} width={240} /><b>{p.text[cl].name}</b></>)}</tr>
              <tr><th>{t('cmp_best')}</th>{cell((p) => p.text[cl].bestFor)}</tr>
              <tr><th>{t('cmp_total')}</th>{cell((p) => { const q = quoteFor(p); return <b>{q ? money(q.total) : t('from_night', { x: money(p.nightlyRate) })}</b>; })}</tr>
              <tr><th>{t('cmp_sleeps')}</th>{cell((p) => `${cnt(p.maxGuests, 'guest')} · ${cnt(p.bedrooms, 'bed')}`)}</tr>
              <tr><th>{t('cmp_area')}</th>{cell((p) => AREA_BY_KEY[p.area].text[cl].name)}</tr>
              <tr><th>{t('cmp_rating')}</th>{cell((p) => p.reviewCount ? `${p.rating.toFixed(2)} (${cnt(p.reviewCount, 'review')})` : '—')}</tr>
              <tr><th>{t('cmp_cx')}</th>{cell((p) => { const d = search.checkIn ? freeCancelUntil(p, search.checkIn) : null; return d && d >= today ? date(d) : '—'; })}</tr>
            </tbody>
          </table>
        </div>
      </Sheet>
    </>
  );
}

/** "Available Homes": live-filtered by the search card, quick filters, type, bedrooms and neighbourhood taps. */
export function Homes() {
  const { t, lang, cnt, date } = useI18n();
  const { properties, search, setSearch } = useApp();
  const cl = contentLang(lang);
  const list = properties.filter((p) => matches(p, search));

  const dt = search.checkIn && search.checkOut ? `${date(search.checkIn)} – ${date(search.checkOut)}` : '';
  const n = <b>{cnt(list.length, 'home')}</b>;
  const g = cnt(search.guests, 'guest');
  const line = !dt ? t('rline_nodate', { n: '\u0000', g }) : search.area === 'all' ? t('rline', { n: '\u0000', d: dt, g }) : t('rline_area', { n: '\u0000', a: AREA_BY_KEY[search.area].text[cl].name, d: dt, g });
  const [a, b] = line.split('\u0000');

  const setKind = (kind: KindFilter) => setSearch((s) => ({ ...s, kind }));
  const setBeds = (bedrooms: number) => setSearch((s) => ({ ...s, bedrooms }));

  return (
    <section className="sec" id="homes" aria-labelledby="homesT">
      <div className="wrap">
        <div className="shd rv in">
          <div>
            <h2 id="homesT">{t('h_homes')}</h2>
            <p className="rline" aria-live="polite">{a}{n}{b}</p>
          </div>
          {search.area !== 'all' && <button type="button" className="chip" onClick={() => setSearch((s) => ({ ...s, area: 'all' }))}>{t('show_all')}</button>}
        </div>
        <div className="homefilters" role="group" aria-label={t('browse_filters')}>
          <div className="hfrow" role="group" aria-label={t('dfs_type')}>
            {KINDS.map(({ key, label }) => (
              <button key={key} type="button" className="chip" aria-pressed={search.kind === key} onClick={() => setKind(key)}>{t(label)}</button>
            ))}
          </div>
          <div className="hfrow" role="group" aria-label={t('f_bd')}>
            {BEDS.map((nBeds) => (
              <button key={nBeds} type="button" className="chip" aria-pressed={search.bedrooms === nBeds} onClick={() => setBeds(nBeds)}>
                {nBeds === 0 ? t('any') : `${nBeds}+`}
              </button>
            ))}
          </div>
        </div>
        <div className="hwrap">
          <div className="homes">
            {list.length ? (
              list.map((p) => <HomeCard key={p.id} p={p} />)
            ) : (
              <div className="empty" style={{ gridColumn: '1/-1' }}>
                <p style={{ margin: 0 }}>{t('none')}</p>
                {search.area !== 'all' && <button type="button" className="btn2" onClick={() => setSearch((s) => ({ ...s, area: 'all' }))}>{t('see_all')}</button>}
              </div>
            )}
          </div>
        </div>
      </div>
      <CompareTray />
    </section>
  );
}
