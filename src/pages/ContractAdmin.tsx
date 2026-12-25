import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { nightsBetween } from '../core/dates';
import {
  CONTRACT_CURRENCIES, DEMO_MB35_SIGN_PATH, DEMO_SIGN_PATH, FIRST_PARTY_EMAIL, PROPERTY_PRESETS, formatArabicDate, formatMoney, toEastern, whatsappShareUrl,
  type ContractCurrency, type PropertyPresetId,
} from '../core/contracts';
import { ContractDocument } from '../components/ContractDocument';
import { SignaturePad } from '../components/SignaturePad';
import { downloadContractPdf } from '../services/contractPdf';
import { contractLogin, contractMeta, createContract, listContracts, loadFirstPartySignature, resetDemoContract, saveFirstPartySignature } from '../services/contractClient';

const TOKEN_KEY = 'pp-contract-admin';

type AdminContract = {
  id: string;
  token: string;
  status: 'pending' | 'signed';
  propertyLabel: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  rentAmount: number;
  depositAmount: number;
  currency: ContractCurrency;
  guestPrefill: { name: string; phone: string; email: string };
  signPath: string;
  idPhotoDataUrl: string | null;
  propertyImageUrl: string | null;
  propertyPageUrl: string | null;
  firstPartySignatureDataUrl: string | null;
  rendered: Parameters<typeof ContractDocument>[0]['rendered'];
  signature: { fullName: string; phone: string; email: string; signatureDataUrl: string; signedAtCairo: string } | null;
  audit: { signedAtCairo: string; ip: string | null; userAgent: string | null } | null;
};

export default function ContractAdmin() {
  const [token, setToken] = useState<string | null>(() => { try { return sessionStorage.getItem(TOKEN_KEY); } catch { return null; } });
  const [passcode, setPasscode] = useState('');
  const [meta, setMeta] = useState<{ configured: boolean; devFallback: boolean; demoSignPath?: string } | null>(null);
  const [err, setErr] = useState('');
  const [list, setList] = useState<AdminContract[]>([]);
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState<AdminContract | null>(null);
  const [savedSig, setSavedSig] = useState<string | null>(null);
  const [draftSig, setDraftSig] = useState<string | null>(null);
  const [sigBusy, setSigBusy] = useState(false);
  const [form, setForm] = useState({
    preset: 'mb1-2-102' as PropertyPresetId,
    propertyLabel: '',
    propertyAddress: '',
    agreementDate: '2026-12-25',
    checkIn: '2027-01-03',
    checkOut: '2027-01-06',
    adults: 2,
    children: 3,
    petsAllowed: false,
    rentAmount: 21000,
    currency: 'EGP' as ContractCurrency,
    paymentDueDate: '2026-12-25',
    depositAmount: 10000,
    guestName: '',
    guestPhone: '',
    guestEmail: '',
    guestNationalId: '',
    guestAddress: '',
    companionsText: '',
  });

  const nights = form.checkIn && form.checkOut && form.checkOut > form.checkIn ? nightsBetween(form.checkIn, form.checkOut) : 0;
  const origin = typeof location !== 'undefined' ? location.origin : '';

  useEffect(() => {
    document.documentElement.lang = 'ar';
    document.documentElement.dir = 'rtl';
    contractMeta().then(setMeta).catch(() => setMeta({ configured: false, devFallback: false }));
  }, []);

  const refresh = async (t = token) => {
    if (!t) return;
    const r = await listContracts(t);
    setList(r.data as AdminContract[]);
    const s = await loadFirstPartySignature(t);
    setSavedSig(s.signatureDataUrl);
  };

  useEffect(() => { if (token) refresh(token).catch((e) => { setErr(e.message); setToken(null); }); }, [token]);

  const login = async (e: FormEvent) => {
    e.preventDefault();
    setErr('');
    try {
      const r = await contractLogin(passcode);
      try { sessionStorage.setItem(TOKEN_KEY, r.token); } catch { /* private mode */ }
      setToken(r.token);
    } catch (ex) { setErr((ex as Error).message); }
  };

  const create = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setBusy(true); setErr('');
    try {
      const { companionsText, ...rest } = form;
      const companions = companionsText.split(/\n+/).map((s) => s.trim()).filter(Boolean);
      const row = await createContract(token, { ...rest, ...(companions.length ? { companions } : {}) }) as AdminContract;
      setCreated(row);
      await refresh();
    } catch (ex) { setErr((ex as Error).message); }
    setBusy(false);
  };

  const copy = async (path: string) => {
    const url = origin + path;
    try { await navigator.clipboard.writeText(url); } catch { prompt('انسخ الرابط', url); }
  };

  const signLink = created ? origin + created.signPath : '';
  const demo = list.find((c) => c.token === 'demo-mb1-2-102' || c.signPath.endsWith('demo-mb1-2-102'));

  const presetHint = useMemo(() => (form.preset === 'custom' ? null : PROPERTY_PRESETS[form.preset]), [form.preset]);

  if (!token) {
    return (
      <div className="cpage" dir="rtl" lang="ar">
      <header className="chatbar">
        <img src="/assets/logo-mark.png" alt="" width={30} height={40} />
        <span className="word" aria-label="Perfect Properties" />
        <strong>عقود الإيجار</strong>
      </header>
      <form className="ccard form clogin" onSubmit={login}>
          <h1 className="pdt w">دخول الإدارة</h1>
          <p className="fine w">أنشئ عقد إيجار عربي وأرسل رابط التوقيع للضيف على واتساب.</p>
          <p className="fine w">بريد الطرف الأول الرسمي: {FIRST_PARTY_EMAIL}</p>
          {meta?.devFallback && <p className="note">وضع التطوير: الرمز الافتراضي <code>perfect-dev</code> حتى يتم ضبط ADMIN_TOKEN.</p>}
          {meta && !meta.configured && <p className="err">لم يتم ضبط ADMIN_TOKEN على الخادم.</p>}
          <label className="w">رمز الإدارة
            <input type="password" value={passcode} onChange={(e) => setPasscode(e.target.value)} autoComplete="current-password" required />
          </label>
          {err && <p className="err w">{err}</p>}
          <button className="btn w" type="submit">دخول</button>
        </form>
      </div>
    );
  }

  return (
    <div className="cpage" dir="rtl" lang="ar">
      <header className="chatbar">
        <img src="/assets/logo-mark.png" alt="" width={30} height={40} />
        <span className="word" aria-label="Perfect Properties" />
        <strong>عقود الإيجار</strong>
        <button type="button" className="btn2" style={{ marginInlineStart: 'auto' }} onClick={() => { sessionStorage.removeItem(TOKEN_KEY); setToken(null); }}>خروج</button>
      </header>

      <div className="cwrap">
        <p className="fine">بريد الطرف الأول الرسمي: {FIRST_PARTY_EMAIL}</p>
        <section className="ccard">
          <h2>توقيع الطرف الأول<br />إسلام نبيل</h2>
          <p className="fine">وقّع بإصبعك مرة واحدة. التوقيع يظهر بعدها على كل عقود الضيوف وفي ملف PDF.</p>
          {savedSig && <img className="cdoc-sigprev" src={savedSig} alt="التوقيع المحفوظ للطرف الأول" />}
          <SignaturePad onChange={setDraftSig} clearLabel="مسح" />
          <button type="button" className="btn" disabled={!draftSig || sigBusy} onClick={async () => {
            if (!token || !draftSig) return;
            setSigBusy(true); setErr('');
            try {
              const r = await saveFirstPartySignature(token, draftSig);
              setSavedSig(r.signatureDataUrl);
              setDraftSig(null);
              await refresh();
            } catch (ex) { setErr((ex as Error).message); }
            setSigBusy(false);
          }}>{sigBusy ? 'جارٍ الحفظ…' : 'حفظ التوقيع'}</button>
          {err && <p className="err">{err}</p>}
        </section>
        <section className="ccard">
          <h2>عينة جاهزة للتجربة</h2>
          <p className="fine">{demo?.status === 'signed' ? 'عينة MB1-2-102 موقّعة. اضغط إعادة الضبط لتعود غير موقّعة ويمكن تجربتها من جديد.' : 'عقد بنتهاوس MB1-2-102 غير موقّع. افتح الرابط من الموبايل، املأ بيانات الضيف، ارفع صورة، ووقّع بإصبعك.'}</p>
          <p className="clink">{meta?.demoSignPath ?? DEMO_SIGN_PATH}</p>
          <p className="clink">{DEMO_MB35_SIGN_PATH}</p>
          <div className="cacts">
            <a className="btn" href={meta?.demoSignPath ?? DEMO_SIGN_PATH}>فتح عقد العينة</a>
            <a className="btn2" href={DEMO_MB35_SIGN_PATH}>فتح عقد MB35-0-104</a>
            <button type="button" className="btn2" onClick={() => copy(meta?.demoSignPath ?? DEMO_SIGN_PATH)}>نسخ رابط العينة</button>
            <button type="button" className="btn2" onClick={() => copy(DEMO_MB35_SIGN_PATH)}>نسخ رابط MB35</button>
            <button type="button" className="btn2" onClick={async () => {
              if (!token) return;
              await resetDemoContract(token);
              await refresh();
            }}>إعادة ضبط العينة للتوقيع</button>
          </div>
        </section>
        <form className="ccard form" onSubmit={create}>
          <h1 className="pdt">عقد جديد</h1>
          <label className="w">الوحدة
            <select value={form.preset} onChange={(e) => setForm({ ...form, preset: e.target.value as PropertyPresetId })}>
              <option value="mb1-2-102">بنتهاوس {PROPERTY_PRESETS['mb1-2-102'].label}</option>
              <option value="mb35-0-104">{PROPERTY_PRESETS['mb35-0-104'].label}</option>
              <option value="g65">{PROPERTY_PRESETS.g65.label}</option>
              <option value="custom">وحدة / عنوان مخصص</option>
            </select>
          </label>
          {presetHint && <p className="fine w">{presetHint.address}</p>}
          {form.preset === 'custom' && (
            <>
              <label>اسم الوحدة<input value={form.propertyLabel} onChange={(e) => setForm({ ...form, propertyLabel: e.target.value })} required /></label>
              <label className="w">العنوان<input value={form.propertyAddress} onChange={(e) => setForm({ ...form, propertyAddress: e.target.value })} required /></label>
            </>
          )}
          <label>تاريخ العقد<input type="date" value={form.agreementDate} onChange={(e) => setForm({ ...form, agreementDate: e.target.value })} /></label>
          <label>تاريخ استحقاق الإيجار<input type="date" value={form.paymentDueDate} onChange={(e) => setForm({ ...form, paymentDueDate: e.target.value })} required /></label>
          <label>الوصول<input type="date" value={form.checkIn} onChange={(e) => setForm({ ...form, checkIn: e.target.value })} required /></label>
          <label>المغادرة<input type="date" value={form.checkOut} onChange={(e) => setForm({ ...form, checkOut: e.target.value })} required /></label>
          <p className="fine w">{nights ? `عدد الليالي: ${nights}` : 'اختر تاريخ مغادرة بعد الوصول لاحتساب الليالي.'}</p>
          <label>البالغون<input type="number" min={1} max={20} value={form.adults} onChange={(e) => setForm({ ...form, adults: Number(e.target.value) })} /></label>
          <label>الأطفال<input type="number" min={0} max={20} value={form.children} onChange={(e) => setForm({ ...form, children: Number(e.target.value) })} /></label>
          <label className="w chk"><input type="checkbox" checked={form.petsAllowed} onChange={(e) => setForm({ ...form, petsAllowed: e.target.checked })} /> مسموح باصطحاب حيوان أليف</label>
          <label>قيمة الإيجار<input type="number" min={1} value={form.rentAmount} onChange={(e) => setForm({ ...form, rentAmount: Number(e.target.value) })} required /></label>
          <label>العملة
            <select value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value as ContractCurrency })}>
              {CONTRACT_CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
          <label>مبلغ التأمين المسترد<input type="number" min={0} value={form.depositAmount} onChange={(e) => setForm({ ...form, depositAmount: Number(e.target.value) })} required /></label>
          <label>اسم الضيف (اختياري)<input value={form.guestName} onChange={(e) => setForm({ ...form, guestName: e.target.value })} /></label>
          <label>الرقم القومي للضيف (اختياري)<input value={form.guestNationalId} onChange={(e) => setForm({ ...form, guestNationalId: e.target.value })} /></label>
          <label className="w">عنوان الضيف (اختياري)<input value={form.guestAddress} onChange={(e) => setForm({ ...form, guestAddress: e.target.value })} /></label>
          <label>واتساب / هاتف الضيف (اختياري)<input value={form.guestPhone} onChange={(e) => setForm({ ...form, guestPhone: e.target.value })} inputMode="tel" /></label>
          <label className="w">بريد الضيف (اختياري)<input type="email" value={form.guestEmail} onChange={(e) => setForm({ ...form, guestEmail: e.target.value })} /></label>
          <label className="w">أسماء المرافقين — ملحق رقم (١) (اختياري، اسم في كل سطر)
            <textarea value={form.companionsText} onChange={(e) => setForm({ ...form, companionsText: e.target.value })} rows={4} placeholder={'حارس مسند محمود الدرة\nنور حارس مسند محمود الدرة'} />
          </label>
          {err && <p className="err w">{err}</p>}
          <button className="btn w" disabled={busy || !nights} type="submit">{busy ? 'جارٍ الإنشاء…' : 'إنشاء رابط التوقيع'}</button>
        </form>

        {created && (
          <section className="ccard">
            <h2>رابط التوقيع جاهز</h2>
            <p className="fine">{created.propertyLabel} · {formatArabicDate(created.checkIn)} — {formatArabicDate(created.checkOut)}</p>
            <p className="clink">{created.signPath}</p>
            <div className="cacts">
              <button type="button" className="btn" onClick={() => copy(created.signPath)}>نسخ الرابط</button>
              <a className="btn2" href={whatsappShareUrl(signLink, created.guestPrefill.phone)} target="_blank" rel="noreferrer">مشاركة على واتساب</a>
            </div>
          </section>
        )}

        <section className="ccard">
          <h2>العقود</h2>
          {list.length === 0 && <p className="fine">لا توجد عقود بعد.</p>}
          <ul className="clist">
            {list.map((c) => (
              <li key={c.id} className="crow">
                <div>
                  <b>{c.signature?.fullName || c.guestPrefill.name || 'ضيف بدون اسم مسبق'}</b>
                  <p className="fine">{c.propertyLabel}</p>
                  <p className="fine">{formatArabicDate(c.checkIn)} — {formatArabicDate(c.checkOut)} · {toEastern(c.nights)} ليالٍ · {formatMoney(c.rentAmount, c.currency)}</p>
                  <p className="fine">{c.signature?.phone || c.guestPrefill.phone || '—'} · {c.status === 'signed' ? 'موقّع' : 'بانتظار التوقيع'}</p>
                </div>
                {c.idPhotoDataUrl && <img className="cid" src={c.idPhotoDataUrl} alt="صورة البطاقة" />}
                <div className="cacts">
                  <a className="btn2" href={c.signPath}>فتح العقد</a>
                  <button type="button" className="btn2" onClick={() => copy(c.signPath)}>نسخ الرابط</button>
                  <a className="btn2" href={whatsappShareUrl(origin + c.signPath, c.signature?.phone || c.guestPrefill.phone)} target="_blank" rel="noreferrer">واتساب</a>
                  {c.status === 'signed' && (
                    <button type="button" className="btn" onClick={async () => {
                      const host = document.getElementById(`pdf-${c.id}`);
                      if (host) await downloadContractPdf(host, `عقد-${c.id}.pdf`);
                    }}>تحميل العقد الموقّع PDF</button>
                  )}
                </div>
                {c.status === 'signed' && (
                  <div id={`pdf-${c.id}`} className="pdfsrc">
                    <ContractDocument
                      rendered={c.rendered}
                      signatureDataUrl={c.signature?.signatureDataUrl}
                      firstPartySignatureDataUrl={c.firstPartySignatureDataUrl ?? savedSig}
                      propertyPreview={c.propertyImageUrl && c.propertyPageUrl ? { imageUrl: c.propertyImageUrl, pageUrl: c.propertyPageUrl, name: c.propertyLabel, location: c.propertyLabel.includes('MB35-0-104') ? 'المارينا الجديدة، الجونة' : 'أبوتيج مارينا، الجونة' } : null}
                      audit={c.audit}
                      summary={[
                        { label: 'الوحدة', value: c.propertyLabel },
                        { label: 'الوصول', value: formatArabicDate(c.checkIn) },
                        { label: 'المغادرة', value: formatArabicDate(c.checkOut) },
                        { label: 'الليالي', value: toEastern(c.nights) },
                        { label: 'الإيجار', value: formatMoney(c.rentAmount, c.currency) },
                        { label: 'التأمين', value: formatMoney(c.depositAmount, c.currency) },
                      ]}
                    />
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
