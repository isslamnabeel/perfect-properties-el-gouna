import { FIRST_PARTY_EMAIL, type RenderedContract } from '../core/contracts';

export interface ContractDocProps {
  rendered: RenderedContract;
  highlight?: { label: string; value: string }[];
  propertyPreview?: { imageUrl: string; pageUrl: string; name: string; location?: string } | null;
  summary?: { label: string; value: string }[];
  signatureDataUrl?: string | null;
  firstPartySignatureDataUrl?: string | null;
  audit?: { signedAtCairo: string; ip?: string | null; userAgent?: string | null } | null;
}

const UNIT_LABELS = new Set(['الوحدة', 'العنوان']);
const STAY_LABELS = new Set(['الوصول', 'المغادرة', 'الليالي', 'الضيوف']);
const PAY_LABELS = new Set(['الإيجار', 'التأمين']);
const COMPANY_ADDRESS = 'شارع محمد سعيد، مبنى رقم ٢٢٥، حي الكوثر، الغردقة، مصر';

function Facts({ items }: { items: { label: string; value: string }[] }) {
  if (!items.length) return null;
  return (
    <ul className="cdoc-kv">
      {items.map((h) => (
        <li key={h.label}><b>{h.label}:</b> {h.value}</li>
      ))}
    </ul>
  );
}

function Tiles({ items }: { items: { label: string; value: string }[] }) {
  if (!items.length) return null;
  return (
    <div className="cdoc-tiles">
      {items.map((h, i) => (
        <div key={h.label} className={i % 2 ? 'cdoc-tile orange' : 'cdoc-tile'}>
          <span>{h.label}</span>
          <b>{h.value}</b>
        </div>
      ))}
    </div>
  );
}

function ClauseBlock({ clause }: { clause: RenderedContract['clauses'][number] }) {
  return (
    <section className="cdoc-cl">
      <h3 className="cdoc-subh">{toEasternNum(clause.n)}- {clause.title}</h3>
      <div className="cdoc-clb">
        {clause.paragraphs.map((p) => <p key={p}>{p}</p>)}
        {clause.bullets && <ul>{clause.bullets.map((b) => <li key={b}>{b}</li>)}</ul>}
        {clause.closing?.map((p) => <p key={p}>{p}</p>)}
        {clause.subsections?.map((s) => (
          <div key={s.title} className="cdoc-sub">
            <p className="cdoc-subh">{s.title}</p>
            {s.paragraphs.map((p) => <p key={p}>{p}</p>)}
            {s.bullets && <ul>{s.bullets.map((b) => <li key={b}>{b}</li>)}</ul>}
          </div>
        ))}
      </div>
    </section>
  );
}

function unitHref(pageUrl: string) {
  try {
    const path = new URL(pageUrl, 'https://perfectproperties.net').pathname;
    return path || pageUrl;
  } catch {
    return pageUrl;
  }
}

/** Full Arabic rental agreement, used on the signing page and as the PDF source. */
export function ContractDocument({ rendered, highlight, summary, propertyPreview, signatureDataUrl, firstPartySignatureDataUrl, audit }: ContractDocProps) {
  const facts = summary?.length ? summary : highlight ?? [];
  const unitFacts = facts.filter((h) => UNIT_LABELS.has(h.label));
  const stayFacts = facts.filter((h) => STAY_LABELS.has(h.label));
  const payFacts = facts.filter((h) => PAY_LABELS.has(h.label));
  const unitClauses = rendered.clauses.filter((c) => c.n === 1);
  const stayClauses = rendered.clauses.filter((c) => c.n === 2 || c.n === 3);
  const payClauses = rendered.clauses.filter((c) => c.n === 4 || c.n === 5);
  const restClauses = rendered.clauses.filter((c) => c.n >= 6);
  const unitName = propertyPreview?.name ?? unitFacts.find((h) => h.label === 'الوحدة')?.value ?? '';
  const unitLink = propertyPreview?.pageUrl ? unitHref(propertyPreview.pageUrl) : '';
  const tiles = [
    unitFacts.find((h) => h.label === 'الوحدة'),
    stayFacts.find((h) => h.label === 'الوصول') && stayFacts.find((h) => h.label === 'المغادرة')
      ? { label: 'المواعيد', value: `${stayFacts.find((h) => h.label === 'الوصول')!.value} — ${stayFacts.find((h) => h.label === 'المغادرة')!.value}` }
      : stayFacts.find((h) => h.label === 'الليالي'),
    stayFacts.find((h) => h.label === 'الضيوف'),
    payFacts.find((h) => h.label === 'الإيجار'),
    payFacts.find((h) => h.label === 'التأمين'),
  ].filter((h): h is { label: string; value: string } => !!h);

  return (
    <article className="cdoc" dir="rtl" lang="ar">
      <div className="cdoc-wash" aria-hidden="true" />

      <header className="cdoc-letter">
        <p className="cdoc-co">Perfect Properties</p>
        <p className="cdoc-coar">شركة برفكت بروبيرتيز</p>
        <img className="cdoc-logo" src="/assets/logo-mark.png" alt="" width={54} height={72} />
        <h1>{rendered.title}</h1>
        {unitName && (
          unitLink
            ? <a className="cdoc-unit" href={unitLink}>{unitName}</a>
            : <p className="cdoc-unit">{unitName}</p>
        )}
        <p className="cdoc-meta">{COMPANY_ADDRESS}</p>
        <p className="cdoc-meta">{FIRST_PARTY_EMAIL} · perfectproperties.net</p>
        <p className="cdoc-date">{rendered.dateLine}</p>
      </header>

      {propertyPreview && (
        <figure className="cdoc-hero">
          <img src={propertyPreview.imageUrl} alt={propertyPreview.name} />
          <figcaption>
            <a href={unitLink || propertyPreview.pageUrl}>عرض صور وتفاصيل الوحدة</a>
          </figcaption>
        </figure>
      )}

      <Tiles items={tiles} />

      <section className="cdoc-sec">
        <h2>الأطراف</h2>
        <p>تم إبرام هذا العقد (عقد إيجار مؤقت قصير الأجل) فيما بين:</p>
        <h3 className="cdoc-subh">أ- الطرف الأول</h3>
        <p>{rendered.firstParty}</p>
        <h3 className="cdoc-subh">ب- الطرف الثاني</h3>
        <p>{rendered.secondParty}</p>
        <p>{rendered.whereas}</p>
      </section>

      <section className="cdoc-sec">
        <h2>تفاصيل الوحدة</h2>
        <Facts items={unitFacts} />
        {unitClauses.map((cl) => <ClauseBlock key={cl.n} clause={cl} />)}
      </section>

      <section className="cdoc-sec">
        <h2>مواعيد الإقامة</h2>
        <Facts items={stayFacts} />
        {stayClauses.map((cl) => <ClauseBlock key={cl.n} clause={cl} />)}
      </section>

      <section className="cdoc-sec">
        <h2>القيمة والتأمين</h2>
        <Facts items={payFacts} />
        {payClauses.map((cl) => <ClauseBlock key={cl.n} clause={cl} />)}
      </section>

      <section className="cdoc-sec">
        <h2>بنود العقد</h2>
        {restClauses.map((cl) => <ClauseBlock key={cl.n} clause={cl} />)}
      </section>

      <section className="cdoc-sec">
        <h2>التوقيعات</h2>
        <div className="cdoc-signs">
          <div>
            <h3 className="cdoc-subh">أ- الطرف الثاني</h3>
            <ul className="cdoc-kv">
              <li><b>الاسم:</b> {rendered.signName}</li>
              <li><b>التوقيع:</b> {signatureDataUrl ? <img className="cdoc-sig" src={signatureDataUrl} alt="توقيع الطرف الثاني" /> : '________________'}</li>
              <li><b>التاريخ:</b> {rendered.signDate}</li>
            </ul>
          </div>
          <div>
            <h3 className="cdoc-subh">ب- الطرف الأول</h3>
            <ul className="cdoc-kv">
              <li><b>الاسم:</b> إسلام نبيل</li>
              <li>المدير العام</li>
              <li>(بالنيابة عن فريق العمل ببرفكت بروبيرتيز)</li>
              <li><b>التوقيع:</b> {firstPartySignatureDataUrl ? <img className="cdoc-sig" src={firstPartySignatureDataUrl} alt="توقيع الطرف الأول" /> : '________________'}</li>
              <li><b>التاريخ:</b> {rendered.dateLine.replace('تاريخ ', '')}</li>
            </ul>
          </div>
        </div>
      </section>

      <footer className="cdoc-foot">
        <p>Perfect Properties — El Gouna</p>
        <p>للتواصل والمراسلات الرسمية: {FIRST_PARTY_EMAIL}</p>
      </footer>

      {audit && (
        <footer className="cdoc-audit">
          <p>سجل التوقيع الإلكتروني</p>
          <p>وقت التوقيع: {audit.signedAtCairo}</p>
          {audit.ip && <p>عنوان IP: {audit.ip}</p>}
          {audit.userAgent && <p>المتصفح: {audit.userAgent}</p>}
        </footer>
      )}
    </article>
  );
}

const EASTERN = '٠١٢٣٤٥٦٧٨٩';
const toEasternNum = (n: number) => String(n).replace(/\d/g, (d) => EASTERN[Number(d)]);
