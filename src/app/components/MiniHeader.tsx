// Design 2.0 compact header (design/handoff-2/Main.dc.html): once the wheel has scrolled away (330 px), the
// clock, the verdict pill and the city slide in at the top, frosted and tinted by the sky.
import { hm } from '../dayWheel';
import type { SkyTone } from '../sky';
import { VerdictPill, type WheelVerdict } from './DayWheel';
import s from './MiniHeader.module.css';

type Props = { visible: boolean; t: number; verdict: WheelVerdict; statusName: string; city: string; tone: SkyTone };

export function MiniHeader({ visible, t, verdict, statusName, city, tone }: Props) {
  return (
    <div className={s.bar} data-testid="mini-header" data-visible={visible || undefined} data-tone={tone} aria-hidden={!visible}>
      <span className={s.left}>
        <span className={s.clock}>{hm(t)}</span>
        <VerdictPill verdict={verdict} name={statusName} tone={tone} />
      </span>
      <span className={s.city}>{city}</span>
    </div>
  );
}
