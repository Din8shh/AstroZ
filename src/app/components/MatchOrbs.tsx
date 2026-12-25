// The two people of a match in the night sky (Design 3.0, boards Pick-* and Quick-*): each an orb holding their
// star's pattern, joined by a garland in muggu line that closes when both are in.
import type { CSSProperties } from 'react';
import { StarPattern } from './StarPattern';
import { Icon } from './Icon';
import { initialOf } from './ProfileChip';
import { star4 } from '../skyShapes';
import n from '../styles/night.module.css';
import s from './MatchOrbs.module.css';

export type Orb = {
  label: string;
  /** Absent: the place is empty. */
  name?: string | undefined;
  /** Star to draw; the first letter of the name stands in until it is known. */
  nakshatra?: number | undefined;
  sub?: string | undefined;
  /** An empty place that opens quick add, and whether it is the one being asked for. */
  onAdd?: (() => void) | undefined;
  addLabel?: string;
  hot?: boolean;
};

type Props = { bride: Orb; groom: Orb; size: 96 | 118 | 124 | 126; /** Both are in: the garland closes. */ joined: boolean };

export function MatchOrbs({ bride, groom, size, joined }: Props) {
  return (
    <div className={s.row} style={{ '--orb': `${size}px` } as CSSProperties}>
      <OrbView orb={bride} role="bride" size={size} />
      <Garland closed={joined} size={size} />
      <OrbView orb={groom} role="groom" size={size} />
    </div>
  );
}

function OrbView({ orb, role, size }: { orb: Orb; role: 'bride' | 'groom'; size: number }) {
  const dots = (
    <svg className={s.dots} viewBox="0 0 120 120" aria-hidden="true">
      {orb.hot ? <circle className={s.pulse} cx="60" cy="60" r="52" /> : null}
      <circle cx="60" cy="60" r="57" fill="rgba(207,200,255,.07)" stroke={orb.hot ? 'var(--az-sun)' : '#CFC8FF'} strokeWidth="1.8" strokeDasharray="1 7" strokeLinecap="round" />
      {orb.onAdd ? null : <path d={star4(60, 60, 12)} fill="none" stroke="#CFC8FF" strokeWidth="1.5" />}
    </svg>
  );
  return (
    <div className={s.orb} data-testid={`orb-${role}`}>
      {orb.name ? (
        <div className={`${s.ball} ${s[role]}`}>
          {orb.nakshatra ? <StarPattern key={orb.nakshatra} nakshatra={orb.nakshatra} width={size} height={size * 0.62} line={3} starScale={1.7} /> : <span className={s.initial}>{initialOf(orb.name)}</span>}
        </div>
      ) : orb.onAdd ? (
        <button type="button" className={s.empty} aria-label={`${orb.label}: ${orb.addLabel}`} onClick={orb.onAdd}>{dots}<Icon name="plus" size={34} /></button>
      ) : <div className={s.empty}>{dots}</div>}
      <div className={`${n.t16} ${n.b6} ${s.name}`}>{orb.name ?? orb.label}</div>
      <div className={`${n.t13} ${s.sub}`}>{orb.name ? orb.sub ?? orb.label : null}</div>
    </div>
  );
}

function Garland({ closed, size }: { closed: boolean; size: number }) {
  const w = 184 - size, x = (f: number) => (w * f).toFixed(1);
  return (
    <svg className={s.garland} width={w} height="64" viewBox={`0 0 ${w} 64`} aria-hidden="true">
      {closed ? (
        <>
          <path key="closed" className={s.line} pathLength={1} d={`M0 34C${x(0.18)} 30 ${x(0.3)} 46 ${x(0.5)} 46S${x(0.86)} 14 ${x(0.5)} 14 ${x(0.3)} 46 ${x(0.5)} 46 ${x(0.82)} 30 ${w} 34`} />
          <path className={s.knot} d={star4(w / 2, 27, 8)} />
          <circle cx={w / 2} cy="6" r="2" fill="#FFF6E6" /><circle cx={w / 2} cy="54" r="2" fill="#FFF6E6" />
        </>
      ) : <path d={`M2 34C${x(0.16)} 18 ${x(0.34)} 18 ${x(0.5)} 34S${x(0.84)} 50 ${w - 2} 34`} fill="none" stroke="#CFC8FF" strokeWidth="1.5" strokeDasharray="1 6" strokeLinecap="round" />}
    </svg>
  );
}
