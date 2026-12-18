// Design 2.0 ashtakoota lotus (handover section 5, design/handoff-2/Match.dc.html). Eight petals, one per koota in
// order Varna … Nadi, each filled in proportion to its points; the total counts up in the centre. Petals are
// buttons: tapping one selects that koota for the detail card, tapping it again clears the selection.
// Points come from the engine's match reading; this component only draws them.
import { useEffect, useId, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { prefersReducedMotion } from '../hooks/useDayTime';
import { countUp, fillRadius, formatScore, labelPoint, LC, LOTUS, petalPath, petalRotation, SPARKS, veinPath } from '../lotus';
import s from './KootaLotus.module.css';

export type LotusKoota = { id: string; points: number; max: number; label: string };

type Props = {
  kootas: LotusKoota[];
  score: number;
  /** Accessible name of the whole flower, e.g. "26 of 36 gunas". */
  label: string;
  /** "of 36 gunas", under the number. */
  ofLabel: string;
  selected: string | null;
  onSelect: (id: string | null) => void;
};

/** The centre number: counts 0 → score from 700 ms over 1.5 s; lands at once under Reduce Motion. */
function ScoreCount({ score }: { score: number }) {
  const [n, setN] = useState(() => (prefersReducedMotion() ? score : 0));
  useEffect(() => {
    if (prefersReducedMotion()) { setN(score); return; }
    const t0 = performance.now() + 700;
    let raf = 0;
    const step = (ts: number) => {
      const v = countUp(score, Math.max(0, ts - t0));
      setN(v);
      if (v !== score) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [score]);
  return <div className={s.score} data-testid="guna-score">{formatScore(n)}</div>;
}

export function KootaLotus({ kootas, score, label, ofLabel, selected, onSelect }: Props) {
  const uid = useId().replace(/:/g, '');
  const pick = (id: string) => onSelect(selected === id ? null : id);
  const onKey = (e: KeyboardEvent, id: string) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(id); }
  };
  return (
    <div className={s.lotus} role="group" aria-label={label}>
      <svg viewBox={`0 0 ${LOTUS} ${LOTUS}`} width={LOTUS} height={LOTUS} className={s.svg}>
        <defs>
          <radialGradient id={`${uid}-pink`} cx={LC} cy={LC} r={160} gradientUnits="userSpaceOnUse">
            <stop offset="0.25" stopColor="var(--az-lotus-base)" />
            <stop offset="0.7" stopColor="var(--az-lotus-tip)" />
            <stop offset="1" stopColor="#FFC2CF" />
          </radialGradient>
          <radialGradient id={`${uid}-aura`}>
            <stop offset="0" stopColor="var(--az-lotus-tip)" stopOpacity="0.35" />
            <stop offset="1" stopColor="var(--az-lotus-tip)" stopOpacity="0" />
          </radialGradient>
          {kootas.map((k, i) => <clipPath key={k.id} id={`${uid}-c${i}`}><path d={petalPath(k.max)} /></clipPath>)}
        </defs>
        <circle cx={LC} cy={LC} r={150} fill={`url(#${uid}-aura)`} className={s.aura} aria-hidden="true" />
        {kootas.map((k, i) => {
          const on = selected === k.id;
          return (
            <g key={k.id} transform={`rotate(${petalRotation(i)} ${LC} ${LC})`} className={s.petalSlot}
              data-dim={selected !== null && !on ? 'true' : undefined}>
              <g className={s.bloom} style={{ '--d': `${150 + 110 * i}ms` } as CSSProperties}>
                {/* The fill sits outside the button so the button's box is the petal outline, not the fill circle. */}
                <g clipPath={`url(#${uid}-c${i})`} className={s.noHit} aria-hidden="true">
                  <circle cx={LC} cy={LC} r={fillRadius(k.points, k.max)} fill={`url(#${uid}-pink)`} className={s.fill}
                    style={{ '--d': `${700 + 140 * i}ms` } as CSSProperties} />
                </g>
                <g role="button" tabIndex={0} aria-pressed={on} aria-label={k.label} className={s.petal}
                  data-testid="koota-petal" data-koota={k.id} data-points={k.points}
                  onClick={() => pick(k.id)} onKeyDown={(e) => onKey(e, k.id)}>
                  <path d={petalPath(k.max)} className={s.outline} data-on={on ? 'true' : undefined} data-zero={k.points === 0 ? 'true' : undefined} />
                  <path d={veinPath(k.max)} className={s.vein} />
                </g>
              </g>
            </g>
          );
        })}
        <g className={s.noHit} aria-hidden="true">
          <circle cx={LC} cy={LC} r={47} className={s.disc} />
          <circle cx={LC} cy={LC} r={47} className={s.ring} />
          {SPARKS.map((k, i) => (
            <circle key={i} cx={LC} cy={LC} r={3} className={k.gold ? `${s.spark} ${s.sparkGold}` : s.spark}
              style={{ '--bx': `${k.x}px`, '--by': `${k.y}px` } as CSSProperties} />
          ))}
        </g>
      </svg>
      {kootas.map((k, i) => {
        const p = labelPoint(i, k.max);
        return (
          <span key={k.id} className={s.points} aria-hidden="true" data-on={selected === k.id ? 'true' : undefined}
            style={{ left: p.x, top: p.y, '--d': `${900 + 140 * i}ms` } as CSSProperties}>
            {formatScore(k.points)}/{k.max}
          </span>
        );
      })}
      <div className={s.centre} aria-hidden="true">
        <ScoreCount score={score} />
        <div className={s.of}>{ofLabel}</div>
      </div>
    </div>
  );
}
