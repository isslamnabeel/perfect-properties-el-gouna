import { useI18n } from '../i18n';

/** High-altitude top-down Red Sea hero: azure water, golden sand, CSS ripples. No video. */
export function HeroLagoon() {
  const { t } = useI18n();
  return (
    <section className="hero sea aerial" id="top" aria-labelledby="heroT">
      <div className="aerial-bg" aria-hidden="true">
        <picture>
          <source media="(max-width:700px)" srcSet="/img/hero-aerial-m.webp" />
          <img src="/img/hero-aerial.webp" alt="" width={1440} height={810} decoding="async" fetchPriority="high" />
        </picture>
        <div className="caustics" />
        <div className="wake" />
        <div className="scrim aerial-scrim" />
      </div>
      <div className="wrap hc">
        <h1 id="heroT">{t('hero_t')}</h1>
        <p>{t('hero_s')}</p>
      </div>
    </section>
  );
}
