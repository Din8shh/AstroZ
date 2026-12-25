// The date as on a tear-off calendar (Design 3.0): the day large in kumkum, the weekday always in Telugu, and the
// month, tithi and nakshatra of the moment. The whole block opens the date picker.
import type { DayPanchangam } from '../../engine/api';
import { chipDate, longDate, monthTitle, weekdayName } from '../dates';
import { useName, useT } from '../i18n';
import { useSettings } from '../store/settings';
import { Icon } from './Icon';
import s from './DateBlock.module.css';

type Props = {
  date: string;
  /** Null while the day is calculating. */
  day: DayPanchangam | null;
  /** Names running at the wheel's time. */
  tithi: string | null;
  nakshatra: string | null;
  /** Before sunrise, on the day that is still running: the sunrise that ends it, "06:43". */
  until: string | null;
  onDate: (date: string) => void;
};

export function DateBlock({ date, day, tithi, nakshatra, until, onDate }: Props) {
  const t = useT();
  const name = useName();
  const lang = useSettings((st) => st.lang);
  const masa = day ? [day.masa.adhika ? t('today.adhika') : '', day.masa.kshaya ? t('today.kshaya') : '', name(day.masa.name)].filter(Boolean).join(' ') : null;
  return (
    <div className={s.block} data-testid="date-block">
      <h1 className="az-sr">{t('nav.today')}, {longDate(date, lang)}</h1>
      <span className="az-sr" data-testid="today-date">{chipDate(date, lang)}</span>
      <span className={s.day} aria-hidden="true">{Number(date.slice(8))}</span>
      <span className={s.words}>
        <span className={s.vara} lang="te">{day?.vara.name.te ?? weekdayName(date, 'te')}</span>
        <span className={s.month}>{lang === 'te' ? '' : `${weekdayName(date, lang)} · `}{monthTitle(date.slice(0, 7), lang)}</span>
        {until ? <span className={s.month} data-testid="day-until">{t('today.until', { time: until })} · {t('today.sunrise')}</span> : null}
        <span className={s.angas}>{masa ? [masa, tithi, nakshatra].filter(Boolean).join(' · ') : <i className={s.bar} />}</span>
      </span>
      <span className={s.icon}><Icon name="calendar" size={18} /></span>
      <input className={s.input} type="date" aria-label={t('today.date')} value={date} onChange={(e) => { if (e.target.value) onDate(e.target.value); }} />
    </div>
  );
}
