// Design 2.0 Reveal fact tile (handover section 5): label, a segmented ring with the person's segment lit
// (12 rasis, 4 padas or 27 nakshatras), the value and a short source line.
import type { CSSProperties } from 'react';
import { segmentPath } from '../asterism';
import s from './FactTile.module.css';

export type FactId = 'rasi' | 'nakshatra' | 'lagna' | 'nama';

type Props = {
  fact: FactId;
  label: string;
  value: string;
  sub: string;
  /** Ring segments and the lit ones (1-based); an empty list draws an empty ring. */
  segments: 4 | 12 | 27;
  lit: number[];
  delay: number;
  /** Test ids kept from the first Reveal on the value and the source line. */
  valueTestId?: string;
  subTestId?: string;
};

export function FactTile({ fact, label, value, sub, segments, lit, delay, valueTestId, subTestId }: Props) {
  return (
    <div className={s.tile} data-testid="fact-tile" data-fact={fact} style={{ '--d': `${delay}ms` } as CSSProperties}>
      <div className={s.top}>
        <span className={s.label}>{label}</span>
        <SegmentRing n={segments} lit={lit} />
      </div>
      <span className={s.value} data-testid={valueTestId}>{value}</span>
      <span className={s.sub} data-testid={subTestId}>{sub}</span>
    </div>
  );
}

export function SegmentRing({ n, lit }: { n: number; lit: number[] }) {
  return (
    <svg className={s.ring} width="30" height="30" viewBox="-15 -15 30 30" aria-hidden="true">
      {Array.from({ length: n }, (_, i) => <path key={i} d={segmentPath(i, n)} data-lit={lit.includes(i + 1) || undefined} />)}
    </svg>
  );
}
