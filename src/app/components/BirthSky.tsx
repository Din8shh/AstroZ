// The birth sky of Reveal (Design 2.0, placed as on the Design 3.0 boards Reveal-*). Rewind: the star field turns back
// −1080° while the screen counts the date down. Settle: the birth nakshatra's asterism draws line by line, its
// brightest star glows, the Moon slides in beside it and the star's name appears. Shapes come from
// data/asterisms.json; the neighbouring (previous) nakshatra sits small in the corner, as Krittika does on the board.
import type { CSSProperties } from 'react';
import { asterismOf, birthShape, moonSpot, project, SKY_SHIFT } from '../asterism';
import { seeded } from '../skyShapes';
import { MoonDisc } from './MoonDisc';
import s from './BirthSky.module.css';

export type SkyPhase = 'rewind' | 'settle' | 'reveal';

const FIELD = (() => {
  const rnd = seeded(23);
  return Array.from({ length: 95 }, () => ({ x: -80 + rnd() * 550, y: -90 + rnd() * 600, r: 0.4 + rnd() * 1.4, d: Math.round(rnd() * 4000), tw: 2 + rnd() * 3.5 }));
})();

type Props = {
  phase: SkyPhase;
  /** Straight from the asking flow: the stars are already in place, so the lines stand too. */
  landed?: boolean;
  /** Changes on Play again, so the rewind and the line drawing start over. */
  run: number;
  nakshatra: number;
  /** The star before it, small in the corner; left out for a name's star. */
  neighbour?: { nakshatra: number; name: string } | undefined;
  kicker: string;
  name: string;
  /** Moon phase for the drawing (moonPath's day number), or null to leave the Moon out. */
  moon: number | null;
};

export function BirthSky({ phase, landed = false, run, nakshatra, neighbour, kicker, name, moon }: Props) {
  const settled = phase !== 'rewind';
  const shape = birthShape(nakshatra);
  const near = neighbour ? project(asterismOf(neighbour.nakshatra), { cx: 248, cy: 70, w: 30, h: 18 }, 24) : null;
  const spot = moonSpot(shape);
  const bright = shape.stars[shape.bright]!;
  // No loose star beside the pattern's own stars or behind its name.
  const field = FIELD.filter((f) => !(f.x > 50 && f.x < 300 && f.y > 284 && f.y < 360) && shape.stars.every((p) => Math.hypot(p.x - f.x, p.y - f.y) > 16));
  return (
    <div className={s.sky} data-phase={phase} data-landed={landed || undefined} aria-hidden="true">
      <svg className={s.svg} width="390" height="460" viewBox={`${-SKY_SHIFT.x} ${-SKY_SHIFT.y} 390 460`}>
        <defs>
          <radialGradient id="rv-warm"><stop offset="0" stopColor="#FF9A4D" stopOpacity=".6" /><stop offset="1" stopColor="#FF6A2D" stopOpacity="0" /></radialGradient>
          <radialGradient id="rv-cool"><stop offset="0" stopColor="#FFE7A3" stopOpacity=".55" /><stop offset="1" stopColor="#F5C43A" stopOpacity="0" /></radialGradient>
        </defs>
        <g key={`field-${run}`} className={s.field}>
          {field.map((st, i) => (
            <circle key={i} cx={st.x.toFixed(1)} cy={st.y.toFixed(1)} r={st.r.toFixed(2)} className={s.star}
              style={{ animationDelay: `${st.d}ms`, animationDuration: `${st.tw.toFixed(2)}s` }} />
          ))}
        </g>
        <g className={s.shape} style={{ opacity: settled ? 1 : 0 }}>
          {near && neighbour ? (
            <g className={s.near}>
              {near.stars.map((st, i) => <circle key={i} cx={st.x} cy={st.y} r={Math.min(1.8, Math.max(1, st.r * 0.35))} fill="#DCE6FF" />)}
              <text x="248" y="98" textAnchor="middle" className={s.nearName}>{neighbour.name}</text>
            </g>
          ) : null}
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
            <MoonDisc tithi={moon} r={16} x={0} y={0} />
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
