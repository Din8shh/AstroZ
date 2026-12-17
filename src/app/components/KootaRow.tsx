// Design 2.0 koota row (design/handoff-2/Match.dc.html): name, a points bar and the points. The row's main button
// selects the koota, sharing the selection with the lotus; the round Why? button opens the koota's Why sheet.
import { Icon } from './Icon';
import { formatScore } from '../lotus';
import s from './KootaRow.module.css';

type Props = {
  name: string;
  points: number;
  max: number;
  selected: boolean;
  onSelect: () => void;
  whyLabel: string;
  onWhy: () => void;
};

export function KootaRow({ name, points, max, selected, onSelect, whyLabel, onWhy }: Props) {
  const pct = max > 0 ? Math.round((points / max) * 100) : 0;
  return (
    <div className={s.row} data-testid="koota-row" data-selected={selected ? 'true' : undefined}>
      <button type="button" className={s.pick} aria-pressed={selected} onClick={onSelect}>
        <span className={s.name}>{name}</span>
        <span className={s.track} aria-hidden="true">
          <span className={points >= max ? `${s.bar} ${s.full}` : s.bar} style={{ transform: `scaleX(${pct / 100})` }} />
        </span>
        <span className={s.pts}>{formatScore(points)}/{max}</span>
      </button>
      <button type="button" className={s.why} aria-label={whyLabel} title={whyLabel} onClick={onWhy}><Icon name="why" size={20} /></button>
    </div>
  );
}
