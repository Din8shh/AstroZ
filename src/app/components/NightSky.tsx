// The still star field behind Design 3.0's asking screens, from a fixed seed so every visit shows the same sky.
// Stars that would sit under text are left out (`quiet`, boxes in the board's 390 px width).
import { useMemo } from 'react';
import { seeded } from '../skyShapes';
import s from './NightSky.module.css';

type Box = readonly [number, number, number, number];
const QUIET: Box[] = [[16, 62, 374, 356], [40, 590, 350, 690], [60, 776, 372, 834]];

type Props = { seed: number; count?: number; height?: number; opacity?: number; quiet?: readonly Box[] };

export function NightSky({ seed, count = 95, height = 844, opacity = 1, quiet = QUIET }: Props) {
  const stars = useMemo(() => {
    const rnd = seeded(seed);
    return Array.from({ length: count }, () => ({ x: rnd() * 390, y: rnd() * height, r: 0.5 + rnd() * 1.2, t: rnd() }))
      .filter((p) => !quiet.some(([a, b, c, d]) => p.x > a && p.y > b && p.x < c && p.y < d));
  }, [seed, count, height, quiet]);
  return (
    <svg className={s.field} style={{ height, opacity }} viewBox={`0 0 390 ${height}`} preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      {stars.map((p, i) => (
        <circle key={i} cx={p.x.toFixed(1)} cy={p.y.toFixed(1)} r={p.r.toFixed(2)} {...(p.t > 0.6 ? { className: s.tw, style: { animationDelay: `${(-p.t * 4).toFixed(1)}s` } } : { opacity: 0.7 })} />
      ))}
    </svg>
  );
}
