import { addDays, diffDays, toDate } from '../core/dates';
import type { ISODate } from '../core/types';
import { useI18n } from '../i18n';
import { Ico } from './Icons';

export interface DayInfo {
  disabled?: boolean;
  /** Extra class, e.g. 'deal' for a discounted night or 'busy' for a booked night. */
  cls?: string;
  /** Short price label under the day number. */
  label?: string;
}

const monthStart = (iso: ISODate) => iso.slice(0, 8) + '01';
const addMonths = (iso: ISODate, n: number) => {
  const d = toDate(iso);
  const m = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, 1, 12));
  return `${m.getUTCFullYear()}-${String(m.getUTCMonth() + 1).padStart(2, '0')}-01`;
};
const daysIn = (first: ISODate) => diffDays(first, addMonths(first, 1));

/** Month grid from the mockup (.cal .mo .grid7 .dy). Range: check-in (in), nights (mid), check-out (out). */
export function Calendar({
  base, months, today, checkIn, checkOut, onPick, onMonth, info,
}: {
  base: ISODate; months: number; today: ISODate; checkIn: ISODate | null; checkOut: ISODate | null;
  onPick: (d: ISODate) => void; onMonth?: (base: ISODate) => void; info?: (d: ISODate) => DayInfo | undefined;
}) {
  const { t, intl, lang } = useI18n();
  const ws = lang === 'ar' ? 6 : 1;
  const weekdays = Array.from({ length: 7 }, (_, i) => toDate(addDays('2024-01-07', (ws + i) % 7)).toLocaleDateString(intl, { weekday: 'narrow', timeZone: 'UTC' }));
  const first = monthStart(base);
  return (
    <>
      {onMonth && (
        <div className="calnav">
          <button type="button" className="ibtn" aria-label={t('prev_month')} disabled={first <= monthStart(today)} onClick={() => onMonth(addMonths(first, -1))}><Ico id="chev" className="ico prevI" /></button>
          <button type="button" className="ibtn" aria-label={t('next_month')} onClick={() => onMonth(addMonths(first, 1))}><Ico id="chev" className="ico nextI" /></button>
        </div>
      )}
      <div className="cal">
        {Array.from({ length: months }, (_, k) => {
          const m = addMonths(first, k);
          const lead = (toDate(m).getUTCDay() - ws + 7) % 7;
          return (
            <div className="mo" key={m}>
              <h4>{toDate(m).toLocaleDateString(intl, { month: 'long', year: 'numeric', timeZone: 'UTC' })}</h4>
              <div className="grid7">
                {weekdays.map((w, i) => <span className="wd" key={i}>{w}</span>)}
                {Array.from({ length: lead }, (_, i) => <span key={`l${i}`} />)}
                {Array.from({ length: daysIn(m) }, (_, i) => {
                  const d = addDays(m, i);
                  const inf = info?.(d);
                  let c = 'dy';
                  if (d === today) c += ' tdy';
                  if (d === checkIn) c += ' in';
                  else if (d === checkOut) c += ' out';
                  else if (checkIn && checkOut && d > checkIn && d < checkOut) c += ' mid';
                  if (inf?.cls) c += ' ' + inf.cls;
                  return (
                    <button key={d} type="button" className={c} disabled={d < today || inf?.disabled} aria-pressed={d === checkIn || d === checkOut || undefined}
                      aria-label={toDate(d).toLocaleDateString(intl, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }) + (inf?.label ? ` · ${inf.label}` : '')}
                      onClick={() => onPick(d)}>
                      {i + 1}
                      {inf?.label && <small className="dyp">{inf.label}</small>}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}

/** Range picking: first tap sets check-in, second sets check-out (max 60 nights). */
export function pickRange(d: ISODate, cur: { checkIn: ISODate | null; checkOut: ISODate | null; stage: 'in' | 'out' }) {
  if (cur.stage === 'in' || !cur.checkIn || d <= cur.checkIn) return { checkIn: d, checkOut: null, stage: 'out' as const };
  if (diffDays(cur.checkIn, d) > 60) return cur;
  return { checkIn: cur.checkIn, checkOut: d, stage: 'in' as const };
}
