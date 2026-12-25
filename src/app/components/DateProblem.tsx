// A birth date that cannot exist, said plainly with the date that can (Design 3.0). Nothing shows for a date that is
// fine or not finished yet.
import type { ReactNode } from 'react';
import type { DateCheck, DateParts } from '../birthDate';
import { monthName, shortDayMonth } from '../dates';
import { useT } from '../i18n';
import { useSettings } from '../store/settings';
import { CautionIcon } from './SkyGlyphs';
import n from '../styles/night.module.css';

export const Fix = ({ id, children }: { id: string; children: ReactNode }) => <div className={n.fix} style={{ marginTop: 10 }} id={id} role="status"><CautionIcon />{children}</div>;

type Props = { id: string; check: DateCheck; parts: DateParts; onFix: (date: string) => void };

export function DateProblem({ id, check, parts, onFix }: Props) {
  const t = useT();
  const lang = useSettings((st) => st.lang);
  if (check.state === 'bad') return <Fix id={id}><span>{t('form.dateError')}</span></Fix>;
  if (check.state !== 'fix') return null;
  return (
    <Fix id={id}>
      <span>{check.why === 'day' ? t('ask.date.fixMonth', { month: monthName(check.date, lang), year: parts.y, n: String(check.lastDay) }) : t('ask.date.fixSwap', { n: String(check.month) })}</span>
      <button type="button" className={n.chip} data-testid="ask-fix" onClick={() => onFix(check.date)}>{t('ask.date.use', { date: shortDayMonth(check.date, lang) })}</button>
    </Fix>
  );
}

/** How many boxes, from the first, hold the mistake. */
export const wrongBoxes = (check: DateCheck) => (check.state === 'fix' ? 2 : check.state === 'bad' ? 3 : 0);
