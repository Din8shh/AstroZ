// Five stars joined by a line: the only progress mark of the asking flow. Answered stars are lit, the one being
// asked for is ringed. The same five stars become the birth star's pattern at the end (AskScreen, settle).
import { useT } from '../i18n';
import { star4 } from '../skyShapes';
import s from './AskProgress.module.css';

export const PROGRESS_STARS: readonly (readonly [number, number])[] = [[10, 24], [42, 11], [75, 25], [108, 9], [140, 20]];

export function AskProgress({ done, at }: { done: boolean[]; at: number }) {
  const t = useT();
  return (
    <svg className={s.svg} data-testid="ask-progress" width="150" height="36" viewBox="0 0 150 36" role="img" aria-label={t('ask.progress', { done: String(done.filter(Boolean).length) })}>
      {PROGRESS_STARS.slice(1).map(([x, y], i) => {
        const [x0, y0] = PROGRESS_STARS[i]!;
        const lit = done[i] && done[i + 1];
        return <path key={i} d={`M${x0} ${y0}L${x} ${y}`} className={lit ? s.lit : s.line} />;
      })}
      {PROGRESS_STARS.map(([x, y], i) => (
        <g key={i}>
          {done[i] ? <path d={star4(x, y, 10)} className={s.star} /> : <circle cx={x} cy={y} r="3.6" className={s.open} />}
          {i === at ? <><circle cx={x} cy={y} r="10.5" className={s.at} /><circle cx={x} cy={y} r="10" className={s.ring} /></> : null}
        </g>
      ))}
    </svg>
  );
}
