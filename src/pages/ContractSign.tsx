import { useEffect, useRef, useState, type FormEvent } from 'react';
import { formatArabicDate, formatMoney, toEastern, type ContractCurrency, type RenderedContract } from '../core/contracts';
import { ContractDocument } from '../components/ContractDocument';
import { SignaturePad } from '../components/SignaturePad';
import { downloadContractPdf, printContract } from '../services/contractPdf';
import { compressImageFile } from '../services/imageCompress';
import { loadSignContract, submitSignContract } from '../services/contractClient';

type EncryptedContract = {
  token: string;
  status: 'encrypted';
  contactEmail: string;
  brand: string;
};

type PublicContract = {
  token: string;
  status: 'pending' | 'signed';
  propertyLabel: string;
  propertyAddress: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  adults: number;
  children: number;
  petsAllowed: boolean;
  rentAmount: number;
  currency: ContractCurrency;
  paymentDueDate: string;
  depositAmount: number;
  propertyImageUrl: string | null;
  propertyPageUrl: string | null;
  firstPartySignatureDataUrl: string | null;
  guestPrefill: { name: string; phone: string; email: string; nationalId?: string; address?: string };
  rendered: RenderedContract;
  signature: {
    fullName: string; nationalId: string; address: string; phone: string; email: string;
    signatureDataUrl: string; signedAt: string; signedAtCairo: string;
  } | null;
};

type SignView = PublicContract | EncryptedContract;

const PRIVACY_EMAIL = 'Gouny@perfectproperties.net';
const PRIVACY_MAILTO = 'mailto:Gouny@perfectproperties.net?subject=Contract%20Copy%20Request%20-%20Perfect%20Properties';

export default function ContractSign({ token }: { token: string }) {
  const [data, setData] = useState<SignView | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [sig, setSig] = useState<string | null>(null);
  const [photo, setPhoto] = useState<string | null>(null);
  const [form, setForm] = useState({ fullName: '', nationalId: '', address: '', phone: '', email: '' });
  const pdfRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    document.documentElement.lang = 'ar';
    document.documentElement.dir = 'rtl';
    loadSignContract(token)
      .then((c) => {
        setData(c as SignView);
        if (c.status === 'encrypted') return;
        const view = c as PublicContract;
        setForm({
          fullName: view.signature?.fullName || view.guestPrefill.name,
          nationalId: view.signature?.nationalId || view.guestPrefill.nationalId || '',
          address: view.signature?.address || view.guestPrefill.address || '',
          phone: view.signature?.phone || '',
          email: view.signature?.email || view.guestPrefill.email,
        });
      })
      .catch((e) => setErr((e as Error).message));
  }, [token]);

  const live = data && data.status !== 'encrypted' ? data : null;
  const propertyPreview = live?.propertyImageUrl && live.propertyPageUrl
    ? { imageUrl: live.propertyImageUrl, pageUrl: live.propertyPageUrl, name: live.propertyLabel, location: live.propertyLabel.includes('MB35-0-104') ? 'المارينا الجديدة، الجونة' : 'أبوتيج مارينا، الجونة' }
    : null;

  const highlight = live ? [
    { label: 'الوحدة', value: live.propertyLabel },
    { label: 'العنوان', value: live.propertyAddress },
    { label: 'الوصول', value: formatArabicDate(live.checkIn) },
    { label: 'المغادرة', value: formatArabicDate(live.checkOut) },
    { label: 'الليالي', value: toEastern(live.nights) },
    { label: 'الضيوف', value: `${toEastern(live.adults)} بالغ · ${toEastern(live.children)} أطفال` },
    { label: 'الإيجار', value: formatMoney(live.rentAmount, live.currency) },
    { label: 'التأمين', value: formatMoney(live.depositAmount, live.currency) },
  ] : [];

  const onPhoto = async (file?: File) => {
    if (!file) return;
    try { setPhoto(await compressImageFile(file)); } catch { setErr('تعذر قراءة صورة البطاقة'); }
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!live || live.status === 'signed') return;
    setErr('');
    if (!sig) { setErr('يرجى التوقيع داخل الإطار'); return; }
    if (!photo) { setErr('يرجى رفع صورة البطاقة أو جواز السفر'); return; }
    if (!agreed) { setErr('يجب الموافقة على بنود العقد'); return; }
    setBusy(true);
    try {
      const body = await submitSignContract(token, { ...form, idPhotoDataUrl: photo, signatureDataUrl: sig, agreed: true });
      setData(body as SignView);
    } catch (ex) { setErr((ex as Error).message); }
    setBusy(false);
  };

  const download = async () => {
    if (pdfRef.current) await downloadContractPdf(pdfRef.current, `عقد-perfect-properties.pdf`);
  };

  if (err && !data) {
    return <div className="cpage" dir="rtl" lang="ar"><p className="cwrap err">{err}</p></div>;
  }
  if (!data) return <div className="cpage" dir="rtl" lang="ar"><p className="cwrap">جارٍ تحميل العقد…</p></div>;

  if (data.status === 'encrypted') {
    const email = data.contactEmail || PRIVACY_EMAIL;
    return (
      <div className="cpage" dir="rtl" lang="ar">
        <header className="chatbar">
          <img src="/assets/logo-mark.png" alt="" width={30} height={40} />
          <span className="word" aria-label="Perfect Properties" />
          <strong>Perfect Properties</strong>
        </header>
        <div className="cwrap">
          <section className="ccard cprivacy">
            <h1>تم تشفير العقد حمايةً للخصوصية</h1>
            <p className="cprivacy-en" dir="ltr" lang="en">Contract Encrypted for Privacy Protection</p>
            <p>حمايةً للخصوصية، تم تشفير بيانات هذا العقد ولا تُعرض عبر هذا الرابط. لتحميل نسخة من العقد أو طلب نسخة رسمية، يرجى الضغط على الزر أدناه أو مراسلتنا على البريد الإلكتروني <a className="cprivacy-mail" href={`mailto:${email}`}>{email}</a>.</p>
            <p className="cprivacy-en" dir="ltr" lang="en">For privacy protection, this contract has been encrypted. To download or request your copy of the contract, please click below or email <a className="cprivacy-mail" href={`mailto:${email}`}>{email}</a>.</p>
            <a className="btn" href={PRIVACY_MAILTO}>طلب نسخة العقد عبر البريد الإلكتروني / Request Contract via Email</a>
            <p className="cprivacy-mail-line"><a className="cprivacy-mail" href={`mailto:${email}`}>{email}</a></p>
          </section>
        </div>
      </div>
    );
  }

  if (data.status === 'signed' && data.signature) {
    return (
      <div className="cpage" dir="rtl" lang="ar">
        <header className="chatbar">
          <img src="/assets/logo-mark.png" alt="" width={30} height={40} />
          <span className="word" aria-label="Perfect Properties" />
          <strong>تم توقيع العقد</strong>
        </header>
        <div className="cwrap">
          <section className="ccard ok">
            <h1>تم اعتماد العقد</h1>
            <p>شكراً {data.signature.fullName}. العقد مقفل ولا يمكن إعادة توقيعه.</p>
            <p className="fine">{data.signature.signedAtCairo}</p>
            <div className="cacts">
              <button type="button" className="btn" onClick={download}>تحميل العقد PDF</button>
              <button type="button" className="btn2" onClick={() => pdfRef.current && printContract(pdfRef.current)}>طباعة</button>
            </div>
          </section>
          <div ref={pdfRef} className="ccard">
            <ContractDocument rendered={data.rendered} summary={highlight} propertyPreview={propertyPreview} signatureDataUrl={data.signature.signatureDataUrl} firstPartySignatureDataUrl={data.firstPartySignatureDataUrl} audit={{ signedAtCairo: data.signature.signedAtCairo }} />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="cpage" dir="rtl" lang="ar">
      <header className="chatbar">
        <img src="/assets/logo-mark.png" alt="" width={30} height={40} />
        <span className="word" aria-label="Perfect Properties" />
        <strong>توقيع عقد الإيجار</strong>
      </header>
      <div className="cwrap">
        <div className="ccard">
          <ContractDocument rendered={data.rendered} summary={highlight} propertyPreview={propertyPreview} firstPartySignatureDataUrl={data.firstPartySignatureDataUrl} />
        </div>
        <form className="ccard form" onSubmit={submit}>
          <h2>بيانات الطرف الثاني والتوقيع</h2>
          <label className="w">الاسم الكامل<input value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} required autoComplete="name" /></label>
          <label className="w">الرقم القومي أو رقم جواز السفر<input value={form.nationalId} onChange={(e) => setForm({ ...form, nationalId: e.target.value })} required /></label>
          <label className="w">العنوان<input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} required autoComplete="street-address" /></label>
          <label>رقم الواتساب / الهاتف<input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required inputMode="tel" autoComplete="tel" /></label>
          <label>البريد الإلكتروني — اختياري<input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} autoComplete="email" /></label>
          <label className="w filebtn">صورة البطاقة أو جواز السفر
            <input type="file" accept="image/*" capture="environment" onChange={(e) => onPhoto(e.target.files?.[0])} />
            <span>{photo ? 'تم اختيار الصورة — اضغط للتغيير' : 'اختر صورة أو التقط بالكاميرا'}</span>
          </label>
          {photo && <img className="cid preview w" src={photo} alt="معاينة صورة البطاقة" />}
          <div className="w">
            <p className="fine">التوقيع</p>
            <SignaturePad onChange={setSig} />
          </div>
          <label className="w chk">
            <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
            أقر بأنني قرأت عقد الإيجار المؤقت قصير الأجل وملاحقه، وأوافق على جميع بنوده، وأعتمد التوقيع الإلكتروني وسيلة ملزمة.
          </label>
          {err && <p className="err w">{err}</p>}
          <button className="btn w" type="submit" disabled={busy}>{busy ? 'جارٍ الاعتماد…' : 'توقيع واعتماد العقد'}</button>
        </form>
      </div>
    </div>
  );
}
