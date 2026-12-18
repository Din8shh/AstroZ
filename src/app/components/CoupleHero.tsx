// Design 2.0 match header (design/handoff-2/Match.dc.html): two avatars with name and birth star · pada, joined by
// a dashed arc that a small star travels along. The arc is a circle of radius 200 through both avatars, so the
// star moves by rotation alone (transform only); under Reduce Motion it rests at the top of the arc.
import type { CSSProperties } from 'react';
import { firstLetter } from '../lotus';
import s from './CoupleHero.module.css';

export type CouplePerson = { name: string; star: string };

export function CoupleHero({ people }: { people: [CouplePerson, CouplePerson] }) {
  return (
    <div className={s.row}>
      <svg className={s.arc} width="390" height="112" viewBox="0 0 390 112" aria-hidden="true">
        <path d="M88 96A200.2 200.2 0 0 1 302 96" />
      </svg>
      <div className={s.orbit} aria-hidden="true">
        <svg className={s.star} width="18" height="18" viewBox="-9 -9 18 18"><path d="M0 -8l2 6 6 2-6 2-2 6-2-6-6-2 6-2Z" /></svg>
      </div>
      {people.map((p, i) => (
        <div key={i} className={s.person} data-side={i ? 'groom' : 'bride'} style={{ '--d': `${150 + i * 120}ms` } as CSSProperties}>
          <span className={s.avatar} aria-hidden="true">{firstLetter(p.name)}</span>
          <span className={s.name}>{p.name}</span>
          <span className={s.star2}>{p.star}</span>
        </div>
      ))}
    </div>
  );
}
