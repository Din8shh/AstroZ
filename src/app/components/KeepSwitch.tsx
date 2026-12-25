// "Keep on Today" (Design 3.0, board Kept-From): a switch on the answer itself, off until the person turns it on.
import { useT } from '../i18n';
import { useKept, type Kept } from '../keptStore';
import s from './KeepSwitch.module.css';

export function KeepSwitch({ item, paper }: { item: Kept; /** On a paper card, not on the dark one. */ paper?: boolean }) {
  const t = useT();
  const on = useKept((st) => st.items.some((x) => x.id === item.id));
  return (
    <button type="button" role="switch" aria-checked={on} className={paper ? `${s.row} ${s.paper}` : s.row} data-testid="keep-switch"
      onClick={() => (on ? useKept.getState().drop(item.id) : useKept.getState().keep(item))}>
      <span className={s.words}>
        <b className={s.title}>{t('kept.keep')}</b>
        <span className={s.sub}>{t(on ? 'kept.keep.on' : 'kept.keep.off')}</span>
      </span>
      <span className={s.track} aria-hidden="true"><i className={s.knob} /></span>
    </button>
  );
}
