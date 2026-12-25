// A nakshatra as its real star pattern (data/asterisms.json), drawn line by line in a 300 by 180 box. Decorative:
// the star's name always stands beside it as text.
import { useId, type CSSProperties } from 'react';
import { asterismOf, project } from '../asterism';
import s from './StarPattern.module.css';

type Props = {
  nakshatra: number;
  width: number;
  height: number;
  /** Not lit yet: open stars and a dotted line. */
  waiting?: boolean;
  /** Draw it in; off where it only decorates a corner. */
  draw?: boolean;
  line?: number;
  /** Star size, for small copies. */
  starScale?: number;
};

export function StarPattern({ nakshatra, width, height, waiting = false, draw = true, line = 1.6, starScale = 1 }: Props) {
  const id = useId();
  const a = project(asterismOf(nakshatra), { cx: 150, cy: 90, w: 260, h: 130 }, 1000);
  const b = a.stars[a.bright]!;
  const cls = (c: string) => (draw ? { className: c } : {});
  return (
    <svg className={s.svg} width={width} height={height} viewBox="0 0 300 180" aria-hidden="true">
      <defs>
        <radialGradient id={id}><stop offset="0" stopColor={b.warm ? '#FF9A4D' : '#FFE7A3'} stopOpacity=".6" /><stop offset="1" stopColor={b.warm ? '#FF6A2D' : '#F5C43A'} stopOpacity="0" /></radialGradient>
      </defs>
      {a.paths.map((p, i) => (waiting
        ? <path key={i} d={p.d} pathLength={1} fill="none" stroke="#CFC8FF" strokeOpacity=".5" strokeWidth={line} strokeLinecap="round" strokeDasharray=".012 .03" />
        : <path key={i} d={p.d} pathLength={1} fill="none" stroke="var(--az-sun)" strokeWidth={line} strokeLinecap="round" strokeLinejoin="round" {...cls(s.line!)} style={draw ? { animationDelay: `${120 + i * 160}ms` } as CSSProperties : undefined} />
      ))}
      {waiting ? null : <circle className={s.glow} cx={b.x} cy={b.y} r={22 * starScale} fill={`url(#${id})`} />}
      {a.stars.map((st, i) => (waiting
        ? <circle key={i} cx={st.x} cy={st.y} r={st.r * starScale * 0.75} fill="none" stroke="#CFC8FF" strokeWidth={1.2} />
        : <circle key={i} cx={st.x} cy={st.y} r={st.r * starScale} fill={st.warm && i === a.bright ? '#FFB27A' : '#FFF3D6'} {...cls(s.star!)} style={draw ? { animationDelay: `${i * 70}ms` } : undefined} />
      ))}
    </svg>
  );
}
