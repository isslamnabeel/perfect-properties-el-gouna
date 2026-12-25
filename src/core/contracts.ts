/**
 * Arabic short-term rental agreements. Framework-free: admin create, guest sign, and the
 * rendered contract text all share this module so the PDF matches the May 2026 master
 * (with the four approved legal fixes).
 */
import { cairoToday, isISODate, nightsBetween } from './dates';
import type { ISODate } from './types';

export const FIRST_PARTY_EMAIL = 'Gouny@perfectproperties.net';

/** Official company account shown on every rental agreement, including the signed PDF. */
export const COMPANY_BANK = {
  bankName: 'Commercial International Bank (CIB)',
  beneficiary: 'Perfect Properties Co.',
  accountNumber: '100027300019',
  currency: 'EGP (جنيه مصري)',
  bankAddress: '4 Airport Road, Banks Complex, El Kawther, Hurghada',
  swift: 'CIBEEGCX019',
  iban: 'EG520010001900000100027300019',
} as const;

/** Keep Latin account numbers and codes in left-to-right order inside Arabic clauses. */
export function ltrIsolate(value: string) {
  return `\u2066${value}\u2069`;
}

export const COMPANY_BANK_BULLETS = [
  `اسم البنك: ${ltrIsolate(COMPANY_BANK.bankName)}`,
  `اسم المستفيد: ${ltrIsolate(COMPANY_BANK.beneficiary)}`,
  `رقم الحساب: ${ltrIsolate(COMPANY_BANK.accountNumber)}`,
  `العملة: ${COMPANY_BANK.currency}`,
  `عنوان البنك: ${ltrIsolate(COMPANY_BANK.bankAddress)}`,
  `رمز السويفت (SWIFT): ${ltrIsolate(COMPANY_BANK.swift)}`,
  `رقم الـ IBAN: ${ltrIsolate(COMPANY_BANK.iban)}`,
] as const;
export const CONTRACT_CURRENCIES = ['EGP', 'EUR', 'USD'] as const;
export type ContractCurrency = (typeof CONTRACT_CURRENCIES)[number];
export type ContractStatus = 'pending' | 'signed';
export type PropertyPresetId = 'mb1-2-102' | 'mb35-0-104' | 'g65' | 'custom';

export const PROPERTY_PRESETS: Record<Exclude<PropertyPresetId, 'custom'>, { id: PropertyPresetId; label: string; address: string; imageUrl?: string; pageUrl?: string; location?: string }> = {
  'mb1-2-102': {
    id: 'mb1-2-102',
    label: 'MB1-2-102 — أبوتيج مارينا، الجونة',
    address: 'MB1-2-102، أبوتيج مارينا، الجونة، محافظة البحر الأحمر',
    imageUrl: '/img/mb1-2-102.jpg',
    pageUrl: 'https://perfectproperties.net/stay/mb1-2-102',
    location: 'أبوتيج مارينا، الجونة',
  },
  'mb35-0-104': {
    id: 'mb35-0-104',
    label: 'MB35-0-104 — المارينا الجديدة، الجونة',
    address: 'شقة رقم MB35-0-104، المارينا الجديدة، الجونة، محافظة البحر الأحمر، جمهورية مصر العربية',
    imageUrl: '/assets/mb35-0-104-hero.jpg',
    pageUrl: 'https://perfectproperties.net/stay/g31803580',
    location: 'المارينا الجديدة، الجونة',
  },
  g65: {
    id: 'g65',
    label: 'فيلا G65 — سابينا / الجولف، الجونة',
    address: 'فيلا رقم G65 سابينا، الجونة، الغردقة، محافظة البحر الأحمر، جمهورية مصر العربية.',
  },
};

export const ANNEXES = [
  'ملحق رقم (١): قائمة بأسماء المرافقين للطرف الثاني',
  'ملحق رقم (٢): قواعد وسياسات مدينة الجونة',
] as const;

/** Live Sherihan contracts have no stored companions yet; render these four names until the row is updated. */
export const SHERIHAN_GUEST_NAME = 'شيريهان أحمد فؤاد دسوقي';
export const SHERIHAN_COMPANIONS = [
  'حارس مسند محمود الدرة',
  'نور حارس مسند محمود الدرة',
  'زيد حارس مسند محمود الدرة',
  'جميلة حارس مسند محمود الدرة',
] as const;

/** Public rules page linked from Annex 2 of every rental contract. */
export const EL_GOUNA_RULES_PATH = '/el-gouna-rules';

export function normalizeCompanions(list?: unknown): string[] {
  if (!Array.isArray(list)) return [];
  return list.map((x) => String(x ?? '').trim()).filter(Boolean);
}

/** Companions shown in Annex 1. Sherihan's existing live contracts fall back to the four named guests. */
export function contractCompanions(c: Pick<RentalContract, 'companions' | 'guestPrefill' | 'signature'>): string[] {
  if (Array.isArray(c.companions)) return normalizeCompanions(c.companions);
  const name = (c.signature?.fullName || normalizeGuestPrefill(c.guestPrefill).name).trim();
  return name === SHERIHAN_GUEST_NAME ? [...SHERIHAN_COMPANIONS] : [];
}

export interface ContractGuestPrefill {
  name: string;
  phone: string;
  email: string;
  nationalId?: string;
  address?: string;
}

export interface ContractSignature {
  fullName: string;
  nationalId: string;
  address: string;
  phone: string;
  email: string;
  idPhotoDataUrl: string;
  signatureDataUrl: string;
  agreed: true;
  signedAt: string;
  signedAtCairo: string;
  ip: string | null;
  userAgent: string | null;
}

export interface RentalContract {
  id: string;
  token: string;
  status: ContractStatus;
  createdAt: string;
  updatedAt: string;
  agreementDate: ISODate;
  preset: PropertyPresetId;
  propertyLabel: string;
  propertyAddress: string;
  checkIn: ISODate;
  checkOut: ISODate;
  nights: number;
  adults: number;
  children: number;
  petsAllowed: boolean;
  rentAmount: number;
  currency: ContractCurrency;
  paymentDueDate: ISODate;
  depositAmount: number;
  propertyImageUrl: string | null;
  propertyPageUrl: string | null;
  guestPrefill: ContractGuestPrefill;
  /** Accompanying guests listed in Annex 1. */
  companions?: string[];
  signature: ContractSignature | null;
}

export interface CreateContractInput {
  preset?: PropertyPresetId;
  propertyLabel?: string;
  propertyAddress?: string;
  agreementDate?: string;
  checkIn: string;
  checkOut: string;
  adults: number;
  children?: number;
  petsAllowed?: boolean;
  rentAmount: number;
  currency?: ContractCurrency;
  paymentDueDate: string;
  depositAmount: number;
  guestName?: string;
  guestPhone?: string;
  guestEmail?: string;
  guestNationalId?: string;
  guestAddress?: string;
  companions?: string[];
  propertyImageUrl?: string;
  propertyPageUrl?: string;
}

export interface SignContractInput {
  fullName: string;
  nationalId: string;
  address: string;
  phone: string;
  email?: string;
  idPhotoDataUrl: string;
  signatureDataUrl: string;
  agreed: boolean;
}

export interface ContractRepo {
  list(): Promise<RentalContract[]>;
  getById(id: string): Promise<RentalContract | null>;
  getByToken(token: string): Promise<RentalContract | null>;
  save(c: RentalContract): Promise<void>;
}

export interface ContractSettingsRepo {
  getFirstPartySignature(): Promise<string | null>;
  saveFirstPartySignature(dataUrl: string): Promise<void>;
}

export class MemoryContractSettingsRepo implements ContractSettingsRepo {
  protected signature: string | null = null;
  async getFirstPartySignature() { return this.signature; }
  async saveFirstPartySignature(dataUrl: string) { this.signature = dataUrl; }
}

export function assertSignaturePng(dataUrl: string) {
  if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/') || dataUrl.length < 32 || dataUrl.length > 1_200_000) {
    throw new ContractError('invalid', 'Signature image is required');
  }
}

export class MemoryContractRepo implements ContractRepo {
  protected items = new Map<string, RentalContract>();
  async list() {
    return [...this.items.values()].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  }
  async getById(id: string) { return this.items.get(id) ?? null; }
  async getByToken(token: string) {
    for (const c of this.items.values()) if (c.token === token) return c;
    return null;
  }
  async save(c: RentalContract) { this.items.set(c.id, c); }
  /** Used by the Node file snapshot adapter. */
  snapshot() { return [...this.items.values()]; }
}

export class ContractError extends Error {
  constructor(public code: 'not_found' | 'invalid' | 'locked' | 'unauthorized', message: string) {
    super(message);
  }
}

const EASTERN = '٠١٢٣٤٥٦٧٨٩';
const AR_MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const ONES = ['', 'واحد', 'اثنان', 'ثلاثة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'ثمانية', 'تسعة'];
const TENS = ['', 'عشرة', 'عشرون', 'ثلاثون', 'أربعون', 'خمسون', 'ستون', 'سبعون', 'ثمانون', 'تسعون'];
const TEENS = ['عشرة', 'أحد عشر', 'اثنا عشر', 'ثلاثة عشر', 'أربعة عشر', 'خمسة عشر', 'ستة عشر', 'سبعة عشر', 'ثمانية عشر', 'تسعة عشر'];
const HUNDREDS = ['', 'مائة', 'مائتان', 'ثلاثمائة', 'أربعمائة', 'خمسمائة', 'ستمائة', 'سبعمائة', 'ثمانمائة', 'تسعمائة'];

export const toEastern = (v: string | number) => String(v).replace(/\d/g, (d) => EASTERN[Number(d)]);

export function formatArabicDate(iso: ISODate): string {
  const [y, m, d] = iso.split('-').map(Number);
  return `${toEastern(d)} ${AR_MONTHS[m - 1]} سنة ${toEastern(y)}`;
}

export function formatSlashDate(iso: ISODate): string {
  const [y, m, d] = iso.split('-');
  return `${toEastern(y)}/${toEastern(Number(m))}/${toEastern(Number(d))}`;
}

export function formatMoney(amount: number, currency: ContractCurrency): string {
  const n = toEastern(Math.round(amount).toLocaleString('en-US'));
  if (currency === 'EUR') return `${n} يورو`;
  if (currency === 'USD') return `${n} دولار أمريكي`;
  return `${n} جنيه مصري`;
}

function underThousand(n: number): string {
  if (n <= 0) return '';
  if (n < 10) return ONES[n];
  if (n < 20) return TEENS[n - 10];
  if (n < 100) {
    const t = Math.floor(n / 10), o = n % 10;
    return o ? `${ONES[o]} و${TENS[t]}` : TENS[t];
  }
  const h = Math.floor(n / 100), rest = n % 100;
  return rest ? `${HUNDREDS[h]} و${underThousand(rest)}` : HUNDREDS[h];
}

/** Integer amount in Arabic words, used on the deposit and rent lines. */
export function arabicAmountWords(amount: number, currency: ContractCurrency): string {
  const n = Math.round(amount);
  if (n === 0) return currency === 'EGP' ? 'صفر جنيه مصري' : currency === 'EUR' ? 'صفر يورو' : 'صفر دولار أمريكي';
  const millions = Math.floor(n / 1_000_000);
  const thousands = Math.floor((n % 1_000_000) / 1000);
  const rest = n % 1000;
  const parts: string[] = [];
  if (millions === 1) parts.push('مليون');
  else if (millions === 2) parts.push('مليونان');
  else if (millions > 2) parts.push(`${underThousand(millions)} ملايين`);
  if (thousands === 1) parts.push('ألف');
  else if (thousands === 2) parts.push('ألفان');
  else if (thousands >= 3 && thousands <= 10) parts.push(`${underThousand(thousands)} آلاف`);
  else if (thousands > 10) parts.push(`${underThousand(thousands)} ألف`);
  if (rest) parts.push(underThousand(rest));
  const unit = currency === 'EUR' ? 'يورو' : currency === 'USD' ? 'دولار أمريكي' : 'جنيه مصري';
  return `${parts.join(' و')} ${unit}`;
}

export function nightsLabel(n: number): string {
  if (n === 1) return 'ليلة واحدة';
  if (n === 2) return 'ليلتان';
  if (n >= 3 && n <= 10) return `${toEastern(n)} ليالٍ`;
  return `${toEastern(n)} ليلة`;
}

export function cairoStamp(now: Date = new Date()): { iso: string; cairo: string } {
  const iso = now.toISOString();
  const cairo = new Intl.DateTimeFormat('ar-EG', {
    timeZone: 'Africa/Cairo',
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
  }).format(now);
  return { iso, cairo: `${cairo} (توقيت القاهرة)` };
}

const emailOk = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
const phoneOk = (s: string) => s.replace(/\D/g, '').length >= 8;
const dataUrlOk = (s: string, kind: 'image') =>
  typeof s === 'string' && s.startsWith(`data:${kind}/`) && s.length > 32 && s.length < 1_200_000;

function newId(prefix: string) {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return prefix + [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function resolveProperty(input: CreateContractInput): { preset: PropertyPresetId; label: string; address: string } {
  const preset = input.preset ?? 'custom';
  if (preset === 'mb1-2-102' || preset === 'mb35-0-104' || preset === 'g65') {
    const p = PROPERTY_PRESETS[preset];
    return { preset, label: p.label, address: input.propertyAddress?.trim() || p.address };
  }
  const label = (input.propertyLabel ?? '').trim();
  const address = (input.propertyAddress ?? '').trim();
  if (!label || !address) throw new ContractError('invalid', 'Custom unit needs a name and address');
  return { preset: 'custom', label, address };
}

/** Fixed sample signing token so Islam can open a ready penthouse contract on his phone. */
export const DEMO_CONTRACT_TOKEN = 'demo-mb1-2-102';
export const DEMO_CONTRACT_ID = 'CTR-DEMO-MB1-2-102';
export const DEMO_MB35_TOKEN = 'demo-mb35-0-104';
export const DEMO_MB35_ID = 'CTR-DEMO-MB35-0-104';
export const CONTRACT_HUB_PATH = '/contract';
export const DEMO_SIGN_PATH = `/contract/${DEMO_CONTRACT_TOKEN}`;
export const DEMO_MB35_SIGN_PATH = `/contract/${DEMO_MB35_TOKEN}`;

const DEMO_TENANT = {
  guestName: 'شيريهان أحمد فؤاد دسوقي',
  guestAddress: '22 شارع الشهيد محمد قناية، قسم النزهة، القاهرة',
  guestNationalId: '28211078800603',
  guestPhone: '',
} as const;

export function normalizeGuestPrefill(prefill?: Partial<ContractGuestPrefill> | null): ContractGuestPrefill {
  return {
    name: prefill?.name ?? '',
    phone: prefill?.phone ?? '',
    email: prefill?.email ?? '',
    nationalId: prefill?.nationalId ?? '',
    address: prefill?.address ?? '',
  };
}

function stampDemo(created: RentalContract, id: string, token: string): RentalContract {
  return { ...created, id, token, status: 'pending', signature: null, guestPrefill: normalizeGuestPrefill(created.guestPrefill) };
}

export function buildDemoContract(now: Date = new Date()): RentalContract {
  const created = buildContract({
    preset: 'mb1-2-102',
    propertyAddress: PROPERTY_PRESETS['mb1-2-102'].address,
    agreementDate: '2026-12-25',
    checkIn: '2027-01-03',
    checkOut: '2027-01-06',
    adults: 2,
    children: 3,
    petsAllowed: false,
    rentAmount: 21000,
    currency: 'EGP',
    paymentDueDate: '2026-12-25',
    depositAmount: 10000,
    ...DEMO_TENANT,
  }, now);
  return stampDemo(created, DEMO_CONTRACT_ID, DEMO_CONTRACT_TOKEN);
}

export function buildDemoMb35Contract(now: Date = new Date()): RentalContract {
  const created = buildContract({
    preset: 'mb35-0-104',
    propertyAddress: PROPERTY_PRESETS['mb35-0-104'].address,
    agreementDate: '2026-12-25',
    checkIn: '2027-01-06',
    checkOut: '2027-01-09',
    adults: 2,
    children: 3,
    petsAllowed: false,
    rentAmount: 21000,
    currency: 'EGP',
    paymentDueDate: '2026-12-25',
    depositAmount: 10000,
    ...DEMO_TENANT,
  }, now);
  return stampDemo(created, DEMO_MB35_ID, DEMO_MB35_TOKEN);
}

function demoNeedsRefresh(existing: RentalContract, seed: RentalContract) {
  if (existing.status !== 'pending' || existing.signature) return false;
  const prefill = normalizeGuestPrefill(existing.guestPrefill);
  return prefill.name !== seed.guestPrefill.name
    || prefill.address !== seed.guestPrefill.address
    || prefill.nationalId !== seed.guestPrefill.nationalId
    || prefill.phone !== ''
    || existing.checkIn !== seed.checkIn
    || existing.checkOut !== seed.checkOut
    || existing.propertyLabel !== seed.propertyLabel
    || existing.propertyAddress !== seed.propertyAddress
    || existing.preset !== seed.preset
    || existing.propertyImageUrl !== seed.propertyImageUrl
    || existing.propertyPageUrl !== seed.propertyPageUrl;
}

async function ensureOneDemo(repo: ContractRepo, seed: RentalContract, reset: boolean) {
  const existing = await repo.getByToken(seed.token);
  if (!existing || reset || demoNeedsRefresh(existing, seed)) {
    await repo.save({ ...seed, createdAt: existing?.createdAt ?? seed.createdAt });
  }
  return (await repo.getByToken(seed.token))!;
}

/** Insert the unsigned samples, or reset them so the demo links can be signed again. */
export async function ensureDemoContract(repo: ContractRepo, opts: { reset?: boolean } = {}) {
  const reset = !!opts.reset;
  await ensureOneDemo(repo, buildDemoContract(), reset);
  await ensureOneDemo(repo, buildDemoMb35Contract(), reset);
  return (await repo.getByToken(DEMO_CONTRACT_TOKEN))!;
}

export function buildContract(input: CreateContractInput, now: Date = new Date()): RentalContract {
  const property = resolveProperty(input);
  const agreementDate = input.agreementDate && isISODate(input.agreementDate) ? input.agreementDate : cairoToday(now);
  if (!isISODate(input.checkIn) || !isISODate(input.checkOut) || input.checkOut <= input.checkIn) {
    throw new ContractError('invalid', 'Check-out must be after check-in');
  }
  if (!isISODate(input.paymentDueDate)) throw new ContractError('invalid', 'Payment due date is required');
  const adults = Math.round(Number(input.adults));
  const children = Math.round(Number(input.children ?? 0));
  if (!(adults >= 1 && adults <= 20)) throw new ContractError('invalid', 'Adults must be between 1 and 20');
  if (!(children >= 0 && children <= 20)) throw new ContractError('invalid', 'Children must be between 0 and 20');
  const rentAmount = Math.round(Number(input.rentAmount));
  const depositAmount = Math.round(Number(input.depositAmount));
  if (!(rentAmount > 0)) throw new ContractError('invalid', 'Rental amount must be greater than 0');
  if (!(depositAmount >= 0)) throw new ContractError('invalid', 'Deposit cannot be negative');
  const currency = CONTRACT_CURRENCIES.includes(input.currency as ContractCurrency) ? (input.currency as ContractCurrency) : 'EGP';
  const guestEmail = (input.guestEmail ?? '').trim();
  if (guestEmail && !emailOk(guestEmail)) throw new ContractError('invalid', 'Guest email is invalid');
  const createdAt = now.toISOString();
  return {
    id: newId('CTR'),
    token: newId(''),
    status: 'pending',
    createdAt,
    updatedAt: createdAt,
    agreementDate,
    preset: property.preset,
    propertyLabel: property.label,
    propertyAddress: property.address,
    checkIn: input.checkIn,
    checkOut: input.checkOut,
    nights: nightsBetween(input.checkIn, input.checkOut),
    adults,
    children,
    petsAllowed: !!input.petsAllowed,
    rentAmount,
    currency,
    paymentDueDate: input.paymentDueDate,
    depositAmount,
    propertyImageUrl: (input.propertyImageUrl ?? (property.preset !== 'custom' ? PROPERTY_PRESETS[property.preset].imageUrl : '') ?? '').trim() || null,
    propertyPageUrl: (input.propertyPageUrl ?? (property.preset !== 'custom' ? PROPERTY_PRESETS[property.preset].pageUrl : '') ?? '').trim() || null,
    guestPrefill: normalizeGuestPrefill({
      name: (input.guestName ?? '').trim(),
      phone: (input.guestPhone ?? '').trim(),
      email: guestEmail,
      nationalId: (input.guestNationalId ?? '').trim(),
      address: (input.guestAddress ?? '').trim(),
    }),
    ...(normalizeCompanions(input.companions).length ? { companions: normalizeCompanions(input.companions) } : {}),
    signature: null,
  };
}

export function applySignature(contract: RentalContract, input: SignContractInput, meta: { ip: string | null; userAgent: string | null }, now: Date = new Date()): RentalContract {
  if (contract.status === 'signed' || contract.signature) throw new ContractError('locked', 'This contract is already signed');
  const fullName = input.fullName?.trim() ?? '';
  const nationalId = input.nationalId?.trim() ?? '';
  const address = input.address?.trim() ?? '';
  const phone = input.phone?.trim() ?? '';
  const email = (input.email ?? '').trim();
  if (fullName.length < 3) throw new ContractError('invalid', 'Full name is required');
  if (nationalId.length < 5) throw new ContractError('invalid', 'National ID or passport number is required');
  if (address.length < 4) throw new ContractError('invalid', 'Address is required');
  if (!phoneOk(phone)) throw new ContractError('invalid', 'WhatsApp / phone number is required');
  if (email && !emailOk(email)) throw new ContractError('invalid', 'Email is invalid');
  if (!input.agreed) throw new ContractError('invalid', 'The guest must agree to the contract');
  if (!dataUrlOk(input.idPhotoDataUrl, 'image')) throw new ContractError('invalid', 'ID photo is required');
  if (!dataUrlOk(input.signatureDataUrl, 'image')) throw new ContractError('invalid', 'Signature is required');
  const stamp = cairoStamp(now);
  return {
    ...contract,
    status: 'signed',
    updatedAt: stamp.iso,
    signature: {
      fullName, nationalId, address, phone, email,
      idPhotoDataUrl: input.idPhotoDataUrl,
      signatureDataUrl: input.signatureDataUrl,
      agreed: true,
      signedAt: stamp.iso,
      signedAtCairo: stamp.cairo,
      ip: meta.ip,
      userAgent: meta.userAgent,
    },
  };
}

export interface ContractClause {
  n: number;
  title: string;
  paragraphs: string[];
  bullets?: string[];
  closing?: string[];
  subsections?: { title: string; paragraphs: string[]; bullets?: string[] }[];
}

export interface RenderedAnnex {
  title: string;
  href?: string;
  paragraphs: string[];
  bullets?: string[];
  subsections?: { title: string; paragraphs: string[]; bullets?: string[] }[];
}

export interface RenderedContract {
  dateLine: string;
  title: string;
  preambleTitle: string;
  firstParty: string;
  secondParty: string;
  whereas: string;
  clauses: ContractClause[];
  annexes: RenderedAnnex[];
  firstPartyEmail: string;
  guestPhone: string;
  guestEmail: string;
  signName: string;
  signDate: string;
}

const blank = '________________';

export function renderContract(c: RentalContract): RenderedContract {
  const g = c.signature;
  const prefill = normalizeGuestPrefill(c.guestPrefill);
  const name = g?.fullName || prefill.name || blank;
  const nid = g?.nationalId || prefill.nationalId || blank;
  const address = g?.address || prefill.address || blank;
  const phone = g?.phone || prefill.phone || blank;
  const email = g?.email || prefill.email || '';
  const pets = c.petsAllowed ? 'مسموح باصطحاب حيوان أليف.' : 'غير مسموح باصطحاب حيوان أليف.';
  const rent = formatMoney(c.rentAmount, c.currency);
  const deposit = formatMoney(c.depositAmount, c.currency);
  const depositWords = arabicAmountWords(c.depositAmount, c.currency);
  const companions = contractCompanions(c);

  return {
    dateLine: `تاريخ ${formatSlashDate(c.agreementDate)}`,
    title: 'عقد إيجار مؤقت قصير الأجل',
    preambleTitle: 'تمهيد',
    firstParty: 'أولاً: شركة برفكت بروبيرتيز للاستثمار والتسويق العقاري، المسجلة بموجب قوانين جمهورية مصر العربية تحت السجل التجاري رقم (33061)، والكائن مقرها المسجل في شارع محمد سعيد، مبنى رقم ٢٢٥، حي الكوثر، الغردقة، مصر، ويمثلها السيد/ إسلام نبيل محمود أحمد وشريكه، بصفتهما يتمتعان بكافة الصلاحيات اللازمة كرئيس تنفيذي، ويشار إليها فيما بعد بـ «الطرف الأول».',
    secondParty: `ثانياً: السيد/ة ${name}، مقيم في ${address}، يحمل رقم قومي أو جواز سفر ${nid}، ورقم الواتساب / الهاتف ${phone}${email ? `، والبريد الإلكتروني ${email}` : ''}، ويشار إليه فيما بعد بـ «الطرف الثاني».`,
    whereas: 'حيث أن الطرف الأول لديه عقار كما هو مفصل أدناه، وحيث أن الطرف الثاني قد رغب في استئجار العقار لمدة مؤقتة، وبناء عليه وافق الطرف الأول على تأجير العقار للطرف الثاني الذي يقبل بالنصوص المذكورة أدناه، وأقر الطرفان بأهليتهما للتعاقد واتفقا على ما يلي:',
    clauses: [
      {
        n: 1, title: 'تفاصيل وخصائص العقار',
        paragraphs: [
          `يقع العقار: ${c.propertyAddress}`,
          'العقار المستأجر مجهز ومفروش بالكامل بالمفروشات التالية (قائمة بمحتويات العقار متوفرة عند ميعاد الوصول).',
          'يحق للطرف الثاني استخدام كل الآتي خلال فترة التعاقد:',
        ],
        bullets: [
          'الأجهزة / الأثاث / المرافق.',
          'بياضات السرير والحمام ومزودة بالمناشف.',
          'يستلم الطرف الثاني مفاتيح العقار طوال فترة الإيجار من ممثل أو مندوب الطرف الأول.',
        ],
        closing: [
          'يلتزم الطرف الأول بتقديم خدمات النظافة والصيانة ومتابعتها خلال فترة التأجير.',
          'في نهاية فترة الإيجار، يجب على الطرف الثاني إعادة المفاتيح إلى الطرف الأول.',
          'ويجب على الطرف الثاني السماح للطرف الأول بالدخول إلى العقار لغرض الإصلاح والمتابعة، ويجب على الطرف الأول ممارسة حق الوصول بطريقة مقبولة.',
        ],
      },
      {
        n: 2, title: 'الإشغال',
        paragraphs: [],
        bullets: [
          `عدد البالغين: ${toEastern(c.adults)}`,
          `عدد الأطفال: ${toEastern(c.children)}`,
          pets,
        ],
        closing: [
          'إجمالي العدد المتفق عليه هو إجمالي عدد الضيوف، شاملاً البالغين والأطفال والخادمات.',
          'يجب على الطرف الثاني إخطار الطرف الأول في حال تعديل أو تغيير عدد النزلاء وإرسال صورة من الرقم القومي الخاص بهم.',
          'إذا تأكد الطرف الأول من انتهاك هذه السياسة باصطحاب مرافقين آخرين عن العدد المذكور أعلاه، يحق للطرف الأول إنهاء التعاقد وإخلاء العقار بدون سابق إنذار.',
        ],
      },
      {
        n: 3, title: 'مدة الحجز',
        paragraphs: [
          'سيكون مكان الإقامة جاهزاً للإقامة في موعد لا يسبق الساعة ٣ مساءً في يوم تسجيل الوصول، ويجب إخلاؤه في موعد لا يتجاوز الساعة ١١ صباحاً في يوم تسجيل المغادرة.',
          'يتم تحصيل رسوم إضافية في حالة الوصول المبكر أو التأخير في ميعاد المغادرة.',
          'في حالة الاستثناءات، يمكن للطرف الأول السماح للطرف الثاني بساعتين قبل وقت الوصول أو بعد وقت المغادرة المتفق عليهما إن أمكن.',
          'يتم فرض غرامة قدرها ٢٠ ألف جنيه على المستأجر في حال الإخلال بأي من لوائح منتجع الجونة الموضحة بالملحق رقم (٢).',
        ],
        bullets: [
          `تسجيل الوصول: ${formatArabicDate(c.checkIn)}.`,
          `تسجيل المغادرة: ${formatArabicDate(c.checkOut)}.`,
          `إجمالي عدد الليالي: ${nightsLabel(c.nights)}.`,
        ],
      },
      {
        n: 4, title: 'التأمين',
        paragraphs: [
          `يلتزم الطرف الثاني بدفع مبلغ تأمين قدره ${deposit} (فقط ${depositWords} لا غير) قبل أو عند الوصول. ويُرد مبلغ التأمين للطرف الثاني عند انتهاء مدة الإيجار ومغادرته العقار، وذلك بعد فحص الوحدة والتأكد من أنها بذات الحالة التي كانت عليها وقت الاستلام.`,
          'عند تسجيل الوصول، يوقع الطرف الثاني على إيصال يتضمن قائمة شاملة بمحتويات العقار.',
          'وفي حال حدوث أي تلف أو خسائر خلال فترة الإيجار، يكون الطرف الأول هو الجهة المخولة بتقدير قيمة التعويض المناسب، ويحق له خصم الجزء المقابل أو كامل مبلغ التأمين بعد تقييم تكلفة الأضرار.',
          'وفي حالة تجاوز قيمة الأضرار لمبلغ التأمين، يلتزم الطرف الثاني بسداد الفارق فوراً عند طلب الطرف الأول، وفقاً للتقدير النهائي لقيمة الأضرار الصادر من الطرف الأول.',
        ],
      },
      {
        n: 5, title: 'رسوم الإيجار وشروط الدفع',
        paragraphs: [
          `رسوم الإيجار بالكامل: ${rent}، مستحقة بتاريخ ${formatArabicDate(c.paymentDueDate)}.`,
          `التأمين: ${deposit}، مستحق يوم الوصول.`,
          'يجب على الطرف الثاني دفع الدفعات في الوقت المحدد وإلا سيتم إلغاء الإيجار دون إشعار مسبق، ولا يحق له استرداد ما تم دفعه مسبقاً لما ترتب عليه من خسارة للطرف الأول.',
          'يتم السداد على الحساب البنكي الرسمي للطرف الأول:',
        ],
        bullets: [...COMPANY_BANK_BULLETS],
      },
      {
        n: 6, title: 'سياسة إلغاء الحجز من الطرف الثاني',
        paragraphs: ['يحق للطرف الثاني إلغاء الحجز وفقاً للضوابط التالية:'],
        subsections: [
          {
            title: 'أولاً: الإلغاء المشروط بإعادة تأجير الفترة المحجوزة',
            paragraphs: [
              'في حالة رغبة الطرف الثاني في إلغاء الإيجار، وتمكن الطرف الأول من إعادة تأجير نفس الفترة المحجوزة لأي عميل آخر، يحق للطرف الثاني استرداد المبلغ الذي قام العميل الجديد بسداده، سواء كان مساوياً لقيمة العقد الأصلي أو أقل منه، وذلك بعد خصم نسبة ١٠٪ (عشرة في المائة) من إجمالي قيمة العقد كمصروفات إلغاء وإجراءات إدارية. ويعد هذا النوع من الإلغاء بمثابة «إلغاء مجاني مشروط بإعادة التأجير».',
            ],
          },
          {
            title: 'ثانياً: سياسة الإلغاء الاعتيادية (في حال عدم إعادة تأجير الفترة)',
            paragraphs: [
              'تطبق نسب الخصم التالية على إجمالي مبلغ الإيجار في حال إلغاء الحجز دون قدرة الطرف الأول على إعادة تأجير الفترة لأي عميل آخر:',
            ],
            bullets: [
              'خصم ١٥٪ من قيمة العقد في حال الإلغاء قبل أكثر من ١٤ يوماً من تاريخ الوصول.',
              'خصم ٥٠٪ من قيمة العقد في حال الإلغاء قبل من ١٤ إلى ٧ أيام من تاريخ الوصول.',
              'خصم ١٠٠٪ من قيمة العقد في حال الإلغاء خلال أقل من ٧ أيام من تاريخ الوصول أو في يوم الوصول نفسه.',
            ],
          },
        ],
      },
      {
        n: 7, title: 'سياسة إلغاء الحجز من الطرف الأول',
        paragraphs: [
          'إذا اضطر الطرف الأول إلى إلغاء الحجز بسبب حالة طارئة خارجة عن إرادته أو نتيجة كوارث مناخية تحول دون قدرة الطرف الثاني على الوصول إلى العقار، يلتزم الطرف الأول بما يلي:',
        ],
        bullets: [
          'توفير عقار بديل بنفس المواصفات أو أفضل لنفس فترة الإيجار.',
          'أو منح الطرف الثاني الحق في تعديل تواريخ الحجز إلى تواريخ أخرى مختلفة دون أي غرامة.',
          'وفي حالة تعذر أي من الخيارين السابقين، يلتزم الطرف الأول برد قيمة المبالغ المسددة بالكامل للطرف الثاني خلال مدة لا تتجاوز سبعة أيام عمل.',
        ],
      },
      {
        n: 8, title: 'استلام العقار',
        paragraphs: [
          'في حالة عدم تمكن الطرف الثاني من استلام العقار بنفسه، يلتزم بإخطار الطرف الأول باسم ورقم هاتف الشخص الذي سيستلم بالنيابة عنه، على أن يكون هذا الشخص أحد الأفراد المدرجين في ملحق رقم (١) بالعقد، وألا يقل عمره عن ٢٥ عاماً.',
          'كما يلتزم الطرف الثاني بإخطار جميع المرافقين له خلال فترة التأجير بجميع بنود هذا العقد وملحقاته والالتزام بها.',
        ],
      },
      {
        n: 9, title: 'القانون والاختصاص القضائي',
        paragraphs: [
          'تخضع جميع بنود هذا العقد وأحكامه وتفسيره وتنفيذه لأحكام قوانين جمهورية مصر العربية.',
          'وفي حالة نشوء أي نزاع يتعلق بهذا العقد أو تفسيره أو تنفيذه أو إنهائه، تختص محكمة الغردقة الابتدائية وحدها دون غيرها بالفصل في هذا النزاع.',
          'كما اتفق الطرفان على أن التوقيع الإلكتروني يعد وسيلة قانونية صحيحة وملزمة لإبرام هذا العقد ونفاذه، وتتم جميع المراسلات الرسمية بين الطرفين عبر القنوات التالية:',
          `الطرف الأول — البريد الإلكتروني: ${FIRST_PARTY_EMAIL}`,
          `الطرف الثاني — رقم الواتساب / الهاتف: ${phone}`,
          `الطرف الثاني — البريد الإلكتروني (اختياري): ${email || blank}`,
        ],
      },
      {
        n: 10, title: 'الملاحق وأحكام عامة',
        paragraphs: [
          'في حالة إخلال الطرف الثاني بأي سياسة أو قاعدة من السياسات المبينة في الملحقات المرفقة بهذا العقد، يحق للطرف الأول إنهاء التعاقد وإخلاء العقار فوراً دون سابق إنذار، ودون التزام برد أي مبالغ سبق سدادها من قبل الطرف الثاني.',
          'ويعد هذا العقد بكافة بنوده وملحقاته جزءاً لا يتجزأ منه، ويمثل مجمل الاتفاق النهائي والملزم بين الطرفين، ويلغي وينسخ أي مفاوضات أو اتفاقيات أو التزامات سابقة، سواء كانت مكتوبة أو شفهية، تتعلق بموضوع العقد.',
          'ولا يجوز إجراء أي تعديل على أحكام هذا العقد أو ملحقاته إلا بموجب اتفاق مكتوب وموقع من الطرفين.',
          'ملاحق هذا العقد هي:',
        ],
        bullets: [...ANNEXES],
      },
    ],
    annexes: [
      {
        title: ANNEXES[0],
        paragraphs: companions.length
          ? ['أسماء المرافقين للطرف الثاني خلال مدة الإيجار:']
          : ['لم تُدرج أسماء مرافقين إضافيين على هذا العقد.'],
        bullets: companions.length ? companions : undefined,
      },
      {
        title: ANNEXES[1],
        href: EL_GOUNA_RULES_PATH,
        paragraphs: [
          'يلتزم الطرف الثاني وجميع مرافقيه بقواعد وسياسات مدينة الجونة طوال مدة الإقامة. اضغط الرابط أعلاه لقراءة القواعد كاملة بالعربية أو الإنجليزية، وتُعد هذه القواعد جزءاً لا يتجزأ من هذا العقد.',
        ],
      },
    ],
    firstPartyEmail: FIRST_PARTY_EMAIL,
    guestPhone: phone,
    guestEmail: email,
    signName: name,
    signDate: g ? formatSlashDate(g.signedAt.slice(0, 10)) : blank,
  };
}

/** Public signing payload: booking facts + rendered text, never the ID photo. */
export function publicContractView(c: RentalContract, firstPartySignatureDataUrl: string | null = null) {
  const rendered = renderContract(c);
  return {
    firstPartySignatureDataUrl,
    token: c.token,
    status: c.status,
    agreementDate: c.agreementDate,
    propertyLabel: c.propertyLabel,
    propertyAddress: c.propertyAddress,
    checkIn: c.checkIn,
    checkOut: c.checkOut,
    nights: c.nights,
    adults: c.adults,
    children: c.children,
    petsAllowed: c.petsAllowed,
    rentAmount: c.rentAmount,
    currency: c.currency,
    paymentDueDate: c.paymentDueDate,
    depositAmount: c.depositAmount,
    propertyImageUrl: c.propertyImageUrl || (c.preset !== 'custom' ? PROPERTY_PRESETS[c.preset].imageUrl ?? null : null),
    propertyPageUrl: c.propertyPageUrl || (c.preset !== 'custom' ? PROPERTY_PRESETS[c.preset].pageUrl ?? null : null),
    guestPrefill: normalizeGuestPrefill(c.guestPrefill),
    rendered,
    signature: c.signature
      ? {
          fullName: c.signature.fullName,
          nationalId: c.signature.nationalId,
          address: c.signature.address,
          phone: c.signature.phone,
          email: c.signature.email,
          signatureDataUrl: c.signature.signatureDataUrl,
          signedAt: c.signature.signedAt,
          signedAtCairo: c.signature.signedAtCairo,
        }
      : null,
  };
}

export function adminContractView(c: RentalContract, firstPartySignatureDataUrl: string | null = null) {
  return {
    ...publicContractView(c, firstPartySignatureDataUrl),
    id: c.id,
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
    signPath: `/contract/${c.token}`,
    idPhotoDataUrl: c.signature?.idPhotoDataUrl ?? null,
    audit: c.signature
      ? { signedAt: c.signature.signedAt, signedAtCairo: c.signature.signedAtCairo, ip: c.signature.ip, userAgent: c.signature.userAgent }
      : null,
  };
}

export function signUrl(origin: string, token: string) {
  return `${origin.replace(/\/$/, '')}/contract/${token}`;
}

export function whatsappShareUrl(url: string, phone?: string) {
  const text = encodeURIComponent(`عقد إيجار مؤقت — Perfect Properties الجونة\nيرجى مراجعة العقد والتوقيع من الرابط:\n${url}`);
  const digits = (phone ?? '').replace(/\D/g, '');
  return digits ? `https://wa.me/${digits}?text=${text}` : `https://wa.me/?text=${text}`;
}
