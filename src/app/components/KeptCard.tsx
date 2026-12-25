// One thing kept on Today (Design 3.0, boards Page-One, Page-Three, Kept-All): the days to go, what it is, who it is for
// and when. Days are counted only to something to look forward to: Elinati Shani shows the date it ends and no count.
import type { ReactNode } from 'react';
import { chipDate, daysBetween, shortDate, shortDateYear } from '../dates';
import { useT, type MessageKey } from '../i18n';
import { keptDate, useKept, type Kept } from '../keptStore';
import { useProfiles } from '../profiles';
import { hrefFor } from '../router';
import { useSettings } from '../store/settings';
import { Icon } from './Icon';
import s from './Kept.module.css';

/** What it is, in words: "Wedding muhurtham". */
export const keptTitle = (x: Kept): MessageKey => (x.kind === 'muhurtham' ? `event.${x.event}.muhurtham` : x.kind === 'shani' ? 'kept.shani' : 'kept.guru');

/** Saturn as a small still drawing, where the other cards have a number. */
const Ringed = () => (
  <svg width="40" height="40" viewBox="-20 -20 40 40" aria-hidden="true">
    <circle r="17" fill="none" stroke="var(--az-line-strong)" strokeWidth="1.5" strokeDasharray="1 5" strokeLinecap="round" />
    <circle r="8" fill="none" stroke="var(--az-ink)" strokeWidth="1.7" />
    <ellipse rx="15.5" ry="4.8" fill="none" stroke="var(--az-ink)" strokeWidth="1.7" transform="rotate(-18)" />
  </svg>
);

function KeptWords({ x, today }: { x: Kept; today: string }) {
  const t = useT();
  const lang = useSettings((st) => st.lang);
  const people = useProfiles((st) => st.profiles);
  const ids = x.kind === 'muhurtham' ? x.peopleIds : [x.personId];
  const who = ids.flatMap((id) => people.find((p) => p.id === id)?.name ?? []).join(' + ');
  const days = daysBetween(today, keptDate(x));
  const line = x.kind === 'muhurtham' ? `${chipDate(x.start.date, lang)} · ${x.start.time.slice(0, 5)} – ${x.end.time.slice(0, 5)}${x.end.date !== x.start.date ? `, ${shortDate(x.end.date, lang)}` : ''}`
    : x.kind === 'guru-balam' ? t('kept.returns', { date: shortDateYear(x.date, lang) }) : t('today.until', { time: shortDateYear(x.date, lang) });
  return (
    <>
      <span className={s.count}>
        {x.kind === 'shani' ? <Ringed />
          : days === 0 ? <b className={s.now}>{t('nav.today')}</b>
          : <><b className={s.number} data-long={days > 999 || undefined}>{days}</b><span className={s.unit}>{t(days === 1 ? 'kept.day' : 'kept.days')}</span></>}
      </span>
      <span className={s.words}>
        <b className={s.title}>{t(keptTitle(x))}</b>
        {who ? <span className={s.who}>{who}</span> : null}
        <span className={s.when}>{line}</span>
      </span>
    </>
  );
}

/** The card on Today: a way back to where it was kept from. */
export function KeptCard({ x, today, rise }: { x: Kept; today: string; rise: boolean }) {
  const href = x.kind === 'muhurtham' ? hrefFor('wishes', x.base, x.date) : hrefFor('wishes', x.kind);
  const open = () => {
    if (x.kind === 'muhurtham') useKept.getState().open(x.id);
    else void useProfiles.getState().setActive(x.personId);
  };
  return (
    <a className={rise ? `${s.card} ${s.rise}` : s.card} href={href} data-testid="kept-card" data-kind={x.kind} onClick={open}>
      <KeptWords x={x} today={today} />
      <span className={s.go}><Icon name="chevron-right" size={20} /></span>
    </a>
  );
}

/** The same in the list of everything kept, with a way to take it off. */
export function KeptRow({ x, today, action }: { x: Kept; today: string; action: ReactNode }) {
  return <li className={s.card} data-testid="kept-row" data-kind={x.kind}><KeptWords x={x} today={today} />{action}</li>;
}
