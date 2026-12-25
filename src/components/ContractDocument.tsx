import type { ReactNode } from 'react';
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

function ClauseBody({ clause, showTitle }: { clause: RenderedContract['clauses'][number]; showTitle?: boolean }) {
  return (
    <div className="cdoc-clause">
      {showTitle && <p className="cdoc-subh">{clause.title}</p>}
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
  );
}

function Row({ heading, children }: { heading: string; children: ReactNode }) {
  return (
    <section className="cdoc-cl">
      <h2 className="cdoc-h">{heading}</h2>
      <div className="cdoc-clb">{children}</div>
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

  return (
    <article className="cdoc" dir="rtl" lang="ar">
      <header className="cdoc-letter">
        <p className="cdoc-co">Perfect Properties</p>
        <img className="cdoc-logo" src="/assets/logo.png" alt="Perfect Properties" width={480} height={170} />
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

      <Row heading="١. الأطراف">
        <p>تم إبرام هذا العقد (عقد إيجار مؤقت قصير الأجل) فيما بين:</p>
        <p className="cdoc-subh">أ- الطرف الأول</p>
        <p>{rendered.firstParty}</p>
        <p className="cdoc-subh">ب- الطرف الثاني</p>
        <p>{rendered.secondParty}</p>
        <p>{rendered.whereas}</p>
      </Row>

      <Row heading="٢. تفاصيل العقار">
        <Facts items={unitFacts} />
        {unitClauses.map((cl) => <ClauseBody key={cl.n} clause={cl} />)}
      </Row>

      <Row heading="٣. مدة الحجز والإشغال">
        <Facts items={stayFacts} />
        {stayClauses.map((cl) => <ClauseBody key={cl.n} clause={cl} showTitle />)}
      </Row>

      <Row heading="٤. القيمة والتأمين">
        <Facts items={payFacts} />
        {payClauses.map((cl) => <ClauseBody key={cl.n} clause={cl} showTitle />)}
      </Row>

      <Row heading="٥. بنود العقد">
        {restClauses.map((cl) => <ClauseBody key={cl.n} clause={cl} showTitle />)}
      </Row>

      <Row heading="٦. التوقيعات">
        <div className="cdoc-signs">
          <div>
            <p className="cdoc-subh">أ- الطرف الثاني</p>
            <ul className="cdoc-kv">
              <li><b>الاسم:</b> {rendered.signName}</li>
              <li><b>التوقيع:</b> {signatureDataUrl ? <img className="cdoc-sig" src={signatureDataUrl} alt="توقيع الطرف الثاني" /> : '________________'}</li>
              <li><b>التاريخ:</b> {rendered.signDate}</li>
            </ul>
          </div>
          <div>
            <p className="cdoc-subh">ب- الطرف الأول</p>
            <ul className="cdoc-kv">
              <li><b>الاسم:</b> إسلام نبيل</li>
              <li>المدير العام</li>
              <li>(بالنيابة عن فريق العمل بـ Perfect Properties)</li>
              <li><b>التوقيع:</b> {firstPartySignatureDataUrl ? <img className="cdoc-sig" src={firstPartySignatureDataUrl} alt="توقيع الطرف الأول" /> : '________________'}</li>
              <li><b>التاريخ:</b> {rendered.dateLine.replace('تاريخ ', '')}</li>
            </ul>
          </div>
        </div>
      </Row>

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
