import { useEffect, useState } from 'react';
import { useApp, waLink, type Currency } from '../app/state';
import { Link, navigate } from '../app/router';
import { prefersReducedMotion, useTheme } from '../hooks/useTheme';
import { useSound } from '../hooks/useSound';
import { LANGS, isLang, useI18n } from '../i18n';
import { HOT } from '../data/properties';
import { Ico, StarfishSvg } from './Icons';
import { Sheet } from './Sheet';

const NAV: [string, Parameters<ReturnType<typeof useI18n>['t']>[0]][] = [
  ['/#homes', 'nav_stays'],
  ['/#areas', 'nav_areas'],
  ['/#events', 'nav_events'],
  ['/promotions', 'nav_promos'],
  ['/split', 'nav_split'],
];

export function Header() {
  const { t, lang, setLang } = useI18n();
  const { currency, setCurrency } = useApp();
  const { dark, toggle } = useTheme();
  const { muted, seaOn, toggleMute, toggleSea } = useSound();
  const [menu, setMenu] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [spin, setSpin] = useState(false);

  useEffect(() => {
    const f = () => setScrolled(scrollY > 8);
    f();
    addEventListener('scroll', f, { passive: true });
    return () => removeEventListener('scroll', f);
  }, []);

  /** Boxless 3D starfish: spins, then opens the El Gouna top pick. */
  const explore = () => {
    setSpin(true);
    setTimeout(() => { setSpin(false); navigate(`/stay/${HOT[0].id}`); }, prefersReducedMotion() ? 0 : 520);
  };

  const langSel = (
    <select className="tsel langSel" value={lang} aria-label={t('lang_label')} onChange={(e) => isLang(e.target.value) && setLang(e.target.value)}>
      {LANGS.map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}
    </select>
  );
  const themeBtn = <button type="button" className="ibtn themeBtn" aria-label={t('theme')} aria-pressed={dark} onClick={toggle}><Ico id={dark ? 'sun' : 'moon'} /></button>;
  const muteBtn = <button type="button" className="ibtn muteBtn" aria-label={t('sound')} aria-pressed={!muted} onClick={toggleMute}><Ico id={muted ? 'mute' : 'snd'} /></button>;
  const waveBtn = <button type="button" className="ibtn waveBtn" aria-label={t('sea')} aria-pressed={seaOn} onClick={toggleSea}><Ico id={seaOn ? 'wave' : 'waveoff'} /></button>;

  return (
    <header className={`hd${scrolled ? ' scrolled' : ''}`} id="hd">
      <a className="sr skip" href="#main">{t('skip')}</a>
      <div className="wrap hdw">
        <Link className="brand" to="/" aria-label="Perfect Properties, El Gouna Holiday Rentals">
          <img className="mk" src="/assets/logo-mark.png" alt="" width={99} height={132} />
          <span className="word" aria-hidden="true" />
        </Link>
        <nav className="nav" aria-label="Main">
          {NAV.map(([to, k]) => <Link key={to} to={to}>{t(k)}</Link>)}
        </nav>
        <div className="tools">
          <label className="dsk"><span className="sr">{t('lang_label')}</span>{langSel}</label>
          <label className="dsk">
            <span className="sr">{t('cur_label')}</span>
            <select className="tsel curSel" value={currency} onChange={(e) => setCurrency(e.target.value as Currency)}>
              {(['EGP', 'EUR', 'USD'] as Currency[]).map((c) => <option key={c}>{c}</option>)}
            </select>
          </label>
          <span className="dsk">{themeBtn}</span>
          <button type="button" className={`sfb${spin ? ' spin' : ''}`} id="sfBtn" aria-label={t('sf_label')} onClick={explore}>
            <StarfishSvg />
            <span>{t('sf_txt')}</span>
          </button>
          <span className="dsk">{muteBtn}</span>
          <span className="dsk">{waveBtn}</span>
          <a className="ibtn wa" href={waLink(t('wa_gen'))} target="_blank" rel="noopener" aria-label={t('wa_label')}><Ico id="wa" /></a>
          <button type="button" className="ibtn mob" aria-label={t('menu')} onClick={() => setMenu(true)}><Ico id="menu" /></button>
        </div>
      </div>
      <Sheet open={menu} onClose={() => setMenu(false)} className="msheet" label={t('menu')}>
        <nav>
          {NAV.map(([to, k]) => <Link key={to} to={to} onClick={() => setMenu(false)}>{t(k)}</Link>)}
          <Link to="/loyalty" onClick={() => setMenu(false)}>{t('h_loyalty')}</Link>
        </nav>
        <div className="mrow"><span>{t('lang_label')}</span>{langSel}</div>
        <div className="mrow">
          <span>{t('cur_label')}</span>
          <div className="seg">
            {(['EGP', 'EUR', 'USD'] as Currency[]).map((c) => (
              <button key={c} type="button" aria-pressed={c === currency} onClick={() => setCurrency(c)}>{c}</button>
            ))}
          </div>
        </div>
        <div className="mrow"><span>{t('theme')}</span>{themeBtn}</div>
        <div className="mrow"><span>{t('sound')}</span>{muteBtn}</div>
        <div className="mrow"><span>{t('sea')}</span>{waveBtn}</div>
      </Sheet>
    </header>
  );
}
