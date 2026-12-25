// The verdict as a round stamp, Telugu over English, pressed on at a slight angle (Design 3.0). It says good or mixed
// and nothing else: there is no stamp for a bad time.
import te from '../../content/te.json';
import en from '../../content/en.json';
import { useT } from '../i18n';
import s from './VerdictStamp.module.css';

export function VerdictStamp({ status }: { status: 'good' | 'mixed' }) {
  const t = useT();
  return (
    <span className={s.stamp} data-land data-testid="verdict-stamp" data-status={status} role="img" aria-label={t(`status.${status}`)}>
      <span className={s.te} lang="te" aria-hidden="true">{te[`status.${status}`]}</span>
      <span className={s.en} lang="en" aria-hidden="true">{en[`status.${status}`]}</span>
    </span>
  );
}
