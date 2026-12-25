// "Keep on Today" (Design 3.0, board Kept-From): a switch on the answer itself, off until the person turns it on.
import { useT } from '../i18n';
import { useKept, type Kept } from '../keptStore';
import { SwitchRow } from './SwitchRow';

type Props = {
  item: Kept;
  /** On a paper card, not on the dark one. */
  paper?: boolean;
  /** A date that is only shown on Today and not counted down to: it says so, switched on or off. */
  shown?: boolean;
};

export function KeepSwitch({ item, paper, shown }: Props) {
  const t = useT();
  const on = useKept((st) => st.items.some((x) => x.id === item.id));
  const { keep, drop } = useKept.getState();
  return <SwitchRow testId="keep-switch" paper={paper} title={t('kept.keep')} sub={t(shown ? 'kept.keep.end' : on ? 'kept.keep.on' : 'kept.keep.off')} on={on} onChange={(yes) => void (yes ? keep(item) : drop(item.id))} />;
}
