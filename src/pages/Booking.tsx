import { useEffect, useState } from 'react';
import { Link, navigate, useLocation } from '../app/router';
import { useApp } from '../app/state';
import { freeCancelUntil, isFree } from '../core/availability';
import { isISODate } from '../core/dates';
import type { Booking as BookingT } from '../core/types';
import { Ico, StarfishSvg } from '../components/Icons';
import { PropertyImage } from '../components/PropertyImage';
import { AREA_BY_KEY } from '../data/areas';
import { contentLang, useI18n } from '../i18n';
import { api } from '../services/apiClient';
import { funnel } from '../services/analytics';

/** 2-step booking: Step 1 review + guest details (no card) → Step 2 Confirm Booking → confirmation. */
export default function Booking({ id }: { id: string }) {
  const { t, lang, cnt, date } = useI18n();
  const { properties, quoteFor, money, today, refresh } = useApp();
  const { search } = useLocation();
  const qs = new URLSearchParams(search);
  const checkIn = qs.get('in'), checkOut = qs.get('out');
  const p = properties.find((x) => x.id === id);
  const guests = Math.max(1, Math.min(Number(qs.get('g') ?? 2) || 2, p?.maxGuests ?? 10));
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [g, setG] = useState({ name: '', email: '', phone: '', country: '', notes: '' });
  const [err, setErr] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<BookingT | null>(null);
  const [fail, setFail] = useState('');
  const cl = contentLang(lang);

  useEffect(() => { funnel(step === 1 ? 'guest_details' : step === 2 ? 'confirm_booking' : 'booking_confirmed', { id }); }, [step, id]);

  const valid = p && isISODate(checkIn) && isISODate(checkOut) && checkOut > checkIn && checkIn >= today && isFree(p, checkIn, checkOut);
  if (!p || !valid || !checkIn || !checkOut) {
    return (
      <div className="wrap pg bk">
        <p>{t('unavailable')}</p>
        <Link className="btn2" to={p ? `/stay/${p.id}` : '/'}>{t('edit')}</Link>
      </div>
    );
  }
  const q = quoteFor(p, checkIn, checkOut)!;
  const cx = freeCancelUntil(p, checkIn);

  const check = () => {
    const e: Record<string, string> = {};
    if (!g.name.trim()) e.name = t('err_required');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(g.email)) e.email = t('err_email');
    if (!g.phone.trim()) e.phone = t('err_required');
    setErr(e);
    return !Object.keys(e).length;
  };

  const confirm = async () => {
    setBusy(true);
    setFail('');
    try {
      const b = await api.createBooking({ propertyId: p.id, checkIn, checkOut, guests, guest: g, source: 'web' });
      setDone(b);
      setStep(3);
      refresh();
      scrollTo({ top: 0 });
    } catch (e) {
      setFail((e as Error).message || t('err_generic'));
    } finally {
      setBusy(false);
    }
  };

  if (step === 3 && done) {
    return (
      <div className="wrap pg bk okw">
        <div className="ok">
          <StarfishSvg className="okstar" />
          <h1>{t('confirmed_t')}</h1>
          <p>{t('confirmed_s', { e: done.guest.email })}</p>
          <p className="ref">{t('booking_ref')}: <b>{done.ref}</b></p>
          <p className="fine">{p.text[cl].name} · {date(checkIn)} – {date(checkOut)} · {money(done.quote.total)}</p>
          <p className="note">{t('no_card')}</p>
          <button type="button" className="btn" onClick={() => navigate('/')}>{t('back_home')}</button>
        </div>
      </div>
    );
  }

  const field = (k: keyof typeof g, label: string, type = 'text', req = true) => (
    <label className={k === 'notes' ? 'w' : ''}>
      <span>{label}</span>
      {k === 'notes' ? (
        <textarea value={g[k]} onChange={(e) => setG({ ...g, [k]: e.target.value })} />
      ) : (
        <input type={type} value={g[k]} required={req} aria-invalid={!!err[k]} autoComplete={k === 'name' ? 'name' : k === 'email' ? 'email' : k === 'phone' ? 'tel' : k === 'country' ? 'country-name' : undefined}
          onChange={(e) => setG({ ...g, [k]: e.target.value })} />
      )}
      {err[k] && <small className="err">{err[k]}</small>}
    </label>
  );

  return (
    <div className="wrap pg bk">
      <Link className="tlink back" to={`/stay/${p.id}`}><Ico id="chev" className="ico s prevI" />{p.text[cl].name}</Link>
      <span className="kick">{t('step_of', { a: step, b: 2 })}</span>
      <h1 className="pdt">{step === 1 ? t('step1') : t('step2')}</h1>
      <div className="bkg">
        <div>
          {step === 1 ? (
            <form className="form" onSubmit={(e) => { e.preventDefault(); if (check()) { setStep(2); scrollTo({ top: 0 }); } }} noValidate>
              <h3 className="w">{t('guest_info')}</h3>
              {field('name', t('g_name'))}
              {field('email', t('g_email'), 'email')}
              {field('phone', t('g_phone'), 'tel')}
              {field('country', t('g_country'), 'text', false)}
              {field('notes', t('g_notes'), 'text', false)}
              <p className="note w">{t('no_card')}</p>
              <div className="w"><button type="submit" className="btn">{t('continue')}</button></div>
            </form>
          ) : (
            <div className="rev">
              <h3>{t('guest_info')}</h3>
              <p>{g.name}<br />{g.email}<br />{g.phone}{g.country ? <><br />{g.country}</> : null}</p>
              {g.notes && <p className="fine">{g.notes}</p>}
              <button type="button" className="tlink" onClick={() => setStep(1)}>{t('edit')}</button>
              <p className="note">{t('no_card')}</p>
              {fail && <p className="err" role="alert">{fail}</p>}
              <button type="button" className="cta confirm" disabled={busy} data-track="confirm_booking" onClick={confirm}>{busy ? t('confirming') : t('confirm_booking')}</button>
            </div>
          )}
        </div>
        <aside className="brkw">
          <PropertyImage className="qimg" src={p.image} width={720} />
          <h3>{t('your_stay')}</h3>
          <p className="fine">{AREA_BY_KEY[p.area].text[cl].name} · {date(checkIn)} – {date(checkOut)} · {cnt(guests, 'guest')}</p>
          <div className="brk">
            <div><span>{t('night_x', { n: cnt(q.nights, 'night'), p: money(Math.round(q.base / q.nights)) })}</span><span>{money(q.base)}</span></div>
            {q.discount > 0 && <div className="dsc"><span>{t('auto_reward')}</span><span>−{money(q.discount)}</span></div>}
            <div><span>{t('cleaning')}</span><span>{money(q.cleaning)}</span></div>
            <div><span>{t('service')}</span><span>{money(q.service)}</span></div>
            <div className="tt"><span>{t('you_pay')}</span><span>{money(q.total)}</span></div>
          </div>
          <p className="fine">{cx >= today ? t('cx_until', { d: date(cx, { weekday: 'short', day: 'numeric', month: 'short' }) }) : t('cx_none')}</p>
        </aside>
      </div>
    </div>
  );
}
