import { useApp } from '../app/state';
import { matches } from '../core/search';
import type { FeatureKey } from '../core/types';
import { useI18n } from '../i18n';
import type { Key } from '../i18n/locales/en';
import { Ico } from './Icons';

/** Tactile 3D push-down pills directly below Search. */
export const FEATURES: [FeatureKey, Key, string][] = [
  ['sea', 'ft_sea', 'fsea'],
  ['pool', 'ft_pool', 'fpool'],
  ['marina', 'ft_marina', 'fboat'],
  ['golf', 'ft_golf', 'fgolf'],
  ['family', 'ft_family', 'users'],
  ['kite', 'ft_kite', 'kite'],
];

export function QuickFilters() {
  const { t } = useI18n();
  const { search, setSearch, properties } = useApp();
  const n = properties.filter((p) => matches(p, search)).length;
  return (
    <div className="qf rv in">
      <div className="ghd">
        <h2>{t('qf_title')}</h2>
        <span className="hint" aria-live="polite">{n === 1 ? t('match1') : t('matches', { n })}</span>
      </div>
      <div className="quick" role="group" aria-label={t('qf_title')}>
        {FEATURES.map(([k, label, ic]) => (
          <button key={k} type="button" className="chip" aria-pressed={search.features.includes(k)}
            onClick={() => setSearch((s) => ({ ...s, features: s.features.includes(k) ? s.features.filter((x) => x !== k) : [...s.features, k] }))}>
            <Ico id={ic} />
            {t(label)}
          </button>
        ))}
      </div>
    </div>
  );
}
