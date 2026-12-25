// "Whose day" on Today (Design 3.0): the person by name, the family as dots with a mark each, one calm line, and the two
// readings behind it (tarabalam and chandrabalam), which open in place. Rahu kalam and the good time are the town's, the
// same for everyone, so they stay on the wheel, the timeline and the good-time card.
// Marks and lines come from the engine (dayGlance); this picks the part of the day that is running.
import { lazy, Suspense, useState } from 'react';
import type { DayGlance, DayGlanceSegment, DayMark as Mark, LocalTime } from '../../engine/api';
import { askBirthOf } from '../askStore';
import { useDayGlance } from '../hooks/useDay';
import { useName, useT, type MessageKey } from '../i18n';
import { activeProfile, approxKey, relationChoice, useProfiles } from '../profiles';
import type { Place } from '../places';
import { useSettings } from '../store/settings';
import { DayMark, MARK_KEY } from './DayMark';
import { FamilyDots } from './FamilyDots';
import { Icon } from './Icon';
import { TodayInvite } from './TodayInvite';
import s from './YourDay.module.css';

// The sheets carry the look of the asking screens: fetched on a tap, not with Today.
const ElderSheet = lazy(() => import('./ElderSheet').then((m) => ({ default: m.ElderSheet })));

type Props = {
  /** Null while the panchangam day is being worked out. */
  date: string | null;
  place: Place;
  nowJd: number;
  /** False on a day the reader picked, which is read from its sunrise and is not called today. */
  live: boolean;
  /** End of the panchangam day (JD), so "until" is said only of a change within it. */
  endJd: number;
  /** "15:30", or "01:47 night" when the time falls after midnight. */
  timeWords: (x: LocalTime) => string;
};

const hm = (x: LocalTime) => x.time.slice(0, 5);

/** The part of the day running now, else the one at sunrise. */
function current<S extends { start: LocalTime; end: LocalTime }>(parts: S[], nowJd: number): S | undefined {
  return parts.find((x) => nowJd >= x.start.jdUt && nowJd < x.end.jdUt) ?? parts[0];
}

/** The calm line for a part of the day. A line says "until" when the day weakens later, so it never promises too much. */
export function lineOf(g: DayGlanceSegment): { key: MessageKey; vars?: Record<string, string> } {
  if (g.line === 'gentle') return g.betterFrom ? { key: 'glance.line.gentle.until', vars: { time: hm(g.betterFrom) } } : { key: 'glance.line.gentle' };
  if (g.weakerFrom) return { key: `glance.line.${g.line}.until`, vars: { time: hm(g.weakerFrom) } };
  return { key: g.turned ? 'glance.line.turned' : `glance.line.${g.line}` };
}

export function YourDay({ date, place, nowJd, live, endJd, timeWords }: Props) {
  const t = useT();
  const lang = useSettings((st) => st.lang);
  const loaded = useProfiles((st) => st.loaded);
  const profiles = useProfiles((st) => st.profiles);
  const person = useProfiles(activeProfile);
  const setActive = useProfiles((st) => st.setActive);
  const glance = useDayGlance(profiles, date, place);
  const [open, setOpen] = useState(false);
  const [elder, setElder] = useState(false);
  const [switched, setSwitched] = useState(false);
  if (!loaded) return null;
  if (!person) return <TodayInvite />;

  const by = glance.status === 'ready' ? glance.by : {};
  const marks: Record<string, Mark> = Object.fromEntries(Object.entries(by).flatMap(([id, g]) => { const now = current(g.segments, nowJd); return now ? [[id, now.mark]] : []; }));
  const mine = by[person.id];
  const now = mine && current(mine.segments, nowJd);
  const until = (x: { end: LocalTime }) => (x.end.jdUt < endJd ? ` · ${t('today.until', { time: timeWords(x.end) })}` : '');
  // Telugu has "your day" for the reader; everyone else goes by name.
  const title = lang === 'te' && person.relation === 'self' ? t('today.yourDay') : t('today.dayOf', { name: person.name });
  const line = now && lineOf(now);
  const approx = approxKey(person.birth);
  const fade = switched ? s.fade : undefined;

  return (
    <section className={s.section} aria-labelledby="yourday-h" data-testid="your-day" aria-busy={glance.status === 'loading' || undefined}>
      <div className={profiles.length > 3 ? `${s.head} ${s.stacked}` : s.head}>
        <h2 className={fade ? `${s.h2} ${fade}` : s.h2} key={person.id} id="yourday-h" data-testid="person-title">{title}</h2>
        <FamilyDots people={profiles} activeId={person.id} marks={marks} onPick={(id) => { if (id !== person.id) setSwitched(true); void setActive(id); }} />
      </div>
      {!person.birth ? (
        <button type="button" className={s.addBirth} data-testid="day-add-birth" onClick={() => askBirthOf(person)}><Icon name="plus" size={18} />{t('family.addBirth')}</button>
      ) : (
        <>
          <div className={s.calm}>
            {line && now ? (
              <>
                {/* On a day picked from the calendar the word stands alone: the line speaks of today. */}
                <p className={fade ? `${s.line} ${fade}` : s.line} key={person.id} data-testid="calm-line">{live ? t(line.key, line.vars) : `${t(MARK_KEY[now.mark])}${until(now)}`}</p>
                <button type="button" className={s.why} data-testid="why" aria-expanded={open} aria-controls="why-lines" onClick={() => setOpen(!open)}>
                  {t('match.why')}<span className={s.chev} data-open={open || undefined}><Icon name="chevron-down" size={18} /></span>
                </button>
              </>
            ) : glance.status === 'loading' ? <i className={s.bar} /> : null}
          </div>
          {approx ? (
            <div className={s.approx} data-testid="approx">
              <span className={s.approxWords}><Icon name="clock" size={17} />{t(approx)}</span>
              {person.birth.timeKnown ? null : <button type="button" className={s.elder} data-testid="ask-elder" onClick={() => setElder(true)}>{t('ask.elder')}</button>}
            </div>
          ) : null}
          {open && mine ? <WhyLines glance={mine} nowJd={nowJd} until={until} /> : null}
        </>
      )}
      {elder ? <Suspense fallback={null}><ElderSheet relation={relationChoice(person)} gender={person.gender} onClose={() => setElder(false)} /></Suspense> : null}
    </section>
  );
}

function WhyLines({ glance, nowJd, until }: { glance: DayGlance; nowJd: number; until: (x: { end: LocalTime }) => string }) {
  const t = useT();
  const name = useName();
  const tb = current(glance.tarabalam, nowJd), c = current(glance.chandrabalam, nowJd);
  const row = (title: string, good: boolean, text: string, more: string) => {
    const mark: Mark = good ? 'good' : 'gentle';
    return (
      <div className={s.row}>
        <div className={s.rowHead}><b className={s.rowTitle}>{title}</b><span className={s.rowMark}><DayMark mark={mark} />{t(MARK_KEY[mark])}</span></div>
        <p className={s.rowText}>{more ? text.replace(/\.$/, '') : text}{more}</p>
      </div>
    );
  };
  return (
    <div className={s.lines} id="why-lines" data-testid="why-lines">
      {tb ? row(t('today.tarabalam'), tb.reading.status === 'good', t('today.taraText', { count: String(tb.reading.reasons[0]?.values.count ?? ''), tara: name(tb.reading.tara.name) }), until(tb)) : null}
      {c ? row(t('today.chandrabalam'), c.reading.status === 'good', t('today.chandraText', { house: String(c.reading.house) }), until(c)) : null}
    </div>
  );
}
