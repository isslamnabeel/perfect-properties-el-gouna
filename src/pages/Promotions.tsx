import { useEffect, useState } from 'react';
import { Link, navigate } from '../app/router';
import { useApp } from '../app/state';
import { addDays } from '../core/dates';
import { quote } from '../core/pricing';
import type { UnbookedOffer } from '../core/promotions/autoRewards';
import type { AreaFilter, NotifyChannel } from '../core/types';
import { Ico } from '../components/Icons';
import { PropertyImage } from '../components/PropertyImage';
import { AREAS, AREA_BY_KEY } from '../data/areas';
import { contentLang, useI18n } from '../i18n';
import type { Key } from '../i18n/locales/en';
import { api } from '../services/apiClient';

/**
 * Promotions (umbrella)
 *  └ Auto Rewards ("مكافآت تلقائية"): the rules engine
 *     ├ Unbooked Dates: free nights from iCal, rolling window 4–6 weeks, discounts applied by rules
 *     └ Notify Me with Unbooked Dates: WhatsApp / Email / Phone call alerts
 */
export default function Promotions() {
  const { t, lang, cnt, date } = useI18n();
  const { properties, money, today, promotions, setSearch } = useApp();
  const cl = contentLang(lang);
  const [offers, setOffers] = useState<UnbookedOffer[] | null>(null);
  const [windowEnd, setWindowEnd] = useState(addDays(today, promotions.windowDays));
  const [n, setN] = useState({ name: '', channel: 'whatsapp' as NotifyChannel, contact: '', from: addDays(today, 1), to: addDays(today, 14), area: 'all' as AreaFilter, guests: 2 });
  const [sent, setSent] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    api.promotions().then((r) => { setOffers(r.offers); setWindowEnd(r.windowEnd); }).catch(() => setOffers([]));
    if (location.hash === '#notify') setTimeout(() => document.getElementById('notify')?.scrollIntoView(), 50);
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    try {
      await api.notifyMe(n);
      setSent(true);
    } catch (x) {
      setErr((x as Error).message || t('err_generic'));
    }
  };

  const openDeal = (o: UnbookedOffer) => {
    setSearch((s) => ({ ...s, checkIn: o.start, checkOut: o.end }));
    navigate(`/stay/${o.propertyId}`);
  };

  const liveRules = promotions.rules.filter((r) => r.enabled && r.discountPct > 0);
  const liveOffers = (offers ?? []).filter((o) => o.discountPct > 0);

  return (
    <div className="wrap pg promos">
      <span className="kick">{t('h_promos')}</span>
      <h1 className="pdt">{t('h_promos')}</h1>
      {liveRules.length > 0 && <p className="lead">{t('promos_lead')}</p>}

      <section className="pblock" aria-labelledby="autoT">
        <h2 id="autoT">{t('h_auto')} <span className="arname" lang="ar">مكافآت تلقائية</span></h2>
        {liveRules.length > 0 && <p className="lead">{t('auto_lead')}</p>}
        {liveRules.length > 0 && (
          <ul className="rules">
            {liveRules.map((r) => (
              <li key={r.id}><b>{t(`rule_${r.id.replace('-', '_')}` as Key)}</b> · {t('off_pct', { p: r.discountPct })}</li>
            ))}
          </ul>
        )}

        <section className="psub" aria-labelledby="unbT">
          <h3 id="unbT">{t('h_unbooked')}</h3>
          <p className="fine">{t('unbooked_lead', { d: date(windowEnd, { day: 'numeric', month: 'long' }) })}</p>
          <div className="offers">
            {offers === null ? <p className="fine" aria-busy="true">…</p> : liveOffers.length ? liveOffers.map((o) => {
              const p = properties.find((x) => x.id === o.propertyId);
              if (!p) return null;
              const q = quote(p, o.start, o.end, { today, promotions });
              return (
                <article className="offer" key={`${o.propertyId}-${o.start}`}>
                  <PropertyImage src={p.image} width={720} />
                  <div className="ob">
                    <span className="dealtag">{t('promo_badge', { p: o.discountPct, r: t(`rule_${o.ruleId.replace('-', '_')}` as Key) })}</span>
                    <h4>{p.text[cl].name}</h4>
                    <p className="fine">{AREA_BY_KEY[p.area].text[cl].name} · {date(o.start)} – {date(o.end)} · {cnt(o.nights, 'night')}</p>
                    <p className="pr2"><s>{money(q.base + q.cleaning + Math.round((q.base * 0.05) / 10) * 10)}</s> <b>{money(q.total)}</b> <small>{t('total')}</small></p>
                    <button type="button" className="btn2" onClick={() => openDeal(o)}>{t('book_deal')}</button>
                  </div>
                </article>
              );
            }) : <p className="empty">{t('no_offers')}</p>}
          </div>
        </section>

        <section className="psub" id="notify" aria-labelledby="ntT">
          <h3 id="ntT">{t('h_notify')}</h3>
          <p className="fine">{t('notify_lead')}</p>
          {sent ? (
            <p className="okline" role="status"><Ico id="check" className="ico s" />{t('n_done', { c: t(`ch_${n.channel}` as Key) })}</p>
          ) : (
            <form className="form" onSubmit={submit}>
              <label><span>{t('n_name')}</span><input value={n.name} required autoComplete="name" onChange={(e) => setN({ ...n, name: e.target.value })} /></label>
              <fieldset className="w chans">
                <legend>{t('n_channel')}</legend>
                <div className="quick">
                  {(['whatsapp', 'email', 'call'] as NotifyChannel[]).map((c) => (
                    <button key={c} type="button" className="chip" aria-pressed={n.channel === c} onClick={() => setN({ ...n, channel: c, contact: '' })}>
                      <Ico id={c === 'whatsapp' ? 'wa' : c === 'email' ? 'tag' : 'snd'} />{t(`ch_${c}` as Key)}
                    </button>
                  ))}
                </div>
              </fieldset>
              <label><span>{n.channel === 'email' ? t('n_email') : t('n_phone')}</span>
                <input type={n.channel === 'email' ? 'email' : 'tel'} value={n.contact} required autoComplete={n.channel === 'email' ? 'email' : 'tel'} onChange={(e) => setN({ ...n, contact: e.target.value })} />
              </label>
              <label><span>{t('f_area')}</span>
                <select value={n.area} onChange={(e) => setN({ ...n, area: e.target.value as AreaFilter })}>
                  <option value="all">{t('all_areas')}</option>
                  {AREAS.map((a) => <option key={a.key} value={a.key}>{a.text[cl].name}</option>)}
                </select>
              </label>
              <label><span>{t('n_from')}</span><input type="date" min={today} value={n.from} onChange={(e) => setN({ ...n, from: e.target.value })} /></label>
              <label><span>{t('n_to')}</span><input type="date" min={n.from} value={n.to} onChange={(e) => setN({ ...n, to: e.target.value })} /></label>
              {err && <p className="err w" role="alert">{err}</p>}
              <div className="w"><button type="submit" className="btn">{t('n_submit')}</button></div>
            </form>
          )}
        </section>
      </section>

      <p className="fine"><Link to="/loyalty">{t('h_loyalty')} →</Link></p>
    </div>
  );
}
