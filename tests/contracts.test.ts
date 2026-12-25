import { describe, expect, it } from 'vitest';
import {
  FIRST_PARTY_EMAIL, ANNEXES, DEMO_CONTRACT_TOKEN, DEMO_MB35_TOKEN, EL_GOUNA_RULES_PATH, SHERIHAN_COMPANIONS, SHERIHAN_GUEST_NAME, applySignature, buildContract, publicContractView, renderContract,
} from '../src/core/contracts';
import { MemoryStore } from '../src/core/store';
import { buildSampleProperties } from '../src/data/properties';
import { createApp } from '../server/app';
import { handlePagesApi } from '../server/pagesApi';
import { MemoryContractRepo } from '../src/core/contracts';

const sample = () => buildContract({
  preset: 'g65',
  agreementDate: '2026-05-26',
  checkIn: '2026-06-01',
  checkOut: '2026-06-06',
  adults: 2,
  children: 1,
  petsAllowed: true,
  rentAmount: 60000,
  currency: 'EGP',
  paymentDueDate: '2026-05-26',
  depositAmount: 15000,
  guestName: 'ضيف تجريبي',
  guestPhone: '201000000000',
});

const tinyPng = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const tinyJpg = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=';

describe('rental agreement template', () => {
  it('numbers clauses sequentially from 1 and includes payment terms', () => {
    const r = renderContract(sample());
    expect(r.clauses.map((c) => c.n)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(r.clauses[3].title).toBe('التأمين');
    expect(r.clauses[4].title).toBe('رسوم الإيجار وشروط الدفع');
    const pay = r.clauses[4].bullets?.join('\n') ?? '';
    expect(pay).toContain('Commercial International Bank (CIB)');
    expect(pay).toContain('Perfect Properties Co.');
    expect(pay).toContain('100027300019');
    expect(pay).toContain('EGP (جنيه مصري)');
    expect(pay).toContain('4 Airport Road, Banks Complex, El Kawther, Hurghada');
    expect(pay).toContain('CIBEEGCX019');
    expect(pay).toContain('EG520010001900000100027300019');
    expect(pay).toContain('\u2066100027300019\u2069');
    expect(pay).toContain('\u2066CIBEEGCX019\u2069');
    expect(pay).toContain('\u2066EG520010001900000100027300019\u2069');
    expect(r.clauses.some((c) => c.n === 4)).toBe(true);
  });

  it('keeps the re-let cancellation section and fixes the ordinary windows', () => {
    const cancel = renderContract(sample()).clauses.find((c) => c.title.includes('إلغاء الحجز من الطرف الثاني'))!;
    expect(cancel.subsections?.[0].title).toContain('الإلغاء المشروط بإعادة تأجير الفترة المحجوزة');
    expect(cancel.subsections?.[0].paragraphs[0]).toContain('١٠٪');
    const bullets = cancel.subsections?.[1].bullets ?? [];
    expect(bullets[0]).toBe('خصم ١٥٪ من قيمة العقد في حال الإلغاء قبل أكثر من ١٤ يوماً من تاريخ الوصول.');
    expect(bullets[1]).toBe('خصم ٥٠٪ من قيمة العقد في حال الإلغاء قبل من ١٤ إلى ٧ أيام من تاريخ الوصول.');
    expect(bullets[2]).toBe('خصم ١٠٠٪ من قيمة العقد في حال الإلغاء خلال أقل من ٧ أيام من تاريخ الوصول أو في يوم الوصول نفسه.');
    expect(JSON.stringify(cancel)).not.toContain('قبل ٧ أيام أو أكثر');
  });

  it('uses the official business email and guest WhatsApp as official channels', () => {
    const r = renderContract(sample());
    const law = r.clauses.find((c) => c.n === 9)!;
    expect(law.paragraphs.join('\n')).toContain(FIRST_PARTY_EMAIL);
    expect(law.paragraphs.join('\n')).not.toContain('perfectpropertieselgouna.com');
    expect(law.paragraphs.join('\n')).not.toContain('perfectpropertieselgouna@gmail.com');
    expect(law.paragraphs.join('\n')).toContain('رقم الواتساب / الهاتف');
    expect(r.firstPartyEmail).toBe('Gouny@perfectproperties.net');
  });

  it('lists the two remaining annexes with matching names', () => {
    const r = renderContract(sample());
    expect(r.annexes.map((a) => a.title)).toEqual([...ANNEXES]);
    expect(r.clauses[9].bullets).toEqual([...ANNEXES]);
    expect(r.annexes[1].href).toBe(EL_GOUNA_RULES_PATH);
    const text = JSON.stringify(r);
    expect(text).toContain('ملحق رقم (١): قائمة بأسماء المرافقين للطرف الثاني');
    expect(text).toContain('ملحق رقم (٢): قواعد وسياسات مدينة الجونة');
    expect(text).not.toContain('رسوم الوصول المبكر والمغادرة المتأخرة');
    expect(text).not.toContain('ملحق رقم (٣)');
    expect(text).not.toContain('الملحق رقم (٣)');
    expect(text).toContain('الموضحة بالملحق رقم (٢)');
    expect(r.clauses[2].paragraphs.join('\n')).not.toContain('كما هو موضح بالملحق رقم (٢) بالعقد');
  });

  it('fills Annex 1 with Sherihan companions on existing contracts that have no stored list', () => {
    const live = { ...sample(), guestPrefill: { name: SHERIHAN_GUEST_NAME, phone: '', email: '', nationalId: '28211078800603', address: 'القاهرة' } };
    const r = renderContract(live);
    expect(r.annexes[0].bullets).toEqual([...SHERIHAN_COMPANIONS]);
    const other = renderContract(sample());
    expect(other.annexes[0].bullets ?? []).toEqual([]);
    const custom = renderContract({ ...live, companions: ['مرافق تجريبي'] });
    expect(custom.annexes[0].bullets).toEqual(['مرافق تجريبي']);
  });

  it('fills property, nights, occupancy and money from the booking', () => {
    const c = sample();
    expect(c.nights).toBe(5);
    const r = renderContract(c);
    expect(r.clauses[0].paragraphs[0]).toContain('G65');
    expect(r.clauses[2].bullets?.join(' ')).toContain('٥ ليالٍ');
    expect(r.clauses[4].paragraphs[0]).toContain('٦٠,٠٠٠');
  });
});

describe('signing lock and public payload', () => {
  it('locks a contract after the first signature and hides the ID photo from the guest view', () => {
    const pending = sample();
    const signed = applySignature(pending, {
      fullName: 'عمر ماهر', nationalId: '28908060102217', address: 'المعادي القاهرة',
      phone: '201000000000', email: '', idPhotoDataUrl: tinyJpg, signatureDataUrl: tinyPng, agreed: true,
    }, { ip: '1.2.3.4', userAgent: 'test' }, new Date('2026-05-26T12:00:00Z'));
    expect(signed.status).toBe('signed');
    expect(signed.signature?.ip).toBe('1.2.3.4');
    expect(() => applySignature(signed, {
      fullName: 'آخر', nationalId: '12345', address: 'عنوان آخر', phone: '201000000000',
      idPhotoDataUrl: tinyJpg, signatureDataUrl: tinyPng, agreed: true,
    }, { ip: null, userAgent: null })).toThrow(/already signed/);
    const pub = publicContractView(signed);
    expect(JSON.stringify(pub)).not.toContain(tinyJpg);
    expect(pub.signature?.signatureDataUrl).toBe(tinyPng);
  });
});

describe('contract API', () => {
  const app = () => createApp(new MemoryStore(buildSampleProperties('2026-12-19')), { contractRepo: new MemoryContractRepo() });

  it('lets admin create a contract and a guest sign it once', async () => {
    const a = app();
    const login = await a.request('/api/admin/contracts/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ passcode: 'perfect-dev' }) });
    expect(login.status).toBe(200);
    const { token } = await login.json() as { token: string };

    const created = await a.request('/api/admin/contracts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        preset: 'mb1-2-102', checkIn: '2026-07-01', checkOut: '2026-07-04', adults: 2, children: 0,
        rentAmount: 24000, currency: 'EUR', paymentDueDate: '2026-06-20', depositAmount: 400, guestPhone: '201111111111',
      }),
    });
    expect(created.status).toBe(201);
    const row = await created.json() as { token: string; nights: number; signPath: string };
    expect(row.nights).toBe(3);
    expect(row.signPath).toMatch(/^\/contract\//);

    const view = await a.request(`/api/contracts/sign/${row.token}`);
    expect(view.status).toBe(200);
    const pub = await view.json() as { status: string; rendered: { clauses: { n: number }[] } };
    expect(pub.status).toBe('pending');
    expect(pub.rendered.clauses.map((c) => c.n)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);

    const signed = await a.request(`/api/contracts/sign/${row.token}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'سارة أحمد علي', nationalId: 'A1234567', address: 'القاهرة مصر', phone: '201111111111',
        idPhotoDataUrl: tinyJpg, signatureDataUrl: tinyPng, agreed: true,
      }),
    });
    expect(signed.status).toBe(200);
    const again = await a.request(`/api/contracts/sign/${row.token}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'سارة أحمد علي', nationalId: 'A1234567', address: 'القاهرة مصر', phone: '201111111111',
        idPhotoDataUrl: tinyJpg, signatureDataUrl: tinyPng, agreed: true,
      }),
    });
    expect(again.status).toBe(409);
  });

  it('rejects admin list without the passcode', async () => {
    const a = app();
    const r = await a.request('/api/admin/contracts');
    expect(r.status).toBe(401);
  });

  it('seeds the unsigned penthouse demo contract at a stable token', async () => {
    const a = app();
    const view = await a.request(`/api/contracts/sign/${DEMO_CONTRACT_TOKEN}`);
    expect(view.status).toBe(200);
    const pub = await view.json() as {
      status: string; propertyAddress: string; checkIn: string; checkOut: string; nights: number;
      adults: number; children: number; petsAllowed: boolean; rentAmount: number; depositAmount: number;
      agreementDate: string; paymentDueDate: string;
    };
    expect(pub.status).toBe('pending');
    expect(pub.propertyAddress).toContain('MB1-2-102');
    expect(pub.propertyAddress).toContain('أبوتيج مارينا');
    expect(pub.agreementDate).toBe('2026-12-25');
    expect(pub.checkIn).toBe('2027-01-03');
    expect(pub.checkOut).toBe('2027-01-06');
    expect(pub.nights).toBe(3);
    expect(pub.adults).toBe(2);
    expect(pub.children).toBe(3);
    expect(pub.petsAllowed).toBe(false);
    expect(pub.rentAmount).toBe(21000);
    expect(pub.depositAmount).toBe(10000);
    expect(pub.paymentDueDate).toBe('2026-12-25');
    expect((pub as { guestPrefill?: { name: string; address?: string; nationalId?: string; phone: string } }).guestPrefill).toEqual({
      name: 'شيريهان أحمد فؤاد دسوقي',
      phone: '',
      email: '',
      nationalId: '28211078800603',
      address: '22 شارع الشهيد محمد قناية، قسم النزهة، القاهرة',
    });
    expect((pub as { rendered?: { secondParty: string } }).rendered?.secondParty).toContain('شيريهان أحمد فؤاد دسوقي');
    expect((pub as { rendered?: { annexes: { bullets?: string[]; href?: string }[] } }).rendered?.annexes[0].bullets).toEqual([
      'حارس مسند محمود الدرة',
      'نور حارس مسند محمود الدرة',
      'زيد حارس مسند محمود الدرة',
      'جميلة حارس مسند محمود الدرة',
    ]);
    expect((pub as { rendered?: { annexes: { href?: string }[] } }).rendered?.annexes[1].href).toBe('/el-gouna-rules');
    expect((pub as { rendered?: { secondParty: string } }).rendered?.secondParty).toContain('28211078800603');
    expect((pub as { rendered?: { secondParty: string } }).rendered?.secondParty).toContain('________________');
  });

  it('seeds the second unsigned demo contract for MB35-0-104', async () => {
    const a = app();
    const view = await a.request(`/api/contracts/sign/${DEMO_MB35_TOKEN}`);
    expect(view.status).toBe(200);
    const pub = await view.json() as {
      status: string; propertyLabel: string; propertyAddress: string; checkIn: string; checkOut: string; nights: number;
      adults: number; children: number; rentAmount: number; depositAmount: number; currency: string;
      guestPrefill: { name: string; phone: string; nationalId?: string; address?: string };
      rendered: { secondParty: string; firstPartyEmail: string; clauses: { n: number; bullets?: string[] }[] };
      signature: null;
    };
    expect(pub.status).toBe('pending');
    expect(pub.propertyLabel).toBe('MB35-0-104 — المارينا الجديدة، الجونة');
    expect(pub.propertyAddress).toBe('شقة رقم MB35-0-104، المارينا الجديدة، الجونة، محافظة البحر الأحمر، جمهورية مصر العربية');
    expect(pub.checkIn).toBe('2027-01-06');
    expect(pub.checkOut).toBe('2027-01-09');
    expect(pub.nights).toBe(3);
    expect(pub.adults).toBe(2);
    expect(pub.children).toBe(3);
    expect(pub.rentAmount).toBe(21000);
    expect(pub.depositAmount).toBe(10000);
    expect(pub.currency).toBe('EGP');
    expect(pub.guestPrefill.name).toBe('شيريهان أحمد فؤاد دسوقي');
    expect(pub.guestPrefill.address).toBe('22 شارع الشهيد محمد قناية، قسم النزهة، القاهرة');
    expect(pub.guestPrefill.nationalId).toBe('28211078800603');
    expect(pub.guestPrefill.phone).toBe('');
    expect(pub.signature).toBeNull();
    expect(pub.rendered.firstPartyEmail).toBe(FIRST_PARTY_EMAIL);
    expect(pub.rendered.secondParty).toContain('شيريهان أحمد فؤاد دسوقي');
    expect(pub.rendered.clauses.find((c) => c.n === 5)?.bullets?.join('\n')).toContain('EG520010001900000100027300019');
    expect((pub as { propertyImageUrl?: string }).propertyImageUrl).toBe('/assets/mb35-0-104-hero.jpg');
    expect((pub as { propertyPageUrl?: string }).propertyPageUrl).toBe('https://perfectproperties.net/stay/g31803580');
  });

  it('attaches the MB35 hero photo when admin creates an mb35-0-104 contract', async () => {
    const a = app();
    const login = await a.request('/api/admin/contracts/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ passcode: 'perfect-dev' }) });
    const { token } = await login.json() as { token: string };
    const created = await a.request('/api/admin/contracts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        preset: 'mb35-0-104', checkIn: '2027-01-06', checkOut: '2027-01-09', adults: 2, children: 3,
        rentAmount: 21000, currency: 'EGP', paymentDueDate: '2026-12-25', depositAmount: 10000,
      }),
    });
    expect(created.status).toBe(201);
    const row = await created.json() as { propertyLabel: string; propertyImageUrl: string; propertyPageUrl: string; signPath: string };
    expect(row.propertyLabel).toBe('MB35-0-104 — المارينا الجديدة، الجونة');
    expect(row.propertyImageUrl).toBe('/assets/mb35-0-104-hero.jpg');
    expect(row.propertyPageUrl).toBe('https://perfectproperties.net/stay/g31803580');
  });

  it('fills national ID and address from guest prefill on older rows that omit those fields', () => {
    const c = sample();
    const legacy = { ...c, guestPrefill: { name: 'ضيف قديم', phone: '', email: '' } };
    const rendered = renderContract(legacy);
    expect(rendered.secondParty).toContain('ضيف قديم');
    expect(rendered.secondParty).toContain('________________');
  });

  it('serves the demo contract as JSON through the Pages API handler without D1', async () => {
    const res = await handlePagesApi(new Request('https://preview.example/api/contracts/sign/demo-mb1-2-102'), {});
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type') ?? '').toContain('application/json');
    const body = await res.json() as { status: string; nights: number; rentAmount: number; propertyAddress: string };
    expect(body.status).toBe('pending');
    expect(body.nights).toBe(3);
    expect(body.rentAmount).toBe(21000);
    expect(body.propertyAddress).toContain('MB1-2-102');
    expect((body as { propertyImageUrl?: string }).propertyImageUrl).toBe('/img/mb1-2-102.jpg');
    expect((body as { propertyPageUrl?: string }).propertyPageUrl).toBe('https://perfectproperties.net/stay/mb1-2-102');
    const login = await handlePagesApi(new Request('https://preview.example/api/admin/contracts/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ passcode: 'perfect-dev' }),
    }), { STORE: 'd1' });
    expect(login.status).toBe(200);
    const tiny = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
    const saved = await handlePagesApi(new Request('https://preview.example/api/admin/contracts/signature', {
      method: 'PUT', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer perfect-dev' }, body: JSON.stringify({ signatureDataUrl: tiny }),
    }), {});
    expect(saved.status).toBe(200);
    const again = await handlePagesApi(new Request('https://preview.example/api/contracts/sign/demo-mb1-2-102'), {});
    const signedView = await again.json() as { firstPartySignatureDataUrl: string | null };
    expect(signedView.firstPartySignatureDataUrl).toBe(tiny);
  });
});
