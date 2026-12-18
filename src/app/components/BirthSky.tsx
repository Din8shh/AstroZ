// Design 2.0 Reveal sky (handover section 5, design/handoff-2/Reveal.dc.html). Rewind: the star field turns back
// −1080° while the screen counts the date down. Settle: the birth nakshatra's asterism draws line by line, its
// brightest star glows, the Moon slides in beside it and the star's name appears. Shapes come from
// data/asterisms.json; the neighbouring (previous) nakshatra sits small in the corner, as Krittika does on the board.
import type { CSSProperties } from 'react';
import { asterismOf, moonSpot, project } from '../asterism';
import { moonPath } from '../dayWheel';
import { seeded } from '../lotus';
import s from './BirthSky.module.css';

export type SkyPhase = 'rewind' | 'settle' | 'reveal';

const FIELD = (() => {
  const rnd = seeded(23);
  return Array.from({ length: 95 }, () => ({ x: -80 + rnd() * 550, y: -90 + rnd() * 600, r: 0.4 + rnd() * 1.4, d: Math.round(rnd() * 4000), tw: 2 + rnd() * 3.5 }));
})();

type Props = {
  phase: SkyPhase;
  /** Changes on Play again, so the rewind and the line drawing start over. */
  run: number;
  nakshatra: number;
  neighbour: { nakshatra: number; name: string };
  kicker: string;
  name: string;
  /** Moon phase for the drawing (moonPath's day number), or null to leave the Moon out. */
  moon: number | null;
};

export function BirthSky({ phase, run, nakshatra, neighbour, kicker, name, moon }: Props) {
  const settled = phase !== 'rewind';
  const shape = project(asterismOf(nakshatra), { cx: 175, cy: 211, w: 140, h: 100 });
  const near = project(asterismOf(neighbour.nakshatra), { cx: 248, cy: 70, w: 30, h: 18 }, 24);
  const spot = moonSpot(shape);
  const bright = shape.stars[shape.bright]!;
  return (
    <div className={s.sky} data-phase={phase} aria-hidden="true">
      <svg className={s.svg} width="390" height="460" viewBox="0 0 390 460">
        <defs>
          <radialGradient id="rv-moon"><stop offset="0" stopColor="#E8E4FF" stopOpacity=".45" /><stop offset="1" stopColor="#9C8CFF" stopOpacity="0" /></radialGradient>
          <radialGradient id="rv-warm"><stop offset="0" stopColor="#FF9A4D" stopOpacity=".6" /><stop offset="1" stopColor="#FF6A2D" stopOpacity="0" /></radialGradient>
          <radialGradient id="rv-cool"><stop offset="0" stopColor="#FFE7A3" stopOpacity=".55" /><stop offset="1" stopColor="#F5C43A" stopOpacity="0" /></radialGradient>
        </defs>
        <g key={`field-${run}`} className={s.field}>
          {FIELD.map((st, i) => (
            <circle key={i} cx={st.x.toFixed(1)} cy={st.y.toFixed(1)} r={st.r.toFixed(2)} className={s.star}
              style={{ animationDelay: `${st.d}ms`, animationDuration: `${st.tw.toFixed(2)}s` }} />
          ))}
        </g>
        <g className={s.shape} style={{ opacity: settled ? 1 : 0 }}>
          <g className={s.near}>
            {near.stars.map((st, i) => <circle key={i} cx={st.x} cy={st.y} r={Math.min(1.8, Math.max(1, st.r * 0.35))} fill="#DCE6FF" />)}
            <text x="248" y="98" textAnchor="middle" className={s.nearName}>{neighbour.name}</text>
          </g>
          {settled ? shape.paths.map((p, i) => (
            <path key={`${run}-${i}`} d={p.d} className={s.line} style={{ '--len': p.len, animationDelay: `${i * 400}ms` } as CSSProperties} />
          )) : null}
          <circle className={s.glow} cx={bright.x} cy={bright.y} r="22" fill={bright.warm ? 'url(#rv-warm)' : 'url(#rv-cool)'} />
          {shape.stars.map((st, i) => (
            <circle key={i} cx={st.x} cy={st.y} r={st.r} fill={st.warm && i === shape.bright ? '#FFB27A' : '#FFF3D6'} />
          ))}
        </g>
        {moon !== null ? (
          <g className={s.moon} style={{ transform: settled ? `translate(${spot.x}px, ${spot.y}px)` : 'translate(420px, 40px)', opacity: settled ? 1 : 0 }}>
            <circle r="40" fill="url(#rv-moon)" className={s.glow} />
            <circle r="16" fill="#241E5A" />
            <path d={moonPath(moon, 16)} fill="#FFF6DD" />
          </g>
        ) : null}
      </svg>
      <div className={s.name} style={{ opacity: settled ? 1 : 0 }}>
        <div className={s.kicker}>{kicker}</div>
        {/* Time unknown and the Moon changed star that day: the candidates, smaller, as on the nakshatra tile. */}
        <div className={name.includes(' / ') ? `${s.star2} ${s.several}` : s.star2} data-testid="sky-star">{name}</div>
      </div>
    </div>
  );
}
