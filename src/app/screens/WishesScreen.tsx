// The Ask tab (Design 3.0, boards Ask-*): one question, "What's on your mind?", and two moods. Planning is festive and
// stands under the night; On your mind is first light, calm, with questions that never answer on the card. Both fit one
// view. The mood and the person last through the visit; neither goes into the route.
import type { ReactNode } from 'react';
import { AppHeader } from '../components/AppHeader';
import { Icon } from '../components/Icon';
import { MindCard } from '../components/MindCard';
import { NightSky } from '../components/NightSky';
import { OfflineBanner } from '../components/OfflineBanner';
import { PlanCard } from '../components/PlanCard';
import { Horizon } from '../components/SkyBackdrop';
import { chipDate, daysBetween, shortDate, todayIn } from '../dates';
import { usePlace } from '../hooks/useDay';
import { useT, type MessageKey } from '../i18n';
import { keptHref, openKept } from '../keptLink';
import { keptNow, useKept, type KeptMuhurtham } from '../keptStore';
import { formatScore } from '../lotus';
import { useMatch } from '../matchStore';
import { useMind, type Mood } from '../mindStore';
import { activeProfile, useProfiles } from '../profiles';
import { hrefFor } from '../router';
import { useSettings } from '../store/settings';
import n from '../styles/night.module.css';
import s from './Wishes.module.css';

const QUIET = [[12, 62, 378, 218]] as const;

export function WishesScreen() {
  const t = useT();
  const mood = useMind((st) => st.mood);
  const mind = mood === 'mind';
  return (
    <main className={s.main} id="main" data-mood={mood}>
      <div className={s.sky} aria-hidden="true">
        <div className={s.night}><NightSky seed={41} count={60} height={330} opacity={0.9} quiet={QUIET} /></div>
        <div className={s.light} data-on={mind || undefined}><Horizon fill="rgba(74, 44, 74, 0.24)" height={84} bottom={78} /></div>
      </div>
      <div className={s.head}><AppHeader sky /><OfflineBanner /></div>
      <h1 className={s.title}>{t('ask.title')}</h1>
      <MoodSwitch mood={mood} />
      <People mind={mind} />
      {mind ? <Mind /> : <Planning />}
    </main>
  );
}

/** Two moods of one tab. The dot says once that the second is there. */
function MoodSwitch({ mood }: { mood: Mood }) {
  const t = useT();
  const seen = useSettings((st) => st.mindSeen);
  const link = (to: Mood, label: ReactNode) => (
    <a href={hrefFor('wishes')} aria-current={to === mood ? 'true' : undefined} onClick={(e) => {
      e.preventDefault();
      useMind.getState().setMood(to);
      if (to === 'mind') useSettings.getState().setMindSeen();
    }}>{label}</a>
  );
  return (
    <nav className={s.switch} aria-label={t('ask.title')} data-testid="mood-switch">
      {link('plan', t('ask.plan'))}
      {link('mind', <>{t('mind.title')}{seen ? null : <><i className={s.dot} data-testid="mind-dot" aria-hidden="true" /><span className="az-sr">{t('ask.new')}</span></>}</>)}
    </nav>
  );
}

/** Everyone saved on this phone: tap to ask about them, or add one. */
function People({ mind }: { mind: boolean }) {
  const t = useT();
  const people = useProfiles((st) => st.profiles);
  const active = useProfiles(activeProfile);
  const setActive = useProfiles((st) => st.setActive);
  const plus = <Icon name="plus" size={20} />;
  if (!people.length) {
    return (
      <a className={s.addFirst} href={hrefFor('family', 'new')} data-testid="ask-add">
        <span className={`${n.rnd} ${s.add}`}>{plus}</span>
        <span className={s.words}><b>{t('family.add')}</b><small>{t(mind ? 'mind.nobody' : 'plan.nobody')}</small></span>
      </a>
    );
  }
  return (
    <div className={s.people} role="group" aria-label={t('family.title')} data-testid="ask-people">
      <div className={s.chips}>
        {people.map((p) => <button key={p.id} type="button" aria-pressed={p.id === active?.id} onClick={() => void setActive(p.id)}>{p.name}</button>)}
      </div>
      <a className={`${n.rnd} ${s.add}`} href={hrefFor('family', 'new')} aria-label={t('family.add')}>{plus}</a>
    </div>
  );
}

function Planning() {
  const t = useT();
  const person = useProfiles(activeProfile);
  const last = useMatch((st) => st.last);
  return (
    <div className={s.plans}>
      <PlanCard plan="marriage" title={t('wish.marriage')} subtitle={t('wish.marriageSub')} href={hrefFor('wishes', 'marriage')}
        last={last ? <><span>{formatScore(last.score)}/{last.max}</span><span>{last.a} · {last.b}</span></> : undefined} />
      <div className={s.pair}>
        <PlanCard plan="muhurtham" title={t('wish.muhurtham')} subtitle={person ? t('plan.dates', { name: person.name }) : t('wish.muhurthamSub')} href={hrefFor('wishes', 'muhurtham')} />
        <PlanCard plan="house" title={t('wish.house')} subtitle={t('plan.house')} href={hrefFor('wishes', 'house')} />
      </div>
      <LastDate />
    </div>
  );
}

/** The next muhurtham the reader kept, one tap away. */
function LastDate() {
  const t = useT();
  const lang = useSettings((st) => st.lang);
  const tz = usePlace(useSettings((st) => st.homePlaceId)).tz;
  const people = useProfiles((st) => st.profiles);
  const today = todayIn(tz);
  const x = keptNow(useKept((st) => st.items), people, today).find((k): k is KeptMuhurtham & { seen?: true } => k.kind === 'muhurtham');
  if (!x) return null;
  const days = daysBetween(today, x.start.date);
  return (
    <a className={s.last} href={keptHref(x)} data-testid="last-date" onClick={() => openKept(x)}>
      <span className={s.words}>
        <b>{t(`event.${x.event}.muhurtham` as MessageKey)} · {chipDate(x.start.date, lang)}</b>
        <small>{days === 0 ? t('nav.today') : days === 1 ? t('plan.tomorrow') : t('plan.inDays', { n: String(days) })} · {x.start.time.slice(0, 5)} – {x.end.time.slice(0, 5)}{x.end.date !== x.start.date ? `, ${shortDate(x.end.date, lang)}` : ''}</small>
      </span>
      <Icon name="chevron-right" size={20} />
    </a>
  );
}

function Mind() {
  const t = useT();
  const person = useProfiles(activeProfile);
  const about = (key: 'mind.q.guru' | 'mind.q.shani') => (person ? t(key, { name: person.name }) : t(`${key}.you`));
  return (
    <ul className={s.minds} data-testid="mind-cards">
      <li><MindCard mind="guru" title={t('worry.guru')} question={about('mind.q.guru')} href={hrefFor('wishes', 'guru-balam')} /></li>
      <li><MindCard mind="shani" title={t('worry.shani')} question={about('mind.q.shani')} href={hrefFor('wishes', 'shani')} /></li>
      <li><MindCard mind="job" title={t('wish.job')} question={t('mind.q.job')} href={hrefFor('wishes', 'job')} /></li>
      <li><MindCard mind="money" title={t('mind.money')} question={t('mind.q.money')} href={hrefFor('wishes', 'income')} /></li>
    </ul>
  );
}
