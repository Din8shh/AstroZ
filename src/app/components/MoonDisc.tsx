// The Moon of a tithi: lit part from moonPath(), with a soft glow and faint maria. Drawn inside an <svg>.
import { useId } from 'react';
import { moonPath } from '../dayWheel';
import s from './StarPattern.module.css';

type Props = { tithi: number; r: number; x: number; y: number; pop?: boolean };

export function MoonDisc({ tithi, r, x, y, pop = false }: Props) {
  const id = useId(), d = moonPath(tithi, r);
  return (
    <>
      <defs>
        <radialGradient id={id}><stop offset="0" stopColor="#E8E4FF" stopOpacity=".5" /><stop offset="1" stopColor="#9C8CFF" stopOpacity="0" /></radialGradient>
        <clipPath id={`${id}c`}><path d={d} /></clipPath>
      </defs>
      <g transform={`translate(${x} ${y})`}>
        <circle className={s.glow} r={r * 1.9} fill={`url(#${id})`} />
        <circle r={r} fill="#2A2560" stroke="#CFC8FF" strokeOpacity=".45" />
        <g className={pop ? s.star : undefined}>
          <path d={d} fill="#FFF6DD" />
          {r > 30 ? (
            <g clipPath={`url(#${id}c)`} fill="#E9DDBB" opacity=".75">
              <circle cx={r * 0.32} cy={-r * 0.34} r={r * 0.2} /><circle cx={r * 0.55} cy={r * 0.06} r={r * 0.15} />
              <circle cx={r * 0.24} cy={r * 0.42} r={r * 0.12} /><circle cx={-r * 0.4} cy={-r * 0.1} r={r * 0.22} />
            </g>
          ) : null}
        </g>
      </g>
    </>
  );
}
