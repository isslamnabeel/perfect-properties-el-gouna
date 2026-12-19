import { useEffect, useMemo, useState } from 'react';
import { useApp } from '../app/state';
import { nextWeekend } from '../core/dates';
import { buildParties, installment, INSTALLMENT_MONTHS, splitTrip, suggestAssignment, type Assignment, type GroupBreakdown, type Party } from '../core/splitTrip';
import { Ico } from '../components/Icons';
import { AREA_BY_KEY } from '../data/areas';
import { contentLang, useI18n } from '../i18n';
import type { Key } from '../i18n/locales/en';
import { api } from '../services/apiClient';

type Pay = { how: 'cash' | 'card' | 'valu'; months: number };

/** "Traveling Together — Split the Trip": group breakdown, room tiers, each party's exact share, installments. */
export default function SplitTrip() {
  const { t, lang, date } = useI18n();
  const { properties, search, quoteFor, money, today } = useApp();
  const cl = contentLang(lang);
  const multi = properties.filter((p) => p.bedrooms >= 2);
  const [pid, setPid] = useState(multi.find((p) => p.bedrooms >= 3)?.id ?? multi[0]?.id ?? properties[0]?.id);
  const p = properties.find((x) => x.id === pid)!;
  const dates = search.checkIn && search.checkOut ? { checkIn: search.checkIn, checkOut: search.checkOut } : nextWeekend(today);
  const [adminBase, setAdminBase] = useState<number | null>(null);
  const [g, setG] = useState<GroupBreakdown>({ families: 1, couples: 1, singles: 2, children: 1 });
  const parties = useMemo(() => buildParties(g), [g]);
  const [assign, setAssign] = useState<Assignment>({});
  const [pay, setPay] = useState<Record<string, Pay>>({});

  useEffect(() => { if (pid) api.splitTrip(pid).then((r) => setAdminBase(r?.basePrice ?? null)).catch(() => setAdminBase(null)); }, [pid]);
  useEffect(() => { if (p) setAssign(suggestAssignment(parties, p.rooms)); }, [parties, p]);

  if (!p) return null;
  const base = adminBase ?? quoteFor(p, dates.checkIn, dates.checkOut)?.total ?? 0;
  const res = parties.length ? splitTrip(base, parties, p.rooms, assign) : null;
  const roomLabel = (id: string) => {
    const r = p.rooms.find((x) => x.id === id)!;
    const same = p.rooms.filter((x) => x.tier === r.tier);
    return t('room_n', { r: t(`room_${r.tier}` as Key), n: same.length > 1 ? same.indexOf(r) + 1 : '' }).trim();
  };
  const partyLabel = (pt: Party) => {
    const n = parties.filter((x) => x.type === pt.type).indexOf(pt) + 1;
    return t(`party_${pt.type}` as Key, { n });
  };
  const counter = (k: keyof GroupBreakdown, label: string) => (
    <div className="f">
      <span className="gl">{label}</span>
      <div className="gstep">
        <button type="button" aria-label={`${t('less')} ${label}`} disabled={g[k] <= 0} onClick={() => setG({ ...g, [k]: g[k] - 1 })}><Ico id="minus" /></button>
        <output aria-live="polite">{g[k]}</output>
        <button type="button" aria-label={`${t('more')} ${label}`} disabled={g[k] >= 10} onClick={() => setG({ ...g, [k]: g[k] + 1 })}><Ico id="plus" /></button>
      </div>
    </div>
  );

  return (
    <div className="wrap pg split">
      <span className="kick">{t('nav_split')}</span>
      <h1 className="pdt">{t('h_split')}</h1>
      <p className="lead">{t('split_lead')}</p>

      <div className="splitg">
        <div className="gsc splitin">
          <label className="f">
            <span className="gl">{t('split_unit')}</span>
            <select className="gbox" value={pid} onChange={(e) => setPid(e.target.value)}>
              {multi.map((x) => <option key={x.id} value={x.id}>{x.text[cl].name} · {AREA_BY_KEY[x.area].text[cl].name}</option>)}
            </select>
          </label>
          <div className="f"><span className="gl">{t('split_dates')}</span><span className="gbox ro">{date(dates.checkIn)} – {date(dates.checkOut)}</span></div>
          <div className="f">
            <span className="gl">{t('split_base')}</span>
            <span className="gbox ro"><b>{money(base)}</b></span>
            <small className="fine">{t('split_base_note')}</small>
          </div>
          <h3>{t('split_group')}</h3>
          {counter('families', t('families'))}
          {counter('couples', t('couples'))}
          {counter('singles', t('singles'))}
          {counter('children', t('children'))}
        </div>

        <div>
          <div className="ghd">
            <h2>{t('split_rooms')}</h2>
            <button type="button" className="btn2" onClick={() => setAssign(suggestAssignment(parties, p.rooms))}>{t('split_suggest')}</button>
          </div>
          {!res ? <p className="empty">{t('split_add')}</p> : (
            <>
              {res.overfull.map((id) => <p key={id} className="err">{t('overfull', { r: roomLabel(id) })}</p>)}
              <ul className="shares">
                {res.shares.map((s) => {
                  const pt = parties.find((x) => x.id === s.partyId)!;
                  const py = pay[s.partyId] ?? { how: 'card', months: 6 };
                  return (
                    <li key={s.partyId} className="share">
                      <div className="shh">
                        <b>{partyLabel(pt)}</b>
                        <span className="fine">{pt.adults}{pt.children ? ` + ${pt.children}` : ''}</span>
                        <span className="amt">{money(s.amount)}</span>
                      </div>
                      <label className="fine">
                        <span className="sr">{t('split_rooms')}</span>
                        <select value={assign[s.partyId] ?? ''} onChange={(e) => setAssign({ ...assign, [s.partyId]: e.target.value })}>
                          {p.rooms.map((r) => <option key={r.id} value={r.id}>{roomLabel(r.id)}</option>)}
                        </select>
                        {s.shared && <span className="tagS">{t('room_shared')}</span>}
                      </label>
                      <div className="payrow" role="group" aria-label={t('pay_how')}>
                        {(['cash', 'card', 'valu'] as const).map((h) => (
                          <button key={h} type="button" className="chip" aria-pressed={py.how === h} onClick={() => setPay({ ...pay, [s.partyId]: { ...py, how: h } })}>{t(`pay_${h}` as Key)}</button>
                        ))}
                      </div>
                      {py.how === 'valu' && (
                        <div className="payrow">
                          <select value={py.months} aria-label={t('pay_valu')} onChange={(e) => setPay({ ...pay, [s.partyId]: { ...py, months: +e.target.value } })}>
                            {INSTALLMENT_MONTHS.map((m) => <option key={m} value={m}>{t('months', { n: m })}</option>)}
                          </select>
                          <b>{t('per_month', { x: money(installment(s.amount, py.months)) })}</b>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
              <p className="fine">{t('split_total', { x: money(res.shares.reduce((n, s) => n + s.amount, 0)) })} · {t('valu_note')}</p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
