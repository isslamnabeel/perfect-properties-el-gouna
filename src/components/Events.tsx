import { useMemo, useState } from 'react';
import { useApp } from '../app/state';
import type { EventCategory } from '../core/types';
import { useI18n } from '../i18n';
import type { Key } from '../i18n/locales/en';
import { EVENT_CATEGORIES, loadEvents } from '../services/eventsFeed';
import { Ico } from './Icons';

/**
 * "What's Happening in El Gouna": agent-refreshable. Data comes only from
 * src/data/elGounaEvents.json through src/services/eventsFeed.ts.
 */
export function Events() {
  const { t, date } = useI18n();
  const { today } = useApp();
  const all = useMemo(() => loadEvents(today), [today]);
  const [cat, setCat] = useState<EventCategory | 'all'>('all');
  const list = cat === 'all' ? all : all.filter((e) => e.category === cat);
  return (
    <section className="sec" id="events" aria-labelledby="eventsT">
      <div className="wrap">
        <div className="shd ev-hd rv in">
          <div>
            <h2 id="eventsT">{t('h_events')}</h2>
            <p className="rline">{t('events_lead')}</p>
          </div>
        </div>
        <div className="quick evchips" role="group" aria-label={t('h_events')}>
          {(['all', ...EVENT_CATEGORIES] as const).map((c) => (
            <button key={c} type="button" className="chip" aria-pressed={cat === c} onClick={() => setCat(c)}>{t(`ev_${c}` as Key)}</button>
          ))}
        </div>
        <div className="evs">
          {list.length ? list.map((e) => (
            <article className="evc" key={e.id}>
              <div className="evd">
                <Ico id="cal" className="ico s" />
                <time dateTime={e.date}>{date(e.date, { weekday: 'short', day: 'numeric', month: 'short' })}{e.endDate ? ` – ${date(e.endDate, { day: 'numeric', month: 'short' })}` : ''}</time>
                <span className="evcat">{t(`ev_${e.category}` as Key)}</span>
                {e.sample && <span className="tagS">{t('ev_sample')}</span>}
              </div>
              <h3>{e.title}</h3>
              <p>{e.summary}</p>
              <p className="evv"><Ico id="pin" className="ico s" />{e.venue} · {e.area}</p>
              <a className="tlink evsrc" href={e.sourceUrl} target="_blank" rel="noopener">{t('ev_source', { s: e.sourceName })}</a>
            </article>
          )) : <p className="empty">{t('ev_none')}</p>}
        </div>
      </div>
    </section>
  );
}
