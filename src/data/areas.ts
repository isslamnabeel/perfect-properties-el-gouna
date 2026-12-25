import type { AreaKey } from '../core/types';
import catalog from './catalog.json';

export interface Area {
  key: AreaKey;
  image: string;
  text: Record<'en' | 'ar', { name: string; blurb: string }>;
}

const catalogPhoto = (key: AreaKey, fallback: string) =>
  (catalog as { area: string; image: string }[]).find((u) => u.area === key)?.image ?? fallback;

/** Neighbourhoods used by search, the homepage carousel and property cards. */
export const AREAS: Area[] = [
  { key: 'mangroovy', image: 'lagoon-1', text: { en: { name: 'Mangroovy', blurb: 'Lagoon calm on one side, the kite beach on the other.' }, ar: { name: 'مانجروفي', blurb: 'هدوء اللاجون من ناحية وشاطئ الكايت من الناحية التانية.' } } },
  { key: 'westgolf', image: 'villa-1', text: { en: { name: 'West Golf', blurb: 'Green fairways, quiet streets and private pools.' }, ar: { name: 'ويست جولف', blurb: 'ملاعب جولف خضرا وشوارع هادية وحمامات سباحة خاصة.' } } },
  { key: 'marina', image: 'area-marina', text: { en: { name: 'Abu Tig Marina', blurb: 'Yachts, cafés and an evening promenade by the water.' }, ar: { name: 'أبو تيج مارينا', blurb: 'يخوت وكافيهات وممشى على المية بالليل.' } } },
  { key: 'ancient', image: 'villa-2', text: { en: { name: 'Ancient Sands', blurb: 'Lagoon villas next to the golf course and the beach club.' }, ar: { name: 'أنشنت ساندز', blurb: 'فلل على اللاجون جنب الجولف وبيتش كلوب.' } } },
  { key: 'downtown', image: catalogPhoto('downtown', 'area-marina'), text: { en: { name: 'Downtown', blurb: 'Cafés, shops and lagoon beaches in the heart of town.' }, ar: { name: 'وسط البلد', blurb: 'كافيهات ومحلات وشواطئ لاجون في قلب الجونة.' } } },
  { key: 'newmarina', image: catalogPhoto('newmarina', 'area-marina'), text: { en: { name: 'New Marina', blurb: 'Marina views, a short walk to the sea and Abu Tig.' }, ar: { name: 'المارينا الجديدة', blurb: 'فيو مارينا، ومشي قصير للبحر وأبو تيج.' } } },
  { key: 'southmarina', image: catalogPhoto('southmarina', 'area-marina'), text: { en: { name: 'South Marina', blurb: 'Quiet compounds walking distance from the marina and Downtown.' }, ar: { name: 'ساوث مارينا', blurb: 'كمبوندات هادية ومشي للمارينا ووسط البلد.' } } },
  { key: 'kamaran', image: catalogPhoto('kamaran', 'lagoon-2'), text: { en: { name: 'Kamaran', blurb: 'New boho apartments, shared pools and walking paths.' }, ar: { name: 'كاماران', blurb: 'شقق بوهو جديدة وبيسينات مشتركة ومشايات.' } } },
  { key: 'sabina', image: catalogPhoto('sabina', 'lagoon-1'), text: { en: { name: 'Sabina', blurb: 'Lagoon views, gardens and a short ride to Downtown.' }, ar: { name: 'سابينا', blurb: 'فيو لاجون وجناين ومشوار قصير لوسط البلد.' } } },
  { key: 'scarab', image: catalogPhoto('scarab', 'scarab-1'), text: { en: { name: 'Scarab Club', blurb: 'Pool-view apartments in a quiet residential club.' }, ar: { name: 'سكاراب كلوب', blurb: 'شقق بفيو بيسين في كلوب سكني هادي.' } } },
  { key: 'tawila', image: catalogPhoto('tawila', 'lagoon-2'), text: { en: { name: 'Tawila', blurb: 'Lagoon apartments and townhouses close to Downtown.' }, ar: { name: 'تاويلا', blurb: 'شقق وتاون هاوس على اللاجون قريبة من وسط البلد.' } } },
  { key: 'shedwan', image: catalogPhoto('shedwan', 'villa-2'), text: { en: { name: 'Shedwan', blurb: 'Lagoon villas, gardens and calm waterfront streets.' }, ar: { name: 'شدوان', blurb: 'فلل لاجون وجناين وشوارع هادية على المية.' } } },
  { key: 'whitevillas', image: catalogPhoto('whitevillas', 'villa-1'), text: { en: { name: 'White Villas', blurb: 'Private pools and sandy lagoon beaches.' }, ar: { name: 'وايت فيلاز', blurb: 'بيسينات خاصة وشواطئ رملية على اللاجون.' } } },
  { key: 'thenines', image: catalogPhoto('thenines', 'villa-1'), text: { en: { name: 'The Nines', blurb: 'Golf villas with gardens and private pools.' }, ar: { name: 'ذا ناينز', blurb: 'فلل جولف بجناين وبيسينات خاصة.' } } },
  { key: 'southgolf', image: catalogPhoto('southgolf', 'villa-1'), text: { en: { name: 'South Golf', blurb: 'Quiet golf villas with heated pools and roof terraces.' }, ar: { name: 'ساوث جولف', blurb: 'فلل جولف هادية ببيسينات مدفّية وأسطح خاصة.' } } },
  { key: 'hills', image: catalogPhoto('hills', 'villa-3'), text: { en: { name: 'Hills', blurb: 'Seafront villas with jetties and Downtown nearby.' }, ar: { name: 'هيلز', blurb: 'فلل على البحر بمراسي ووسط البلد قريب.' } } },
  { key: 'ancienthills', image: catalogPhoto('ancienthills', 'villa-2'), text: { en: { name: 'Ancient Hills', blurb: 'Lagoon apartments with gardens and private pools.' }, ar: { name: 'أنشنت هيلز', blurb: 'شقق لاجون بجناين وبيسينات خاصة.' } } },
  { key: 'cyan', image: catalogPhoto('cyan', 'lagoon-1'), text: { en: { name: 'Cyan', blurb: 'Lagoon-front townhouses with large private gardens.' }, ar: { name: 'سايان', blurb: 'تاون هاوس على اللاجون بجناين خاصة كبيرة.' } } },
  { key: 'maraya', image: catalogPhoto('maraya', 'scarab-2'), text: { en: { name: 'Maraya', blurb: 'Poolside apartments in a quiet residential compound.' }, ar: { name: 'ماريا', blurb: 'شقق على البيسين في كمبوند سكني هادي.' } } },
  { key: 'sholan', image: catalogPhoto('sholan', 'scarab-4'), text: { en: { name: 'Sholan', blurb: 'Courtyard apartments with private pools near the Mansions.' }, ar: { name: 'شولان', blurb: 'شقق بحوش وبيسين خاص جنب ذا مانشنز.' } } },
  { key: 'uppernubia', image: catalogPhoto('uppernubia', 'lagoon-2'), text: { en: { name: 'Upper Nubia', blurb: 'Lake-view townhouses a short walk from Abu Tig.' }, ar: { name: 'النوبيا العليا', blurb: 'تاون هاوس على البحيرة ومشي قصير لأبو تيج.' } } },
  { key: 'oldnubia', image: catalogPhoto('oldnubia', 'villa-4'), text: { en: { name: 'Old Nubia', blurb: 'Nubian villas on the sandy lagoon shore.' }, ar: { name: 'النوبيا القديمة', blurb: 'فلل نوبية على شط اللاجون الرملي.' } } },
];

export const AREA_BY_KEY = Object.fromEntries(AREAS.map((a) => [a.key, a])) as Record<AreaKey, Area>;
