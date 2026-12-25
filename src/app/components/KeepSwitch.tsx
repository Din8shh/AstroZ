// "Keep on Today" (Design 3.0, board Kept-From): a switch on the answer itself, off until the person turns it on.
import { useT, type MessageKey } from '../i18n';
import { useKept, type Kept } from '../keptStore';
import s from './KeepSwitch.module.css';

type Props = {
  item: Kept;
  /** On a paper card, not on the dark one. */
  paper?: boolean;
  /** A date that is only shown on Today and not counted down to: it says so, switched on or off. */
  shown?: boolean;
};

export function KeepSwitch({ item, paper, shown }: Props) {
  const t = useT();
  const sub = (kept: boolean): MessageKey => (shown ? 'kept.keep.end' : kept ? 'kept.keep.on' : 'kept.keep.off');
  const on = useKept((st) => st.items.some((x) => x.id === item.id));
  return (
    <button type="button" role="switch" aria-checked={on} className={paper ? `${s.row} ${s.paper}` : s.row} data-testid="keep-switch"
      onClick={() => (on ? useKept.getState().drop(item.id) : useKept.getState().keep(item))}>
      <span className={s.words}>
        <b className={s.title}>{t('kept.keep')}</b>
        <span className={s.sub}>{t(sub(on))}</span>
      </span>
      <span className={s.track} aria-hidden="true"><i className={s.knob} /></span>
    </button>
  );
}
