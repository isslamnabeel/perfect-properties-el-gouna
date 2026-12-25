/**
 * SAMPLE homes for the preview. Names, prices, ratings and bookings are placeholders until the
 * team sends real data. Real homes found in Drive are listed in AGENTS.md (Data -> Real homes).
 *
 * Sample prices follow the brief: EGP 6,500 · 14,500 · 24,000 · 38,000 (plus five more).
 */
import { addDays, cairoToday } from '../core/dates';
import { unbookedDates } from '../core/promotions/autoRewards';
import { defaultRooms } from '../core/splitTrip';
import type { ISODate, Property, PropertyKind, PropertyPhoto } from '../core/types';
import catalog from './catalog.json';

type Seed = Omit<Property, 'blockedDates' | 'unbookedDates' | 'rooms' | 'seasonalRates' | 'airbnbIcalUrl' | 'bookingComIcalUrl' | 'lastSyncedAt' | 'photos' | 'amenities' | 'kind' | 'beds'> & {
  kind?: PropertyKind;
  beds?: number;
  /** Sample bookings as day offsets from today: [from, to). */
  booked: [number, number][];
};

type CatalogUnit = Omit<Property, 'blockedDates' | 'unbookedDates' | 'rooms' | 'seasonalRates' | 'airbnbIcalUrl' | 'bookingComIcalUrl' | 'lastSyncedAt' | 'rating' | 'reviewCount'> & {
  sourceId: string;
};

const g = (a: string, b: string, c: string, d: string) => ({ view: a, living: b, bedrooms: c, terrace: d });

const SEEDS: Seed[] = [
  { id: 'p1', area: 'mangroovy', kind: 'apartment', image: 'lagoon-2', gallery: g('lagoon-2', 'scarab-2', 'scarab-4', 'lagoon-1'), bedrooms: 1, beds: 1, bathrooms: 1, maxGuests: 2, nightlyRate: 6500, cleaningFee: 600, freeCancelDays: 7, rating: 4.86, reviewCount: 64, features: ['sea', 'kite'], deep: ['apartment', 'seaview', 'lagoonaccess', 'wifi', 'freecancel', 'selfcheckin', 'kiteaccess'], booked: [[3, 7], [9, 14]],
    text: { en: { name: 'Lagoon Loft', bestFor: 'A couple on a kite trip', description: 'A bright loft by the lagoon, a short walk from the kite beach.' }, ar: { name: 'لوفت اللاجون', bestFor: 'اتنين في رحلة كايت', description: 'لوفت منوّر على اللاجون، خطوتين من شاطئ الكايت.' } } },
  { id: 'p2', area: 'westgolf', kind: 'villa', image: 'villa-1', gallery: g('villa-1', 'villa-3', 'scarab-3', 'villa-2'), bedrooms: 3, beds: 3, bathrooms: 3, maxGuests: 6, nightlyRate: 24000, cleaningFee: 1500, freeCancelDays: 14, rating: 4.94, reviewCount: 41, features: ['pool', 'golf', 'family'], deep: ['villa', 'poolview', 'privatepool', 'garden', 'bbq', 'wifi', 'parking', 'freecancel', 'golfaccess', 'kidfriendly'], booked: [[0, 1], [6, 10]],
    text: { en: { name: 'Sabina Pool Villa', bestFor: 'A family who wants a private pool', description: 'Quiet fairway views, a private pool and a shaded pergola.' }, ar: { name: 'فيلا سابينا بحمام سباحة', bestFor: 'عيلة عايزة حمام سباحة خاص', description: 'فيو هادي على الجولف، وحمام سباحة خاص وبرجولة ضل.' } } },
  { id: 'p3', area: 'marina', kind: 'penthouse', image: 'villa-3', gallery: g('villa-3', 'villa-4', 'scarab-1', 'area-marina'), bedrooms: 2, beds: 2, bathrooms: 2, maxGuests: 4, nightlyRate: 14500, cleaningFee: 900, freeCancelDays: 7, rating: 4.9, reviewCount: 57, features: ['sea', 'marina'], deep: ['penthouse', 'seaview', 'wifi', 'freecancel', 'beachclub', 'airportpickup'], booked: [[12, 16]],
    text: { en: { name: 'Marina View Penthouse', bestFor: 'Friends who want the marina nights', description: 'A wide balcony over the yachts, steps from the marina cafés.' }, ar: { name: 'بنتهاوس على المارينا', bestFor: 'أصحاب عايزين سهر المارينا', description: 'بلكونة واسعة على اليخوت، خطوتين من كافيهات المارينا.' } } },
  { id: 'p4', area: 'ancient', kind: 'villa', image: 'villa-2', gallery: g('villa-2', 'villa-1', 'scarab-3', 'lagoon-1'), bedrooms: 4, beds: 4, bathrooms: 4, maxGuests: 8, nightlyRate: 38000, cleaningFee: 2000, freeCancelDays: 14, rating: 4.97, reviewCount: 29, features: ['pool', 'golf', 'family'], deep: ['villa', 'lagoonview', 'lagoonaccess', 'privatepool', 'heatedpool', 'garden', 'bbq', 'wifi', 'parking', 'longstay', 'golfaccess', 'kidfriendly', 'airportpickup'], booked: [[0, 3]],
    text: { en: { name: 'Ancient Sands Pool Villa', bestFor: 'Two families together', description: 'Room for two families, with a big pool terrace on the lagoon.' }, ar: { name: 'فيلا أنشنت ساندز', bestFor: 'عيلتين مع بعض', description: 'مكان لعيلتين، وتراس كبير بحمام سباحة على اللاجون.' } } },
  { id: 'p5', area: 'marina', kind: 'apartment', image: 'scarab-1', gallery: g('scarab-1', 'scarab-2', 'scarab-4', 'villa-4'), bedrooms: 2, beds: 2, bathrooms: 1, maxGuests: 4, nightlyRate: 9800, cleaningFee: 700, freeCancelDays: 7, rating: 4.78, reviewCount: 88, features: ['marina', 'family'], deep: ['apartment', 'poolview', 'garden', 'wifi', 'freecancel', 'kidfriendly', 'petfriendly'], booked: [[10, 13]],
    text: { en: { name: 'Poolside Garden Suite', bestFor: 'A small family on a budget', description: 'A garden suite that opens straight onto the pool.' }, ar: { name: 'سويت بجنينة على البيسين', bestFor: 'عيلة صغيرة بميزانية معقولة', description: 'سويت بجنينة بتفتح على حمام السباحة على طول.' } } },
  { id: 'p6', area: 'mangroovy', kind: 'chalet', image: 'scarab-4', gallery: g('scarab-4', 'scarab-2', 'scarab-1', 'lagoon-2'), bedrooms: 2, beds: 2, bathrooms: 1, maxGuests: 4, nightlyRate: 8200, cleaningFee: 700, freeCancelDays: 5, rating: 4.83, reviewCount: 102, features: ['sea', 'kite'], deep: ['chalet', 'seaview', 'beachfront', 'wifi', 'selfcheckin', 'kiteaccess'], booked: [[11, 14]],
    text: { en: { name: 'Kite Beach Chalet', bestFor: 'Kitesurfers who want the beach at the door', description: 'Wake up by the kite beach with the sandbanks out front.' }, ar: { name: 'شاليه شاطئ الكايت', bestFor: 'هواة الكايت اللي عايزين البحر قدام الباب', description: 'تصحى على شاطئ الكايت والرملة قدامك.' } } },
  { id: 'p7', area: 'ancient', kind: 'townhouse', image: 'scarab-3', gallery: g('scarab-3', 'villa-3', 'scarab-2', 'lagoon-1'), bedrooms: 3, beds: 3, bathrooms: 2, maxGuests: 6, nightlyRate: 17500, cleaningFee: 1200, freeCancelDays: 10, rating: 4.88, reviewCount: 36, features: ['golf', 'family'], deep: ['townhouse', 'lagoonview', 'lagoonaccess', 'garden', 'wifi', 'parking', 'freecancel', 'longstay', 'golfaccess', 'kidfriendly'], booked: [[1, 2]],
    text: { en: { name: 'Lagoon Terrace Townhouse', bestFor: 'A family who loves calm water', description: 'A roomy townhouse with a terrace over calm lagoon water.' }, ar: { name: 'تاون هاوس بتراس على اللاجون', bestFor: 'عيلة بتحب المية الهادية', description: 'تاون هاوس واسع بتراس على مية اللاجون الهادية.' } } },
  { id: 'p8', area: 'marina', kind: 'villa', image: 'villa-4', gallery: g('villa-4', 'villa-3', 'villa-2', 'area-marina'), bedrooms: 5, beds: 5, bathrooms: 5, maxGuests: 10, nightlyRate: 46000, cleaningFee: 2500, freeCancelDays: 14, rating: 4.98, reviewCount: 19, features: ['sea', 'marina', 'pool', 'family'], deep: ['villa', 'seaview', 'privatepool', 'heatedpool', 'bbq', 'wifi', 'parking', 'freecancel', 'beachclub', 'airportpickup', 'kidfriendly'], booked: [[10, 14]],
    text: { en: { name: 'Marina Sky Villa', bestFor: 'A big group celebrating something', description: 'The top floor of the marina, with space for ten guests.' }, ar: { name: 'فيلا سكاي على المارينا', bestFor: 'مجموعة كبيرة بتحتفل بمناسبة', description: 'آخر دور في المارينا، ومكان لعشرة أفراد.' } } },
  { id: 'p9', area: 'westgolf', kind: 'apartment', image: 'scarab-2', gallery: g('scarab-2', 'scarab-4', 'scarab-1', 'villa-1'), bedrooms: 2, beds: 2, bathrooms: 2, maxGuests: 4, nightlyRate: 11000, cleaningFee: 800, freeCancelDays: 7, rating: 4.81, reviewCount: 47, features: ['golf'], deep: ['apartment', 'garden', 'wifi', 'parking', 'freecancel', 'longstay', 'golfaccess'], booked: [[14, 18]],
    text: { en: { name: 'Fairway Garden Apartment', bestFor: 'Golfers and quiet stays', description: 'Garden apartment on the greens, calm and close to the golf club.' }, ar: { name: 'شقة بجنينة على الجولف', bestFor: 'لاعيبة الجولف والإقامة الهادية', description: 'شقة بجنينة على الجولف، هادية وقريبة من النادي.' } } },
];

/** Sample peak season. The team sets real seasonal rates through the channel-manager API. */
const newYear = (rate: number): Property['seasonalRates'] => [{ from: '2026-12-30', to: '2027-01-03', nightlyRate: Math.round((rate * 1.25) / 100) * 100, label: 'New Year' }];

export function normalizePhotos(photos: Property['photos'] | string[] | undefined): PropertyPhoto[] {
  return (photos ?? []).map((ph) => (typeof ph === 'string' ? { url: ph, room: null } : { url: ph.url, room: ph.room ?? null }));
}

const kindFromDeep = (deep: string[]): PropertyKind =>
  (['villa', 'townhouse', 'chalet', 'penthouse', 'apartment'] as PropertyKind[]).find((k) => deep.includes(k)) ?? 'apartment';

function finish(p: Omit<Property, 'unbookedDates' | 'rooms' | 'seasonalRates' | 'airbnbIcalUrl' | 'bookingComIcalUrl' | 'lastSyncedAt'> & Partial<Pick<Property, 'rooms' | 'seasonalRates'>>, today: ISODate): Property {
  return {
    ...p,
    kind: p.kind ?? kindFromDeep(p.deep),
    beds: p.beds ?? p.bedrooms,
    photos: normalizePhotos(p.photos),
    amenities: p.amenities ?? [],
    seasonalRates: p.seasonalRates ?? newYear(p.nightlyRate),
    rooms: p.rooms ?? defaultRooms(p.bedrooms),
    airbnbIcalUrl: null,
    bookingComIcalUrl: null,
    lastSyncedAt: null,
    unbookedDates: unbookedDates(p.blockedDates, today),
  };
}

export function buildSampleProperties(today: ISODate = cairoToday()): Property[] {
  const samples = SEEDS.map(({ booked, ...s }) => {
    const blockedDates: ISODate[] = [];
    for (const [a, b] of booked) for (let i = a; i < b; i++) blockedDates.push(addDays(today, i));
    return finish({ ...s, kind: s.kind ?? kindFromDeep(s.deep), beds: s.beds ?? s.bedrooms, photos: [], amenities: [], blockedDates }, today);
  });
  const homes = (catalog as CatalogUnit[]).map((unit) => {
    const { sourceId: _sourceId, ...u } = unit;
    void _sourceId;
    return finish({
      ...u,
      rating: 0,
      reviewCount: 0,
      blockedDates: [],
    }, today);
  });
  return [...samples, ...homes];
}

/** Insert any catalogue homes that a persisted store does not have yet. Existing records stay untouched. */
export function missingCatalogProperties(existing: Property[], today: ISODate = cairoToday()): Property[] {
  const have = new Set(existing.map((p) => p.id));
  return buildSampleProperties(today).filter((p) => !have.has(p.id));
}

/** Refresh catalogue photos, captions and cleaned copy on stored homes, keeping rates and blocked nights. */
export function refreshCatalogProperties(existing: Property[], today: ISODate = cairoToday()): Property[] {
  const catalog = new Map(buildSampleProperties(today).filter((p) => p.id.startsWith('g')).map((p) => [p.id, p]));
  return existing.map((p) => {
    const fresh = catalog.get(p.id);
    if (!fresh) return { ...p, photos: normalizePhotos(p.photos) };
    return {
      ...p,
      image: fresh.image,
      gallery: fresh.gallery,
      photos: fresh.photos,
      text: fresh.text,
      amenities: fresh.amenities,
      kind: fresh.kind,
      beds: fresh.beds,
      bedrooms: fresh.bedrooms,
      bathrooms: fresh.bathrooms,
      maxGuests: fresh.maxGuests,
    };
  });
}

/** Hot Properties depth stack: [property id, tag]. */
export const HOT: { id: string; tag: 'hot' | 'top' | 'value' }[] = [
  { id: 'p3', tag: 'hot' },
  { id: 'p9', tag: 'top' },
  { id: 'p5', tag: 'value' },
];
