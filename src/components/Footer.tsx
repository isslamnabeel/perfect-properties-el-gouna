import { Link } from '../app/router';
import { waLink } from '../app/state';
import { LANGS, useI18n } from '../i18n';
import { Ico } from './Icons';

export function Footer() {
  const { t, lang, setLang } = useI18n();
  return (
    <footer className="ft" id="contact">
      <div className="wrap">
        <div className="ftg">
          <div>
            <span className="word" aria-label="Perfect Properties" />
            <p style={{ color: 'var(--bands)', margin: '10px 0 0' }}>{t('ft_tag')}</p>
            <a className="wab" href={waLink(t('wa_gen'))} target="_blank" rel="noopener"><Ico id="wa" /><span>{t('ask_wa')}</span></a>
          </div>
          <div>
            <h4>{t('nav_stays')}</h4>
            <ul>
              <li><Link to="/#homes">{t('h_homes')}</Link></li>
              <li><Link to="/#areas">{t('h_areas')}</Link></li>
              <li><Link to="/#events">{t('h_events')}</Link></li>
            </ul>
          </div>
          <div>
            <h4>{t('h_promos')}</h4>
            <ul>
              <li><Link to="/promotions">{t('h_auto')}</Link></li>
              <li><Link to="/promotions#notify">{t('h_notify')}</Link></li>
              <li><Link to="/loyalty">{t('h_loyalty')}</Link></li>
              <li><Link to="/split">{t('nav_split')}</Link></li>
            </ul>
          </div>
          <div>
            <h4>{t('lang_label')}</h4>
            <ul className="ftlangs">
              {LANGS.map((l) => (
                <li key={l.code}><button type="button" className="tlink" aria-current={l.code === lang} onClick={() => setLang(l.code)}>{l.name}</button></li>
              ))}
            </ul>
          </div>
        </div>
        <div className="cp"><span>© 2026 Perfect Properties — El Gouna Holiday Rentals</span><span>{t('preview_note')}</span></div>
      </div>
    </footer>
  );
}
