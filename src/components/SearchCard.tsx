import { useEffect, useRef, useState } from 'react';
import { useApp } from '../app/state';
import { prefersReducedMotion } from '../hooks/useTheme';
import { startSea } from '../hooks/useSound';
import { BUDGET_MAX, BUDGET_MIN, BUDGET_STEP, GUESTS_MAX, GUESTS_MIN, ROOMS_MAX, matches } from '../core/search';
import { nightsBetween } from '../core/dates';
import type { AreaFilter, ISODate } from '../core/types';
import { AREAS, AREA_BY_KEY } from '../data/areas';
import { DEEP_FILTERS } from '../data/deepFilters';
import { contentLang, useI18n } from '../i18n';
import type { Key } from '../i18n/locales/en';
import { track } from '../services/analytics';
import { Calendar, pickRange } from './Calendar';
import { ElGounaMap } from './ElGounaMap';
import { Ico, StarfishSvg } from './Icons';
import { PropertyImage } from './PropertyImage';

/** Search engine card. EXACT field order from the brief; look from the approved mockup. */
export function SearchCard({ onSearch }: { onSearch: () => void }) {
  const { t, lang, cnt, date } = useI18n();
  const { search: S, setSearch, money, properties, today } = useApp();
  const cl = contentLang(lang);
  const [panel, setPanel] = useState<null | 'dates' | 'area'>(null);
  const [stage, setStage] = useState<'in' | 'out'>('in');
  const [calBase, setCalBase] = useState<ISODate>(S.checkIn ?? today);
  const [deepOpen, setDeepOpen] = useState(false);
  const [budget, setBudget] = useState(S.maxBudget);
  const [spin, setSpin] = useState(false);
  const [mobile, setMobile] = useState(() => matchMedia('(max-width:759px)').matches);
  const spRef = useRef<HTMLDivElement>(null);
  const bT = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    const mq = matchMedia('(max-width:759px)');
    const f = () => setMobile(mq.matches);
    mq.addEventListener('change', f);
    return () => mq.removeEventListener('change', f);
  }, []);

  // Desktop panel closes on an outside press; Escape closes it everywhere.
  useEffect(() => {
    if (!panel) return;
    const down = (e: PointerEvent) => {
      const el = e.target as HTMLElement;
      if (!mobile && !el.closest('#sp') && !el.closest('#fDates') && !el.closest('#fArea')) close();
    };
    const key = (e: KeyboardEvent) => e.key === 'Escape' && close();
    addEventListener('pointerdown', down);
    addEventListener('keydown', key);
    if (mobile) document.body.style.overflow = 'hidden';
    return () => { removeEventListener('pointerdown', down); removeEventListener('keydown', key); document.body.style.overflow = ''; };
  });

  const open = (p: 'dates' | 'area') => {
    setStage(S.checkIn && S.checkOut ? 'in' : S.checkIn ? 'out' : 'in');
    setCalBase(S.checkIn ?? today);
    setPanel(p);
    setTimeout(() => spRef.current?.querySelector<HTMLElement>('#spX')?.focus(), 0);
  };
  const close = () => {
    setPanel(null);
    setSearch((s) => (s.checkIn && !s.checkOut ? { ...s, checkOut: null, checkIn: null } : s));
  };

  const pickDay = (d: ISODate) => {
    const r = pickRange(d, { checkIn: S.checkIn, checkOut: S.checkOut, stage });
    setStage(r.stage);
    setSearch((s) => ({ ...s, checkIn: r.checkIn, checkOut: r.checkOut }));
    if (r.checkIn && r.checkOut && !mobile) setTimeout(() => setPanel((p) => (p === 'dates' ? null : p)), 350);
  };

  const step = (k: 'guests' | 'bedrooms' | 'bathrooms', d: number) =>
    setSearch((s) => {
      const lim = k === 'guests' ? [GUESTS_MIN, GUESTS_MAX] : [0, ROOMS_MAX];
      return { ...s, [k]: Math.min(lim[1], Math.max(lim[0], s[k] + d)) };
    });

  const toggleDeep = (o: string) => setSearch((s) => ({ ...s, deep: s.deep.includes(o) ? s.deep.filter((x) => x !== o) : [...s.deep, o] }));

  const go = () => {
    startSea();
    track('search', { area: S.area, guests: S.guests, nights: S.checkIn && S.checkOut ? nightsBetween(S.checkIn, S.checkOut) : null, deep: S.deep.length });
    setSpin(true);
    setTimeout(() => { setSpin(false); setPanel(null); onSearch(); }, prefersReducedMotion() ? 0 : 520);
  };

  const areaCount = (a: AreaFilter) => properties.filter((p) => matches(p, { ...S, area: a })).length;
  const stepper = (k: 'guests' | 'bedrooms' | 'bathrooms', label: string, min: number, max: number, val: string) => (
    <div className="gstep">
      <button type="button" aria-label={`${t('less')} ${label}`} disabled={S[k] <= min} onClick={() => step(k, -1)}><Ico id="minus" /></button>
      <output aria-live="polite">{val}</output>
      <button type="button" aria-label={`${t('more')} ${label}`} disabled={S[k] >= max} onClick={() => step(k, 1)}><Ico id="plus" /></button>
    </div>
  );
  const nights = S.checkIn && S.checkOut ? nightsBetween(S.checkIn, S.checkOut) : 0;

  return (
    <div className="sbox">
      <div
        className={`gsc${deepOpen ? ' open' : ''}`}
        id="search"
        role="search"
        onPointerDown={() => startSea()}
        onFocusCapture={() => startSea()}
      >
        {/* 1. Area in El Gouna */}
        <div className="f">
          <span className="gl">{t('f_area')}</span>
          <button type="button" className="gbox" id="fArea" aria-haspopup="dialog" onClick={() => open('area')}>
            <span>{S.area === 'all' ? t('all_areas') : AREA_BY_KEY[S.area].text[cl].name}</span>
            <Ico id="pin" style={{ color: '#5b6b7d' }} />
          </button>
        </div>
        {/* 2. Check-in / Check-out */}
        <div className="f">
          <span className="gl">{t('f_dates')}</span>
          <button type="button" className="gbox" id="fDates" aria-haspopup="dialog" onClick={() => open('dates')}>
            <span>{S.checkIn && S.checkOut ? `${date(S.checkIn)} – ${date(S.checkOut)}` : t('add_dates')}</span>
            <Ico id="cal" style={{ color: '#5b6b7d' }} />
          </button>
        </div>
        {/* 3. Guests 1–10 */}
        <div className="f">
          <span className="gl">{t('f_guests')}</span>
          {stepper('guests', t('f_guests'), GUESTS_MIN, GUESTS_MAX, cnt(S.guests, 'guest'))}
        </div>
        {/* 4. Bedrooms & Bathrooms side by side: Any, 1+ … 4+ */}
        <div className="f bdw">
          <span className="gl">{t('f_bd')}</span>
          {stepper('bedrooms', t('f_bd'), 0, ROOMS_MAX, S.bedrooms ? `${S.bedrooms}+` : t('any'))}
        </div>
        <div className="f bdw">
          <span className="gl">{t('f_ba')}</span>
          {stepper('bathrooms', t('f_ba'), 0, ROOMS_MAX, S.bathrooms ? `${S.bathrooms}+` : t('any'))}
        </div>
        {/* 5. Budget per night */}
        <div className="budw">
          <div className="gbud">
            <label className="gl" htmlFor="sMax">{t('f_budget')}</label>
            <span className="bpill">{budget >= BUDGET_MAX ? t('any_budget', { x: money(BUDGET_MAX) }) : t('up_to', { x: money(budget) })}</span>
          </div>
          <input type="range" className="grng" id="sMax" min={BUDGET_MIN} max={BUDGET_MAX} step={BUDGET_STEP} value={budget}
            onChange={(e) => {
              const v = +e.target.value;
              setBudget(v);
              clearTimeout(bT.current);
              bT.current = setTimeout(() => setSearch((s) => ({ ...s, maxBudget: v })), 120);
            }} />
          <div className="gmm"><span>{money(BUDGET_MIN)}</span><span>{money(BUDGET_MAX)}</span></div>
        </div>
        {/* 6. Deep Filter with live active count */}
        <button type="button" className="gbox gdeep" aria-expanded={deepOpen} aria-controls="deep" onClick={() => setDeepOpen((o) => !o)}>
          <b>{t('deep')}{S.deep.length > 0 && <span className="dcount" aria-label={t('deep_active', { n: S.deep.length })}>{S.deep.length}</span>}</b>
          <span>{deepOpen ? `${t('hide')} ▴` : `${t('show')} ▾`}</span>
        </button>
        <div className="deep" id="deep" hidden={!deepOpen}>
          {DEEP_FILTERS.map(({ section, options }) => (
            <div className="dsec" key={section} role="group" aria-label={t(`dfs_${section}` as Key)}>
              <span className="gl">{t(`dfs_${section}` as Key)}</span>
              <div className="dchips">
                {options.map((o) => (
                  <button key={o} type="button" className="chip" aria-pressed={S.deep.includes(o)} onClick={() => toggleDeep(o)}>{t(`df_${o}` as Key)}</button>
                ))}
              </div>
            </div>
          ))}
          {S.deep.length > 0 && <button type="button" className="tlink" onClick={() => setSearch((s) => ({ ...s, deep: [] }))}>{t('clear_all')}</button>}
        </div>
        {/* 7. Search: the boxless 3D El Gouna starfish (Iss's choice over the yellow button) */}
        <button type="button" className={`sfb sgo${spin ? ' spin' : ''}`} id="goBtn" aria-label={t('search_lbl')} data-track="search" onClick={go}>
          <StarfishSvg />
          <span>{t('search_txt')}</span>
        </button>
      </div>

      {panel && (
        <div ref={spRef} className={`sp${mobile ? ' full' : ''}${panel === 'area' ? ' wide' : ''}`} id="sp" role="dialog" aria-modal={mobile} aria-labelledby="spT">
          <div className="sph">
            <button type="button" className="ibtn" id="spX" aria-label={t('close')} onClick={close}><Ico id="x" /></button>
            <span className="stp" />
          </div>
          <h3 id="spT">{panel === 'area' ? t('st_area') : t('cal_title')}</h3>
          <div className="spb">
            {panel === 'dates' ? (
              <>
                <p className="fine" style={{ margin: '0 0 10px' }}>{t(stage === 'out' ? 'pick_out' : 'pick_in')}</p>
                <Calendar base={calBase} months={mobile ? 4 : 2} today={today} checkIn={S.checkIn} checkOut={S.checkOut} onPick={pickDay} onMonth={mobile ? undefined : setCalBase} />
              </>
            ) : (
              <>
                <div className="lcp" role="radiogroup" aria-label={t('f_area')}>
                  {(['all', ...AREAS.map((a) => a.key)] as AreaFilter[]).map((k) => {
                    const n = areaCount(k);
                    return (
                      <button key={k} type="button" className="lct" role="radio" aria-checked={S.area === k} onClick={() => { setSearch((s) => ({ ...s, area: k })); setPanel(null); }}>
                        {k === 'all' ? <span className="all"><Ico id="pin" /></span> : <PropertyImage src={AREA_BY_KEY[k].image} width={240} />}
                        <b>{k === 'all' ? t('all_areas') : AREA_BY_KEY[k].text[cl].name}</b>
                        <small>{n ? cnt(n, 'home') : t('full_dates')}</small>
                      </button>
                    );
                  })}
                </div>
                <ElGounaMap area={S.area} onPick={(a) => { setSearch((s) => ({ ...s, area: a })); setPanel(null); }} />
              </>
            )}
          </div>
          <div className="spf">
            <span className="spsum">{panel === 'dates' && S.checkIn ? (S.checkOut ? `${date(S.checkIn)} – ${date(S.checkOut)} · ${cnt(nights, 'night')}` : date(S.checkIn)) : ''}</span>
            <button type="button" className="btn" onClick={() => { if (S.checkIn && !S.checkOut) setSearch((s) => ({ ...s, checkIn: null })); setPanel(null); }}>{t('done')}</button>
          </div>
        </div>
      )}
    </div>
  );
}
