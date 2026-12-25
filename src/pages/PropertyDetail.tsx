import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, navigate } from '../app/router';
import { useApp, waLink } from '../app/state';
import { freeCancelUntil, isFree } from '../core/availability';
import { nightsBetween } from '../core/dates';
import { nightlyRate } from '../core/pricing';
import { promotedNights } from '../core/promotions/autoRewards';
import type { ISODate, PropertyPhoto } from '../core/types';
import { Calendar, pickRange } from '../components/Calendar';
import { Ico, StarfishSvg } from '../components/Icons';
import { PropertyImage } from '../components/PropertyImage';
import { AREA_BY_KEY } from '../data/areas';
import { imgSrc, photoUrl } from '../data/images';
import { amenityLabel, roomLabel } from '../data/labels';
import { prefersReducedMotion } from '../hooks/useTheme';
import { contentLang, useI18n } from '../i18n';
import type { Key } from '../i18n/locales/en';
import { funnel, track } from '../services/analytics';

const CHAPTERS = ['view', 'living', 'bedrooms', 'terrace'] as const;

/** Property detail: progressive vertical tour (no WebGL), sticky chapter bar, live calendar, sticky Book Now. */
export default function PropertyDetail({ id }: { id: string }) {
  const { t, lang, cnt, date } = useI18n();
  const { properties, search, setSearch, quoteFor, money, today, promotions } = useApp();
  const p = properties.find((x) => x.id === id);
  const cl = contentLang(lang);
  const [active, setActive] = useState<(typeof CHAPTERS)[number]>('view');
  const [stage, setStage] = useState<'in' | 'out'>('in');
  const [calBase, setCalBase] = useState<ISODate>(search.checkIn ?? today);
  const [spin, setSpin] = useState(false);
  const [lightbox, setLightbox] = useState<number | null>(null);
  const refs = useRef<Record<string, HTMLElement | null>>({});

  useEffect(() => {
    if (p) { track('property_view', { id: p.id }); funnel('view_property', { id: p.id }); }
  }, [p]);

  useEffect(() => {
    const io = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && setActive(e.target.getAttribute('data-ch') as (typeof CHAPTERS)[number])), { rootMargin: '-45% 0px -50% 0px' });
    Object.values(refs.current).forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, [p]);

  useEffect(() => {
    if (lightbox === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightbox(null);
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        const photos = p?.photos?.length ? p.photos : [];
        if (!photos.length) return;
        const dir = (e.key === 'ArrowRight') === (document.documentElement.dir !== 'rtl') ? 1 : -1;
        setLightbox((i) => i === null ? i : (i + dir + photos.length) % photos.length);
      }
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [lightbox, p]);

  const promo = useMemo(() => (p ? promotedNights(p, today, promotions) : new Map()), [p, today, promotions]);
  if (!p) return <div className="wrap pg"><p>{t('none')}</p><Link className="btn2" to="/">{t('back_home')}</Link></div>;

  const busy = new Set(p.blockedDates);
  const { checkIn, checkOut } = search;
  const free = checkIn && checkOut ? isFree(p, checkIn, checkOut) : false;
  const q = free ? quoteFor(p) : null;
  const cx = checkIn ? freeCancelUntil(p, checkIn) : null;
  const d = p.text[cl];
  const spaceText = d.space ?? '';
  const areaName = AREA_BY_KEY[p.area].text[cl].name;
  const galleryPhotos: PropertyPhoto[] = (p.photos?.length ? p.photos : [{ url: photoUrl(p.image), room: null }]).map((ph) => (typeof ph === 'string' ? { url: ph, room: null } : ph));
  const galleryGroups = galleryPhotos.reduce<{ room: string | null; start: number; photos: PropertyPhoto[] }[]>((groups, ph, i) => {
    const last = groups[groups.length - 1];
    if (last && last.room === (ph.room ?? null)) last.photos.push(ph);
    else groups.push({ room: ph.room ?? null, start: i, photos: [ph] });
    return groups;
  }, []);

  const pick = (day: ISODate) => {
    const r = pickRange(day, { checkIn, checkOut, stage });
    // A stay cannot run through a booked night.
    if (r.checkIn && r.checkOut && !isFree(p, r.checkIn, r.checkOut)) {
      setStage('out');
      setSearch((s) => ({ ...s, checkIn: day, checkOut: null }));
      return;
    }
    setStage(r.stage);
    setSearch((s) => ({ ...s, checkIn: r.checkIn, checkOut: r.checkOut }));
  };

  const jump = (c: string) => refs.current[c]?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });

  const book = () => {
    if (!q || !checkIn || !checkOut) { document.getElementById('calendar')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
    funnel('start_booking', { id: p.id });
    setSpin(true);
    setTimeout(() => { setSpin(false); navigate(`/stay/${p.id}/book?in=${checkIn}&out=${checkOut}&g=${Math.min(search.guests, p.maxGuests)}`); }, prefersReducedMotion() ? 0 : 520);
  };

  const discountedNights = q?.lines.filter((l) => l.discountPct > 0) ?? [];
  const msg = t('wa_unit', { h: d.name, a: areaName, d: checkIn && checkOut ? `${date(checkIn)} – ${date(checkOut)}` : '', g: cnt(search.guests, 'guest') });

  return (
    <div className="pd">
      <div className="wrap pdh">
        <Link className="tlink back" to="/#homes"><Ico id="chev" className="ico s prevI" />{t('back_home')}</Link>
        <span className="kick">{areaName}</span>
        <h1 className="pdt">{d.name}</h1>
        <p className="pdm">
          {p.reviewCount > 0 && <span className="rt3"><span className="st" aria-hidden="true">★</span> {p.rating.toFixed(2)} <small>({cnt(p.reviewCount, 'review')})</small></span>}
          <span>{t(`df_${p.kind}` as Key)}</span>
          <span>{t('sleeps', { n: p.maxGuests })}</span>
          <span>{cnt(p.bedrooms, 'bed')}</span>
          <span>{p.beds === 1 ? t('beds_one') : t('beds_n', { n: p.beds })}</span>
          <span>{Number.isInteger(p.bathrooms) ? cnt(p.bathrooms, 'bath') : t('baths_n', { n: p.bathrooms })}</span>
        </p>
        <div className="pdd">{(d.details ?? d.description).split(/\n\n+/).map((para) => <p key={para.slice(0, 48)}>{para}</p>)}</div>
        {spaceText && !(d.details ?? '').includes(spaceText.slice(0, 48)) && (
          <section className="spaceblk" aria-labelledby="spaceT">
            <h2 id="spaceT">{t('space_title')}</h2>
            {spaceText.split(/\n\n+/).map((para) => <p key={para.slice(0, 48)}>{para}</p>)}
          </section>
        )}
        {(p.amenities?.length ?? 0) > 0 && (
          <ul className="amen">
            {p.amenities.map((a) => <li key={a}>{amenityLabel(a, lang)}</li>)}
          </ul>
        )}
      </div>

      <nav className="chbar" aria-label={d.name}>
        <div className="wrap chw">
          {CHAPTERS.map((c) => (
            <button key={c} type="button" className="chip" aria-pressed={active === c} onClick={() => jump(c)}>{t(`ch_${c}` as Key)}</button>
          ))}
        </div>
      </nav>

      <div className="wrap tour">
        {CHAPTERS.map((c, i) => (
          <section key={c} className="chap" data-ch={c} ref={(el) => { refs.current[c] = el; }} aria-labelledby={`ch-${c}`}>
            <button type="button" className="chapimg" onClick={() => setLightbox(Math.max(0, galleryPhotos.findIndex((ph) => ph.url === p.gallery[c])))} aria-label={t('gallery_open')}>
              <PropertyImage src={p.gallery[c]} width={1200} loading={i ? 'lazy' : 'eager'} sizes="(max-width: 759px) 100vw, 60vw" />
            </button>
            <div className="chtx">
              <span className="chn">{String(i + 1).padStart(2, '0')}</span>
              <h2 id={`ch-${c}`}>{t(`ch_${c}` as Key)}</h2>
              <p>{i === 0 ? d.description : t(`ch_${c}_d` as Key)}</p>
            </div>
          </section>
        ))}
      </div>

      {galleryPhotos.length > 0 && (
        <section className="wrap gal" aria-labelledby="galT">
          <h2 id="galT">{t('gallery_title')}</h2>
          {galleryGroups.map((group) => (
            <div className="galgrp" key={`${group.room ?? 'photos'}-${group.start}`}>
              {group.room && <h3>{group.room}</h3>}
              <div className="galg">
                {group.photos.map((ph, j) => {
                  const i = group.start + j;
                  return (
                    <button key={ph.url + i} type="button" className="galth" onClick={() => setLightbox(i)} aria-label={ph.room ? `${t('gallery_open')}: ${ph.room}` : t('gallery_open')}>
                      <PropertyImage src={ph.url} full loading="lazy" alt={roomLabel(ph.room, lang)} />
                      {ph.room && <span className="galcap">{roomLabel(ph.room, lang)}</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </section>
      )}

      {lightbox !== null && galleryPhotos.length > 0 && (
        <div className="lb" role="dialog" aria-modal="true" aria-label={t('gallery_title')} onClick={() => setLightbox(null)}>
          <button type="button" className="ibtn lbx" aria-label={t('close')} onClick={() => setLightbox(null)}><Ico id="x" /></button>
          <button type="button" className="lbn prev" aria-label={t('prev_photo')} onClick={(e) => { e.stopPropagation(); setLightbox((lightbox + galleryPhotos.length - 1) % galleryPhotos.length); }}><Ico id="chev" className="ico prevI" /></button>
          <figure onClick={(e) => e.stopPropagation()}>
            <img src={imgSrc(galleryPhotos[lightbox].url, 2560)} alt={roomLabel(galleryPhotos[lightbox].room, lang)} referrerPolicy="no-referrer" />
            {galleryPhotos[lightbox].room && <figcaption>{roomLabel(galleryPhotos[lightbox].room, lang)}</figcaption>}
          </figure>
          <button type="button" className="lbn next" aria-label={t('next_photo')} onClick={(e) => { e.stopPropagation(); setLightbox((lightbox + 1) % galleryPhotos.length); }}><Ico id="chev" className="ico nextI" /></button>
        </div>
      )}

      <section className="wrap pdcal" id="calendar" aria-labelledby="calT">
        <div className="pdcal-g">
          <div>
            <h2 id="calT">{t('cal_title')}</h2>
            <p className="fine">{t(stage === 'out' ? 'pick_out' : 'pick_in')}</p>
            <Calendar
              base={calBase}
              months={2}
              today={today}
              checkIn={checkIn}
              checkOut={checkOut}
              onPick={pick}
              onMonth={setCalBase}
              info={(day) => {
                if (busy.has(day)) return { disabled: stage === 'in' || !checkIn || day <= checkIn, cls: 'busy' };
                const dn = promo.get(day);
                const rate = nightlyRate(p, day);
                return dn && dn.discountPct > 0 ? { cls: 'deal', label: `−${dn.discountPct}%` } : { label: rate >= 10000 ? `${Math.round(rate / 1000)}k` : `${(rate / 1000).toFixed(1)}k` };
              }}
            />
          </div>
          <aside className="brkw" aria-live="polite">
            {q && checkIn && checkOut ? (
              <>
                <div className="brk">
                  <div><span>{t('night_x', { n: cnt(q.nights, 'night'), p: money(Math.round(q.base / q.nights)) })}</span><span>{money(q.base)}</span></div>
                  {q.discount > 0 && <div className="dsc"><span>{t('auto_reward')} · {cnt(discountedNights.length, 'night')}</span><span>−{money(q.discount)}</span></div>}
                  {q.loyaltyCredit > 0 && <div className="dsc"><span>{t('loyalty_credit')}</span><span>−{money(q.loyaltyCredit)}</span></div>}
                  <div><span>{t('cleaning')}</span><span>{money(q.cleaning)}</span></div>
                  <div><span>{t('service')}</span><span>{money(q.service)}</span></div>
                  <div className="tt"><span>{t('you_pay')}</span><span>{money(q.total)}</span></div>
                </div>
                <p className="fine">{date(checkIn)} – {date(checkOut)} · {cnt(nightsBetween(checkIn, checkOut), 'night')} · {t('wysiwyg')}</p>
                <p className="fine">{cx && cx >= today ? t('cx_until', { d: date(cx, { weekday: 'short', day: 'numeric', month: 'short' }) }) : t('cx_none')}</p>
              </>
            ) : (
              <p className="fine">{checkIn && checkOut && !free ? t('unavailable') : t('choose_dates')}</p>
            )}
            <a className="wab" href={waLink(msg)} target="_blank" rel="noopener"><Ico id="wa" />{t('ask_wa')}</a>
          </aside>
        </div>
      </section>

      <div className="bkbar">
        <div className="wrap bkw">
          <div className="bkp">
            {q ? <><b>{money(q.total)}</b> <small>{t('total')} · {cnt(q.nights, 'night')}</small></> : <small>{checkIn && checkOut && !free ? t('unavailable') : t('choose_dates')}</small>}
          </div>
          <button type="button" className={`sfb bknow${spin ? ' spin' : ''}`} aria-label={t('book_now')} aria-disabled={!q} data-track="book_now" onClick={book}>
            <StarfishSvg />
            <span>{t('book_now')}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
