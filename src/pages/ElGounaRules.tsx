import { useEffect, useState } from 'react';
import { EL_GOUNA_RULES_PAGE, type RulesLang } from '../data/elGounaGuestRules';

/** Standalone bilingual El Gouna rules sheet linked from Annex 2 of the rental contract. */
export default function ElGounaRules() {
  const [lang, setLang] = useState<RulesLang>('ar');
  const t = EL_GOUNA_RULES_PAGE;

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.title = lang === 'ar' ? 'قواعد الجونة — إدارة مدينة الجونة' : 'El Gouna Rules — El Gouna Town Management';
  }, [lang]);

  return (
    <div className="egr" dir={lang === 'ar' ? 'rtl' : 'ltr'} lang={lang}>
      <div className="egr-bar">
        <div className="egr-lang" dir="ltr" role="group" aria-label="Language">
          <button type="button" aria-pressed={lang === 'ar'} onClick={() => setLang('ar')}>العربية</button>
          <span aria-hidden="true">|</span>
          <button type="button" aria-pressed={lang === 'en'} onClick={() => setLang('en')}>English</button>
        </div>
        <button type="button" className="egr-print" onClick={() => window.print()}>{t.print[lang]}</button>
      </div>

      <article className="egr-sheet">
        <header className="egr-head">
          <img src="/assets/elgouna-logo.png" alt="El Gouna" />
          <div className="egr-head-text">
            <h1>{t.heading[lang]}</h1>
            <p className="egr-brand">{t.attribution[lang]}</p>
          </div>
        </header>
        <p className="egr-lead">{t.lead[lang]}</p>

        {t.sections.map((section) => (
          <section key={section.id} className="egr-sec">
            <h2>{section.title[lang]}</h2>
            {section.intro && <p>{section.intro[lang]}</p>}
            <ul>
              {section.bullets[lang].map((item) => <li key={item}>{item}</li>)}
            </ul>
          </section>
        ))}
      </article>
    </div>
  );
}
