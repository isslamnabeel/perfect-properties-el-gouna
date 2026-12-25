import { useState } from 'react';
import { NIGHT_REWARDS } from '../core/loyalty';
import { useI18n } from '../i18n';
import { api } from '../services/apiClient';

/** Loyalty Program: placeholder umbrella. Only Night Rewards is defined for now. */
export default function Loyalty() {
  const { t } = useI18n();
  const [email, setEmail] = useState('');
  const [res, setRes] = useState<Awaited<ReturnType<typeof api.loyalty>> | null>(null);
  const [err, setErr] = useState('');
  const r = NIGHT_REWARDS.reward;
  return (
    <div className="wrap pg loyal">
      <span className="kick">{t('h_loyalty')}</span>
      <h1 className="pdt">{t('h_loyalty')}</h1>
      <p className="lead">{t('loyalty_soon')}</p>
      <section className="pblock" aria-labelledby="nrT">
        <h2 id="nrT">{t('h_night_rewards')}</h2>
        {r.type === 'percent' && r.value > 0 && <p>{t('night_rewards_d', { n: NIGHT_REWARDS.nightsRequired, r: r.value })}</p>}
        <form className="form" onSubmit={async (e) => { e.preventDefault(); setErr(''); try { setRes(await api.loyalty(email)); } catch (x) { setErr((x as Error).message); } }}>
          <label className="w"><span>{t('g_email')}</span><input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
          <div className="w"><button className="btn" type="submit">{t('check_progress')}</button></div>
        </form>
        {err && <p className="err" role="alert">{err}</p>}
        {res && (
          <div className="nrp" role="status">
            <progress max={res.nightsRequired} value={res.nightsBooked % res.nightsRequired} />
            <p>{t('your_progress', { a: res.nightsBooked % res.nightsRequired, b: res.nightsRequired })}</p>
            <p className="fine">{res.eligible ? t('reward_ready') : t('nights_to_next', { n: res.nightsToNext })}</p>
          </div>
        )}
      </section>
    </div>
  );
}
