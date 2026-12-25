// The family as a kolam (Design 3.0, boards Kolam-*): one line goes round every person and closes. The place at the
// bottom is dotted and open: it is for the next one. A dotted petal is a birth time nobody has given yet. The drawing is
// hidden from a screen reader, which hears a group of links.
import type { CSSProperties } from 'react';
import { useT } from '../i18n';
import { hrefFor } from '../router';
import { Icon } from './Icon';
import { initialOf } from './ProfileChip';
import s from './Kolam.module.css';

export type KolamPerson = { id: string; name: string; /** The birth time is not known. */ open: boolean };

/** The ring holds this many loops besides the open one; of more people it shows nine and a count. */
const MOST = 10;
const W = 390, H = 300, CX = 195, CY = 150;
const RAD = Math.PI / 180;

/** The two strands are r = R ± a·cos(n(θ − θ0)/2): they part around a person and cross between two people. */
function shape(places: number) {
  const n = places + 1;
  const R = n === 1 ? 0 : n === 2 ? 60 : n === 3 ? 76 : 92;
  const a = n === 2 ? 42 : n === 3 ? 38 : n < 6 ? 35 : 31;
  const at = (i: number) => 90 + ((i + 1) * 360) / n; // the last place is always at the bottom
  const xy = (deg: number, r: number) => [CX + r * Math.cos(deg * RAD), CY + r * Math.sin(deg * RAD)] as const;
  const strand = (i: number, side: 1 | -1) => {
    const mid = at(i), half = 180 / n;
    return `M${Array.from({ length: 37 }, (_, k) => {
      const d = mid - half + (half * k) / 18;
      const [x, y] = xy(d, R + side * a * Math.cos((n * (d - mid) * RAD) / 2));
      return `${x.toFixed(1)} ${y.toFixed(1)}`;
    }).join('L')}`;
  };
  return { n, R, at, xy, strand };
}
const SIDES = [1, -1] as const;

type Props = { people: KolamPerson[]; /** Whoever joined since the kolam was last seen: the line goes round them once. */ fresh?: string | undefined; /** The count was tapped: how many are in the ring before it. */ onRest: (shown: number) => void };

export function Kolam({ people, fresh, onRest }: Props) {
  const t = useT();
  const rest = people.length > MOST ? people.length - (MOST - 1) : 0;
  const shown = rest ? people.slice(0, MOST - 1) : people;
  const places = shown.length + (rest ? 1 : 0);
  const g = shape(places);
  const none = g.n === 1;
  const size = none ? 72 : g.n > 6 ? 48 : 54;
  const spot = (i: number): CSSProperties => {
    const [x, y] = none ? [CX, CY] : g.xy(g.at(i), g.R);
    return { left: `${((100 * x) / W).toFixed(2)}%`, top: `${((100 * y) / H).toFixed(2)}%`, width: size, height: size, margin: -size / 2 };
  };
  const dots = none ? Array.from({ length: 8 }, (_, i) => g.xy(i * 45 + 22.5, 86))
    : Array.from({ length: g.n }, (_, i) => g.at(i) + 180 / g.n).flatMap((d) => [g.xy(d, g.R + 21), ...(g.n > 2 && g.n < 7 ? [g.xy(d, g.R - 21)] : [])]);
  const isFresh = (i: number) => !!fresh && shown[i]?.id === fresh;
  const all = Array.from({ length: places }, (_, i) => i);
  return (
    <div className={s.kolam} role="group" aria-label={t('family.title')} data-testid="kolam" data-people={people.length}>
      <svg viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
        {dots.map(([x, y]) => <circle key={`${x.toFixed(1)} ${y.toFixed(1)}`} className={s.pulli} cx={x.toFixed(1)} cy={y.toFixed(1)} r="2.4" />)}
        {all.map((i) => SIDES.map((side) => <path key={`g${i}${side}`} className={s.glow} d={g.strand(i, side)} />))}
        {all.map((i) => SIDES.map((side) => <path key={`l${i}${side}`} className={isFresh(i) ? `${s.line} ${s.draw}` : s.line} pathLength={1} d={g.strand(i, side)} />))}
        {none ? <circle className={s.next} cx={CX} cy={CY} r="58" /> : SIDES.map((side) => <path key={side} className={s.next} d={g.strand(places, side)} />)}
        {g.n > 2 ? (
          <g>
            {shown.map((p, i) => (
              <g key={p.id} transform={`rotate(${(g.at(i) - 90).toFixed(1)} ${CX} ${CY})`}>
                <path className={isFresh(i) ? `${s.petal} ${s.unfold}` : s.petal} data-open={p.open || undefined} d={`M${CX} ${CY + 7}c-9 8-9 18 0 27c9-9 9-19 0-27Z`} />
              </g>
            ))}
            <circle className={s.heart} cx={CX} cy={CY} r="4.5" />
          </g>
        ) : null}
      </svg>
      {shown.map((p, i) => (
        <a key={p.id} href={hrefFor('family', p.id, 'reveal')} data-testid="kolam-person" className={isFresh(i) ? `${s.person} ${s.arrive}` : s.person} style={spot(i)} data-small={g.n > 6 || undefined} data-tight={g.n > 8 || undefined}
          aria-label={p.open ? `${p.name}, ${t('family.approxTimeUnknown')}` : p.name}>{initialOf(p.name)}</a>
      ))}
      {rest ? <button type="button" className={`${s.person} ${s.rest}`} style={spot(places - 1)} data-tight data-testid="kolam-rest" aria-label={t('kolam.rest', { n: String(rest) })} onClick={() => onRest(shown.length)}>+{rest}</button> : null}
      <a href={hrefFor('family', 'new')} data-testid="kolam-add" aria-label={t('family.add')} className={none ? `${s.add} ${s.first}` : s.add} style={spot(places)}><Icon name="plus" size={none ? 32 : 24} /></a>
    </div>
  );
}
