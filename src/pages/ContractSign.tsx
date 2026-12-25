import { useEffect, useRef, useState, type FormEvent } from 'react';
import { formatArabicDate, formatMoney, toEastern, type ContractCurrency, type RenderedContract } from '../core/contracts';
import { ContractDocument } from '../components/ContractDocument';
import { SignaturePad } from '../components/SignaturePad';
import { downloadContractPdf, printContract } from '../services/contractPdf';
import { compressImageFile } from '../services/imageCompress';
import { loadSignContract, submitSignContract } from '../services/contractClient';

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
  guestPrefill: { name: string; phone: string; email: string };
  rendered: RenderedContract;
  signature: {
    fullName: string; nationalId: string; address: string; phone: string; email: string;
    signatureDataUrl: string; signedAt: string; signedAtCairo: string;
  } | null;
};

export default function ContractSign({ token }: { token: string }) {
  const [data, setData] = useState<PublicContract | null>(null);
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
        setData(c);
        setForm({
          fullName: c.signature?.fullName || c.guestPrefill.name,
          nationalId: c.signature?.nationalId || '',
          address: c.signature?.address || '',
          phone: c.signature?.phone || c.guestPrefill.phone,
          email: c.signature?.email || c.guestPrefill.email,
        });
      })
      .catch((e) => setErr((e as Error).message));
  }, [token]);

  const propertyPreview = data?.propertyImageUrl && data.propertyPageUrl
    ? {
        imageUrl: data.propertyImageUrl,
        pageUrl: data.propertyPageUrl,
        name: data.propertyLabel.includes('MB1-2-102') ? 'بنتهاوس MB1-2-102 — أبو تيج مارينا، الجونة' : data.propertyLabel,
        location: 'أبو تيج مارينا، الجونة',
      }
    : null;

  const highlight = data ? [
    { label: 'الوحدة', value: data.propertyLabel },
    { label: 'العنوان', value: data.propertyAddress },
    { label: 'الوصول', value: formatArabicDate(data.checkIn) },
    { label: 'المغادرة', value: formatArabicDate(data.checkOut) },
    { label: 'الليالي', value: toEastern(data.nights) },
    { label: 'الضيوف', value: `${toEastern(data.adults)} بالغ · ${toEastern(data.children)} أطفال` },
    { label: 'الإيجار', value: formatMoney(data.rentAmount, data.currency) },
    { label: 'التأمين', value: formatMoney(data.depositAmount, data.currency) },
  ] : [];

  const onPhoto = async (file?: File) => {
    if (!file) return;
    try { setPhoto(await compressImageFile(file)); } catch { setErr('تعذر قراءة صورة البطاقة'); }
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!data || data.status === 'signed') return;
    setErr('');
    if (!sig) { setErr('يرجى التوقيع داخل الإطار'); return; }
    if (!photo) { setErr('يرجى رفع صورة البطاقة أو جواز السفر'); return; }
    if (!agreed) { setErr('يجب الموافقة على بنود العقد'); return; }
    setBusy(true);
    try {
      const body = await submitSignContract(token, { ...form, idPhotoDataUrl: photo, signatureDataUrl: sig, agreed: true });
      setData(body as PublicContract);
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

  if (data.status === 'signed' && data.signature) {
    return (
      <div className="cpage csign" dir="rtl" lang="ar">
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
          <div ref={pdfRef} className="csheet">
            <ContractDocument rendered={data.rendered} summary={highlight} propertyPreview={propertyPreview} signatureDataUrl={data.signature.signatureDataUrl} firstPartySignatureDataUrl={data.firstPartySignatureDataUrl} audit={{ signedAtCairo: data.signature.signedAtCairo }} />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="cpage csign" dir="rtl" lang="ar">
      <header className="chatbar">
        <img src="/assets/logo-mark.png" alt="" width={30} height={40} />
        <span className="word" aria-label="Perfect Properties" />
        <strong>توقيع عقد الإيجار</strong>
      </header>
      <div className="cwrap">
        <div className="csheet">
          <ContractDocument rendered={data.rendered} summary={highlight} propertyPreview={propertyPreview} firstPartySignatureDataUrl={data.firstPartySignatureDataUrl} />
        </div>
        <form className="csheet form" onSubmit={submit}>
          <h2 className="csec-h">بيانات الطرف الثاني</h2>
          <p className="fine w">أدخل بياناتك ثم وقّع العقد.</p>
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
