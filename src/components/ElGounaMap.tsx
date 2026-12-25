import type { AreaFilter, AreaKey } from '../core/types';
import { AREAS } from '../data/areas';
import { contentLang, useI18n } from '../i18n';

/** Stylised El Gouna map (illustration, not to scale): Red Sea to the east, lagoons, neighbourhood pins. */
const P: Record<AreaKey, [number, number]> = {
  mangroovy: [560, 70], marina: [520, 150], westgolf: [250, 120], ancient: [330, 200],
  downtown: [470, 108], newmarina: [545, 128], southmarina: [500, 172], kamaran: [200, 78],
  sabina: [300, 88], scarab: [430, 142], tawila: [448, 162], shedwan: [278, 168],
  whitevillas: [590, 92], thenines: [218, 148], southgolf: [232, 182], hills: [360, 62],
  ancienthills: [338, 58], cyan: [400, 186], maraya: [176, 204], sholan: [412, 98],
  uppernubia: [512, 198], oldnubia: [488, 214],
};

export function ElGounaMap({ area, onPick }: { area: AreaFilter; onPick: (a: AreaKey) => void }) {
  const { t, lang } = useI18n();
  const cl = contentLang(lang);
  return (
    <div className="gmap">
      <svg viewBox="0 0 800 250" role="img" aria-label={t('map_cap')}>
        <rect width="800" height="250" fill="#f3ead8" />
        <path d="M640 0 C610 40 640 70 615 110 C590 150 625 185 600 250 L800 250 L800 0Z" fill="#38C6D6" opacity=".55" />
        <text x="700" y="130" fill="#fff" style={{ font: '600 14px sans-serif', letterSpacing: '.12em' }}>RED SEA</text>
        <path d="M430 40 C470 30 520 50 540 90 C560 130 530 160 490 170 C450 180 420 150 430 120 C440 95 400 70 430 40Z" fill="#9fd3f7" />
        <path d="M300 160 C340 150 390 165 400 195 C410 225 360 240 320 232 C285 225 270 185 300 160Z" fill="#9fd3f7" />
        <path d="M480 190 C510 185 560 195 575 215 C585 235 540 245 505 240 C480 236 465 205 480 190Z" fill="#9fd3f7" />
        <path d="M170 80 C220 60 290 70 310 105 C325 135 290 160 240 160 C195 160 150 135 170 80Z" fill="#cde6b8" />
        <path d="M260 175 C285 170 300 185 295 205 C290 225 260 225 250 210 C242 195 245 180 260 175Z" fill="#cde6b8" />
        {AREAS.map((a) => {
          const [cx, cy] = P[a.key];
          return (
            <g key={a.key} className={`pin${area === a.key ? ' on' : ''}`} role="button" tabIndex={0} aria-label={a.text[cl].name}
              onClick={() => onPick(a.key)} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onPick(a.key))}>
              <circle className="halo" cx={cx} cy={cy} r={14} />
              <circle className="dot" cx={cx} cy={cy} r={6} />
              <text x={cx + 10} y={cy + 4}>{a.text[cl].name}</text>
            </g>
          );
        })}
      </svg>
      <span className="cap">{t('map_cap')}</span>
    </div>
  );
}
