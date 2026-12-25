import { ANNEXES, EL_GOUNA_RULES_PATH, FIRST_PARTY_EMAIL, type RenderedContract } from '../core/contracts';

export interface ContractDocProps {
  rendered: RenderedContract;
  highlight?: { label: string; value: string }[];
  propertyPreview?: { imageUrl: string; pageUrl: string; name: string; location?: string } | null;
  summary?: { label: string; value: string }[];
  signatureDataUrl?: string | null;
  firstPartySignatureDataUrl?: string | null;
  audit?: { signedAtCairo: string; ip?: string | null; userAgent?: string | null } | null;
}

/** Full Arabic rental agreement, used on the signing page and as the PDF source. */
export function ContractDocument({ rendered, highlight, summary, propertyPreview, signatureDataUrl, firstPartySignatureDataUrl, audit }: ContractDocProps) {
  return (
    <article className="cdoc" dir="rtl" lang="ar">
      {propertyPreview && (
        <figure className="cdoc-hero">
          <img src={propertyPreview.imageUrl} alt={propertyPreview.name} />
          <figcaption>
            <span className="cdoc-badge">{propertyPreview.location ?? 'أبوتيج مارينا، الجونة'}</span>
            <strong>{propertyPreview.name}</strong>
            <a href={propertyPreview.pageUrl} target="_blank" rel="noreferrer">عرض صور وتفاصيل الوحدة</a>
          </figcaption>
        </figure>
      )}

      <header className="cdoc-h">
        <p className="cdoc-date">{rendered.dateLine}</p>
        <h1>{rendered.title}</h1>
        <p className="cdoc-brand">Perfect Properties · الجونة</p>
        <p className="cdoc-contact">{FIRST_PARTY_EMAIL}</p>
      </header>

      {summary && summary.length > 0 && (
        <dl className="cdoc-sum">
          {summary.map((h) => (
            <div key={h.label}><dt>{h.label}</dt><dd>{h.value}</dd></div>
          ))}
        </dl>
      )}

      {highlight && highlight.length > 0 && !summary && (
        <dl className="cdoc-hi">
          {highlight.map((h) => (
            <div key={h.label}><dt>{h.label}</dt><dd>{h.value}</dd></div>
          ))}
        </dl>
      )}

      <h2>{rendered.preambleTitle}</h2>
      <p>تم إبرام هذا العقد (عقد إيجار مؤقت قصير الأجل) فيما بين:</p>
      <p>{rendered.firstParty}</p>
      <p>{rendered.secondParty}</p>
      <p>{rendered.whereas}</p>

      {rendered.clauses.map((cl) => (
        <section key={cl.n} className="cdoc-cl">
          <h2>{toEasternNum(cl.n)}- {cl.title}</h2>
          {cl.paragraphs.map((p) => <p key={p}>{p}</p>)}
          {cl.bullets && <ul>{cl.bullets.map((b) => <li key={b}>{b === ANNEXES[1] ? <a href={EL_GOUNA_RULES_PATH} target="_blank" rel="noopener">{b}</a> : b}</li>)}</ul>}
          {cl.closing?.map((p) => <p key={p}>{p}</p>)}
          {cl.subsections?.map((s) => (
            <div key={s.title} className="cdoc-sub">
              <p className="cdoc-h3">{s.title}</p>
              {s.paragraphs.map((p) => <p key={p}>{p}</p>)}
              {s.bullets && <ul>{s.bullets.map((b) => <li key={b}>{b}</li>)}</ul>}
            </div>
          ))}
        </section>
      ))}

      {rendered.annexes.map((ax) => (
        <section key={ax.title} className="cdoc-cl">
          <h2>{ax.href ? <a href={ax.href} target="_blank" rel="noopener">{ax.title}</a> : ax.title}</h2>
          {ax.paragraphs.map((p) => <p key={p}>{p}</p>)}
          {ax.bullets && ax.bullets.length > 0 && <ul>{ax.bullets.map((b) => <li key={b}>{b}</li>)}</ul>}
          {ax.subsections?.map((s) => (
            <div key={s.title} className="cdoc-sub">
              <p className="cdoc-h3">{s.title}</p>
              {s.paragraphs.map((p) => <p key={p}>{p}</p>)}
              {s.bullets && s.bullets.length > 0 && <ul>{s.bullets.map((b) => <li key={b}>{b}</li>)}</ul>}
            </div>
          ))}
        </section>
      ))}

      <div className="cdoc-signs">
        <div>
          <p className="cdoc-h3">الطرف الثاني</p>
          <p>الاسم: {rendered.signName}</p>
          <p>التوقيع:</p>
          {signatureDataUrl ? <img className="cdoc-sig" src={signatureDataUrl} alt="توقيع الطرف الثاني" /> : <p>________________</p>}
          <p>التاريخ: {rendered.signDate}</p>
        </div>
        <div>
          <p className="cdoc-h3">الطرف الأول</p>
          <p>إسلام نبيل</p>
          <p>المدير العام</p>
          <p>(بالنيابة عن فريق العمل ببرفكت بروبيرتيز)</p>
          <p>التوقيع:</p>
          {firstPartySignatureDataUrl ? <img className="cdoc-sig" src={firstPartySignatureDataUrl} alt="توقيع الطرف الأول" /> : <p>________________</p>}
          <p>التاريخ: {rendered.dateLine.replace('تاريخ ', '')}</p>
        </div>
      </div>

      <footer className="cdoc-foot">
        <p>Perfect Properties · الجونة</p>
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
