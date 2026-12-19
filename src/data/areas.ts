import type { AreaKey } from '../core/types';

export interface Area {
  key: AreaKey;
  image: string;
  text: Record<'en' | 'ar', { name: string; blurb: string }>;
}

/** Spec order for the search Area field: All Areas, Mangroovy, West Golf, Abu Tig Marina, Ancient Sands. */
export const AREAS: Area[] = [
  { key: 'mangroovy', image: 'lagoon-1', text: { en: { name: 'Mangroovy', blurb: 'Lagoon calm on one side, the kite beach on the other.' }, ar: { name: 'مانجروفي', blurb: 'هدوء اللاجون من ناحية وشاطئ الكايت من الناحية التانية.' } } },
  { key: 'westgolf', image: 'villa-1', text: { en: { name: 'West Golf', blurb: 'Green fairways, quiet streets and private pools.' }, ar: { name: 'ويست جولف', blurb: 'ملاعب جولف خضرا وشوارع هادية وحمامات سباحة خاصة.' } } },
  { key: 'marina', image: 'area-marina', text: { en: { name: 'Abu Tig Marina', blurb: 'Yachts, cafés and an evening promenade by the water.' }, ar: { name: 'أبو تيج مارينا', blurb: 'يخوت وكافيهات وممشى على المية بالليل.' } } },
  { key: 'ancient', image: 'villa-2', text: { en: { name: 'Ancient Sands', blurb: 'Lagoon villas next to the golf course and the beach club.' }, ar: { name: 'أنشنت ساندز', blurb: 'فلل على اللاجون جنب الجولف وبيتش كلوب.' } } },
];

export const AREA_BY_KEY = Object.fromEntries(AREAS.map((a) => [a.key, a])) as Record<AreaKey, Area>;
