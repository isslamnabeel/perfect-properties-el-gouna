import type { RenderedContract } from '../core/contracts';

export interface ContractDocProps {
  rendered: RenderedContract;
  highlight?: { label: string; value: string }[];
  signatureDataUrl?: string | null;
  audit?: { signedAtCairo: string; ip?: string | null; userAgent?: string | null } | null;
}

/** Full Arabic rental agreement, used on the signing page and as the PDF source. */
export function ContractDocument({ rendered, highlight, signatureDataUrl, audit }: ContractDocProps) {
  return (
    <article className="cdoc" dir="rtl" lang="ar">
      <header className="cdoc-h">
        <p className="cdoc-date">{rendered.dateLine}</p>
        <h1>{rendered.title}</h1>
        <p className="cdoc-brand">Perfect Properties · الجونة</p>
      </header>

      {highlight && highlight.length > 0 && (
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
          {cl.bullets && <ul>{cl.bullets.map((b) => <li key={b}>{b}</li>)}</ul>}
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
          <p>التاريخ: {rendered.dateLine.replace('تاريخ ', '')}</p>
        </div>
      </div>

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
