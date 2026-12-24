// The end of the asking flow (Design 3.0): the five answered stars fly from the header to the places of the birth
// star's own pattern, and its lines draw. Reveal keeps every star where it lands (birthShape, SKY_SHIFT).
import { useMemo, type CSSProperties } from 'react';
import { birthShape, moonSpot, phaseNumber, SKY_SHIFT } from '../asterism';
import type { BirthChart } from '../../engine/api';
import { PROGRESS_STARS } from './AskProgress';
import { MoonDisc } from './MoonDisc';
import { star4 } from '../skyShapes';
import s from './BirthSettle.module.css';

export function BirthSettle({ chart }: { chart: BirthChart }) {
  const shape = useMemo(() => birthShape(chart.moon.nakshatra), [chart]);
  const from = PROGRESS_STARS.map(([x, y]) => [120 + x, 14 + y] as const);
  // Left goes to left, so paths do not cross. A pattern of fewer stars takes two of ours in one place; one of more
  // stars lights the rest as the lines reach them.
  const order = shape.stars.map((_, i) => i).sort((a, b) => shape.stars[a]!.x - shape.stars[b]!.x);
  const landing = from.map((_, k) => order[Math.min(order.length - 1, Math.floor((k * order.length) / from.length))]!);
  const spot = moonSpot(shape);
  const place = (i: number) => { const p = shape.stars[i]!; return [p.x + SKY_SHIFT.x, p.y + SKY_SHIFT.y] as const; };
  return (
    <svg className={s.svg} width="390" height="480" viewBox="0 0 390 480" aria-hidden="true">
      {landing.map((i, k) => {
        const [x, y] = place(i), [fx, fy] = from[k]!, mid = ((fy + y) / 2).toFixed(1);
        return <path key={k} className={s.trail} d={`M${fx} ${fy}C${fx} ${mid} ${x} ${mid} ${x} ${y}`} />;
      })}
      <g transform={`translate(${SKY_SHIFT.x} ${SKY_SHIFT.y})`}>
        {shape.paths.map((p, i) => <path key={i} className={s.line} d={p.d} pathLength={1} style={{ animationDelay: `${600 + i * 200}ms` }} />)}
        <g className={s.late}><MoonDisc tithi={phaseNumber(chart.planets.sun.longitude, chart.moon.longitude)} r={16} x={spot.x} y={spot.y} /></g>
        {shape.stars.map((p, i) => (landing.includes(i) ? null : <circle key={i} className={s.late} cx={p.x} cy={p.y} r={p.r} fill="#FFF3D6" />))}
      </g>
      {landing.map((i, k) => {
        const [x, y] = place(i), [fx, fy] = from[k]!;
        const big = i === shape.bright;
        return (
          <g key={k} className={s.fly} style={{ '--fx': `${(fx - x).toFixed(1)}px`, '--fy': `${(fy - y).toFixed(1)}px`, animationDelay: `${k * 60}ms` } as CSSProperties}>
            <path d={star4(x, y, big ? 18 : 13)} fill={big && shape.stars[i]!.warm ? '#FFB27A' : 'var(--az-sun)'} />
          </g>
        );
      })}
    </svg>
  );
}
