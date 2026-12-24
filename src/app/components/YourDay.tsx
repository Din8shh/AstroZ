// "Whose day" on Today: the person by name, the family as dots, and the two readings that belong to that person
// (tarabalam and chandrabalam), folded until asked for. Rahu kalam and the good time are the town's, the same for everyone, so they stay on
// the wheel, the timeline and the good-time card. Readings come from the engine; this picks the part of the day.
import { useState } from 'react';
import type { LocalTime, StrengthSegment } from '../../engine/api';
import { askBirthOf } from '../askStore';
import { useDayStrength } from '../hooks/useDay';
import { useName, useT } from '../i18n';
import { activeProfile, useProfiles } from '../profiles';
import type { Place } from '../places';
import { useSettings } from '../store/settings';
import { FamilyDots } from './FamilyDots';
import { Icon } from './Icon';
import { StatusChip } from './StatusChip';
import { TodayInvite } from './TodayInvite';
import { WhyLink, WhySheet } from './WhySheet';
import s from './YourDay.module.css';

type Props = {
  /** Null while the panchangam day is being worked out. */
  date: string | null;
  place: Place;
  nowJd: number;
  /** End of the panchangam day (JD), so "until" is said only of a change within it. */
  endJd: number;
};

const hm = (x: LocalTime) => x.time.slice(0, 5);

/** The segment containing now (today), else the one at sunrise. */
function current<R>(segs: StrengthSegment<R>[], nowJd: number): StrengthSegment<R> | undefined {
  return segs.find((x) => nowJd >= x.start.jdUt && nowJd < x.end.jdUt) ?? segs[0];
}

export function YourDay({ date, place, nowJd, endJd }: Props) {
  const t = useT();
  const name = useName();
  const lang = useSettings((st) => st.lang);
  const loaded = useProfiles((st) => st.loaded);
  const profiles = useProfiles((st) => st.profiles);
  const person = useProfiles(activeProfile);
  const setActive = useProfiles((st) => st.setActive);
  const d = person?.derived;
  const strength = useDayStrength(date && person?.birth && d?.nakshatra && d.rasi ? { nakshatra: d.nakshatra, rasi: d.rasi } : null, date ?? '', place);
  const [why, setWhy] = useState(false);
  const [open, setOpen] = useState(false);
  if (!loaded) return null;
  if (!person) return <TodayInvite />;

  const untilNote = (seg: { end: LocalTime }) => (seg.end.jdUt < endJd ? ` ${t('today.until', { time: hm(seg.end) })}` : '');
  // Telugu has "your day" for the reader; everyone else goes by name.
  const title = lang === 'te' && person.relation === 'self' ? t('today.yourDay') : t('today.dayOf', { name: person.name });
  const many = profiles.length > 3;
  const ready = strength.status === 'ready' ? strength.strength : null;
  const c = ready ? current(ready.chandrabalam, nowJd) : undefined;
  const tb = ready ? current(ready.tarabalam, nowJd) : undefined;

  return (
    <section className={s.section} aria-labelledby="yourday-h">
      <div className={many ? `${s.head} ${s.stacked}` : s.head}>
        <h2 className={s.h2} id="yourday-h" data-testid="person-title">{title}</h2>
        <FamilyDots people={profiles} activeId={person.id} onPick={(id) => void setActive(id)} />
      </div>
      {!person.birth ? (
        <button type="button" className={s.addBirth} data-testid="day-add-birth" onClick={() => askBirthOf(person)}><Icon name="plus" size={18} />{t('family.addBirth')}</button>
      ) : c || tb ? (
        <>
        <button type="button" className={s.fold} data-testid="day-lines" aria-expanded={open} aria-controls="your-day" onClick={() => setOpen(!open)}>
          <span>{t('today.chandrabalam')} · {t('today.tarabalam')}</span><span className={s.chev} data-open={open || undefined}><Icon name="chevron-down" size={20} /></span>
        </button>
        {open ? <div className={s.card} id="your-day" data-testid="your-day">
          {c ? (
            <div className={s.row}>
              <div className={s.rowHead}><span className={s.rowTitle}>{t('today.chandrabalam')}</span><StatusChip status={c.reading.status} /></div>
              <p className={s.rowText}>{t('today.chandraText', { house: String(c.reading.house) })}{untilNote(c)}</p>
            </div>
          ) : null}
          {tb ? (
            <div className={s.row}>
              <div className={s.rowHead}><span className={s.rowTitle}>{t('today.tarabalam')}</span><StatusChip status={tb.reading.status} /></div>
              <p className={s.rowText}>
                {t('today.taraText', { count: String(tb.reading.reasons[0]?.values.count ?? ''), tara: name(tb.reading.tara.name) })}{untilNote(tb)}
              </p>
            </div>
          ) : null}
          <div className={s.foot}>
            {person.birth.timeKnown ? <span /> : <span className={s.approx}><Icon name="clock" size={16} />{t('approx')}</span>}
            <WhyLink label={t('match.why')} onClick={() => setWhy(true)} />
          </div>
        </div> : null}
        </>
      ) : null}
      {why ? <WhySheet title={title} kicker={t('why.kicker')} closeLabel={t('form.close')} method={t('today.whyYourDay')} onClose={() => setWhy(false)} /> : null}
    </section>
  );
}
