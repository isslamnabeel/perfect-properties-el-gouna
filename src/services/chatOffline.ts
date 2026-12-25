/**
 * Built-in fallback for the chatbot when the Claude API is not configured or not reachable.
 * It reads area, guests and budget from the message and suggests free homes for the next
 * weekend. Real conversations go through POST /api/chat (Claude API, server-side).
 */
import { isFree } from '../core/availability';
import { cairoToday, nextWeekend } from '../core/dates';
import { quote } from '../core/pricing';
import type { AreaKey, Property } from '../core/types';
import { AREAS } from '../data/areas';
import type { ChatReply, ChatRequest } from './partnerApi';

const AREA_WORDS: Record<AreaKey, RegExp> = {
  mangroovy: /mangroov|مانجروف|kite|كايت/i,
  westgolf: /west\s*golf|ويست جولف|steigenberger|شتايجنبرجر/i,
  marina: /abu\s*tig|أبو تيج|ابو تيج/i,
  ancient: /ancient\s*sands|أنشنت ساندز|انشنت ساندز/i,
  downtown: /downtown|down town|وسط البلد|كا فر|kafr/i,
  newmarina: /new\s*marina|المارينا الجديدة|مارينا الجديدة/i,
  southmarina: /south\s*marina|ساوث مارينا/i,
  kamaran: /kamaran|كاماران/i,
  sabina: /sabina|سابينا/i,
  scarab: /scarab|سكاراب/i,
  tawila: /tawila|تاويلا/i,
  whitevillas: /white\s*villas?|وايت فيلا/i,
  cyan: /\bcyan\b|سايان/i,
  shedwan: /shedwan|شدوان/i,
  maraya: /maraya|ماريا/i,
  sholan: /sholan|شولان/i,
  hills: /\bhills\b|هيلز/i,
  ancienthills: /ancient\s*hills|أنشنت هيلز|انشنت هيلز/i,
  uppernubia: /upper\s*nubia|النوبيا العليا/i,
  oldnubia: /old\s*nubia|nubian|النوبيا القديمة|نوبي/i,
  thenines: /the\s*nines|\bnines\b|ذا ناينز/i,
  southgolf: /south\s*golf|ساوث جولف/i,
};

const arDigits = (s: string) => s.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));

export function offlineReply(req: ChatRequest, props: Property[]): ChatReply {
  const text = arDigits(req.message);
  const ar = req.locale === 'ar';
  const area = (Object.keys(AREA_WORDS) as AreaKey[]).find((k) => AREA_WORDS[k].test(text));
  const guests = Math.min(10, Number(/(\d{1,2})\s*(guests?|people|persons?|adults?|أفراد|فرد|اشخاص|أشخاص|نفر)/i.exec(text)?.[1] ?? /(?:family|group|party|عيلة|مجموعة)\s*(?:of|من)?\s*(\d{1,2})/i.exec(text)?.[1] ?? 2));
  const budget = Number(/(\d{4,6})/.exec(text.replace(/,/g, ''))?.[1] ?? 0) || Infinity;
  const today = cairoToday();
  const w = nextWeekend(today);
  const hits = props
    .filter((p) => (!area || p.area === area) && p.maxGuests >= guests && p.nightlyRate <= budget && isFree(p, w.checkIn, w.checkOut))
    .slice(0, 3);
  const name = (p: Property) => p.text[ar ? 'ar' : 'en'].name;
  const areaName = (k: AreaKey) => AREAS.find((a) => a.key === k)!.text[ar ? 'ar' : 'en'].name;
  const fmt = (n: number) => (ar ? `${n.toLocaleString('en-US')} ج.م` : `EGP ${n.toLocaleString('en-US')}`);
  const lines = hits.map((p) => `• ${name(p)} (${areaName(p.area)}): ${fmt(quote(p, w.checkIn, w.checkOut, { today }).total)}`);
  const reply = hits.length
    ? ar
      ? `أهلًا بيك! دي أنسب بيوت فاضية الويك إند الجاي (${w.checkIn} لـ ${w.checkOut}) لـ ${guests} أفراد، والسعر شامل التنضيف والرسوم:\n${lines.join('\n')}\nتحب أحجزلك واحدة فيهم؟`
      : `Hi! These homes are free next weekend (${w.checkIn} to ${w.checkOut}) for ${guests} guests, total incl. cleaning and fees:\n${lines.join('\n')}\nWould you like me to book one?`
    : ar
      ? 'مش لاقية بيت فاضي بالمواصفات دي الويك إند الجاي. قولّي تواريخ تانية أو عدد أفراد تاني وأدورلك.'
      : "I couldn't find a free home with those details next weekend. Tell me other dates or a different group size and I'll look again.";
  return {
    sessionId: req.sessionId ?? `local-${Math.random().toString(36).slice(2, 10)}`,
    reply,
    actions: hits.map((p) => ({ type: 'book' as const, propertyId: p.id, checkIn: w.checkIn, checkOut: w.checkOut, guests, total: quote(p, w.checkIn, w.checkOut, { today }).total })),
    engine: 'offline',
  };
}
