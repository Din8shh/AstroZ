// The parts every answer is made of (Design 3.0, boards of waves C and D): the sky with whose answer it is, a headline
// whose date is the largest thing on the page, then a paper sheet with the ledger, what can be done and the rest. A
// screen puts the parts in order and gives them their words; nothing here knows astrology.
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { useT } from '../i18n';
import { hrefFor } from '../router';
import { ArrowIcon } from './ArrowIcon';
import { Icon } from './Icon';
import { NightSky } from './NightSky';
import { useOnline } from './OfflineBanner';
import { initialOf } from './ProfileChip';
import { Sheet } from './Sheet';
import { BackIcon } from './SkyGlyphs';
import type { TodoItem } from './TodoList';
import { VerdictStamp } from './VerdictStamp';
import n from '../styles/night.module.css';
import s from './Answer.module.css';

export type SkyTone = 'guru' | 'shani' | 'job' | 'money' | 'future' | 'house' | 'family' | 'more';
const STARS: Record<SkyTone, { seed: number; count: number }> = { guru: { seed: 17, count: 46 }, shani: { seed: 29, count: 26 }, job: { seed: 23, count: 34 }, money: { seed: 41, count: 34 }, future: { seed: 53, count: 34 }, house: { seed: 83, count: 34 }, family: { seed: 61, count: 34 }, more: { seed: 71, count: 34 } };
const QUIET = [[14, 4, 376, 372]] as const;

/** The top of an answer, in its own sky. */
export function AnswerSky({ tone, children }: { tone: SkyTone; children: ReactNode }) {
  return (
    <section className={s.sky} data-tone={tone}>
      <div className={s.stars} aria-hidden="true"><NightSky {...STARS[tone]} height={400} opacity={0.85} quiet={QUIET} /></div>
      <div className={s.inner}>{children}</div>
    </section>
  );
}

export const Paper = ({ children, busy }: { children: ReactNode; busy?: boolean }) => <div className={s.paper} aria-busy={busy || undefined}>{children}</div>;

/** Back, what is asked, and whose answer it is. */
export function AnswerBar({ title, backHref, testId, children }: { title: string; backHref: string; testId: string; children?: ReactNode }) {
  const t = useT();
  return (
    <header className={s.bar}>
      <a className={n.rnd} href={backHref} aria-label={t('nav.back')}><BackIcon /></a>
      <div className={s.barWords} data-testid={testId}><span className={s.title}>{title}</span>{children}</div>
    </header>
  );
}

export type Who = { id: string; name: string; sub?: string | undefined };

/**
 * The person, on a chip that opens the list of everyone saved. The chip goes in the bar; the screen keeps the list at one
 * place of its own, so that a list opened while the dates are worked out stays open when the answer arrives.
 */
export function usePersonSwitch({ current, people, onPick, testId }: { current: Who | undefined; people: Who[]; onPick: (id: string) => void; testId: string }): { chip: ReactNode; list: ReactNode } {
  const t = useT();
  const [open, setOpen] = useState(false);
  const pick = (id: string) => { setOpen(false); onPick(id); };
  const move = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const all = [...e.currentTarget.querySelectorAll<HTMLElement>('[role=option]')];
    all[(all.indexOf(document.activeElement as HTMLElement) + step + all.length) % all.length]?.focus();
  };
  if (!current) return { chip: null, list: null };
  return {
    chip: (
      <button type="button" className={s.who} data-testid={testId} aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}>
        <span className="az-sr">{t('worry.switch')}: </span>
        <span className={s.whoWords}>
          <span className={s.whoName}>{current.name}</span>{current.sub ? <span className={s.whoSub}><span className={s.whoDot}> · </span>{current.sub}</span> : null}
        </span>
        <Icon name="chevron-down" size={17} />
      </button>
    ),
    list: open ? (
      <Sheet labelledBy="people-h" testId="people-sheet" closeLabel={t('form.close')} onClose={() => setOpen(false)} {...(people.length && { initialFocus: '[aria-selected=true], [role=option]' })}>
        <div className={s.sheetHead}>
          <h2 className={n.h2} id="people-h">{t('worry.switch')}</h2>
          <button type="button" className={n.rnd} aria-label={t('form.close')} onClick={() => setOpen(false)}><Icon name="close" size={20} /></button>
        </div>
        {people.length ? (
          <div role="listbox" aria-labelledby="people-h" className={s.options} onKeyDown={move}>
            {people.map((p) => (
              <button key={p.id} type="button" role="option" aria-selected={p.id === current.id} className={s.option} onClick={() => pick(p.id)}>
                <Initial name={p.name} on={p.id === current.id} />
                <span className={s.optionWords}><b>{p.name}</b>{p.sub ? <span>{p.sub}</span> : null}</span>
                {p.id === current.id ? <Icon name="check" size={20} /> : null}
              </button>
            ))}
          </div>
        ) : null}
        <a className={n.sec} href={hrefFor('family', 'new')}><Icon name="plus" size={18} />{t('family.add')}</a>
      </Sheet>
    ) : null,
  };
}

export const Initial = ({ name, on }: { name: string; on?: boolean }) => <span className={s.av} data-on={on || undefined} aria-hidden="true">{initialOf(name)}</span>;

/** A small dashed pill: the answer rests on something that is not certain. */
export const Pill = ({ children }: { children: ReactNode }) => <span className={s.pill} data-testid="approx"><Icon name="clock" size={16} />{children}</span>;

/** Without a network every answer still works, and says so. */
export function AnswerOffline() {
  const t = useT();
  return useOnline() ? null : <p className={s.offline} role="status" data-testid="offline-note"><Icon name="offline" size={16} />{t('offline.title')}</p>;
}

type HeadProps = {
  testId: string;
  /** Above the headline, like "Part 2 of 3". */
  kicker?: ReactNode;
  lead: string;
  /** The date itself; without one the headline stands alone. */
  date?: string | undefined;
  dateTestId: string;
  status?: 'good' | 'mixed' | undefined;
  support: ReactNode;
  supportTestId: string;
  /** The stamp lands once. */
  land?: boolean;
};

export function AnswerHead({ testId, kicker, lead, date, dateTestId, status, support, supportTestId, land }: HeadProps) {
  return (
    <div className={s.head} data-testid={testId} data-status={status} data-kicker={kicker ? true : undefined}>
      {kicker}
      <h1 className={date ? s.h1 : `${s.h1} ${s.alone}`}>
        {date ? <><span className={s.lead}>{lead}</span>{' '}<span className={s.date} data-testid={dateTestId}>{date}</span></> : lead}
      </h1>
      {status ? <span className={land ? s.stamp : `${s.stamp} ${s.landed}`}><VerdictStamp status={status} /></span> : null}
      {support ? <p className={s.support} data-testid={supportTestId}>{support}</p> : null}
    </div>
  );
}

/** A heading with room for one quiet link beside it. */
export const Heading = ({ id, children, aside }: { id: string; children: ReactNode; aside?: ReactNode }) => (
  <div className={s.heading}><h2 className={s.h2} id={id}>{children}</h2>{aside}</div>
);

export function More({ children, testId, ...to }: { children: ReactNode; testId: string } & ({ href: string } | { onClick: () => void })) {
  const inside = <><span>{children}</span><Icon name="chevron-right" size={17} /></>;
  return 'href' in to ? <a className={s.more} href={to.href} data-testid={testId}>{inside}</a> : <button type="button" className={s.more} onClick={to.onClick} data-testid={testId}>{inside}</button>;
}

export type LedgerLine = { key: string; mark: ReactNode; lines: ReactNode[]; note?: string | undefined; state: 'passed' | 'here' | 'ahead' };
/** Every stretch with its dates, one row each; the one that holds today stands out. */
export function Ledger({ rows, label }: { rows: LedgerLine[]; label: string }) {
  const t = useT();
  return (
    <ol className={s.ledger} aria-label={label} data-testid="ledger">
      {rows.map((r) => (
        <li key={r.key} aria-current={r.state === 'here' ? 'true' : undefined}>
          <span className={s.ledgerMark}>{r.mark}</span>
          <span className={s.ledgerWords}>{r.lines.map((l, i) => <span key={i} className={s.piece} data-testid="piece">{i ? <i>{t('worry.again')} </i> : null}{l}</span>)}{r.note ? <span className={s.note}>{r.note}</span> : null}</span>
          <span className={s.state}>{t(`worry.${r.state}`)}</span>
        </li>
      ))}
    </ol>
  );
}
/** "26 Nov 2027 – 24 Jan 2028", breaking only before the second date. */
export const Span = ({ from, to }: { from: string; to: string }) => <><span className={s.whole}>{from} –</span> <span className={s.whole}>{to}</span></>;

/** Small things to do, each with a box to tick for oneself. Nothing is stored. `plain`: no remedy among them. */
export function Todos({ items, plain }: { items: TodoItem[]; plain?: boolean }) {
  const t = useT();
  const [done, setDone] = useState<Record<string, boolean>>({});
  if (!items.length) return null;
  return (
    <>
      <ul className={s.todos}>
        {items.map((x) => (
          <li key={x.id}>
            <label>
              <input type="checkbox" checked={!!done[x.id]} onChange={() => setDone((d) => ({ ...d, [x.id]: !d[x.id] }))} />
              <span className={s.box} aria-hidden="true"><Icon name="check" size={17} /></span>
              <span className={s.todoText}>{x.text}{x.when ? <small>{x.when}</small> : null}</span>
              {x.free ? <span className={s.free}>{t('free')}</span> : null}
            </label>
          </li>
        ))}
      </ul>
      {!plain && items.some((x) => x.free) ? <p className={s.fine}>{t('todo.safetyShort')}</p> : null}
    </>
  );
}

/** For a reader who is not doing well: plain words, a small diya, no box and no colour. */
export function CareLine() {
  const t = useT();
  return (
    <p className={s.care} data-testid="care-line">
      <svg width="24" height="24" viewBox="0 0 32 32" aria-hidden="true"><path d="M16 4c4 6 5 9 0 14-5-5-4-8 0-14Z" fill="#FFB020" /><path d="M5 20h22c-1 6-6 8-11 8S6 26 5 20Z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" /></svg>
      <span>{t('worry.care')}</span>
    </p>
  );
}

export function CalendarButton({ label, onClick, testId }: { label: string; onClick: () => void; testId: string }) {
  return <button type="button" className={`${n.sec} ${s.second} ${s.calendar}`} data-testid={testId} onClick={onClick}><Icon name="calendar" size={20} />{label}</button>;
}

/** `before`: where the numbers come from, said first. */
export function Disclaimer({ before }: { before?: string }) {
  const t = useT();
  return <p className={s.disclaimer} data-testid="disclaimer">{before ? `${before}. ` : ''}{t('disclaimer.body')} <a href={hrefFor('more', 'method')}>{t('settings.methodTitle')}</a></p>;
}

/** The main thing to do next, in ink. */
export const Go = ({ href, children, testId }: { href: string; children: ReactNode; testId: string }) => <a className={s.go} href={href} data-testid={testId}>{children}<ArrowIcon size={20} /></a>;

/** Something else that helps, below it. */
export function Second({ children, testId, ...to }: { children: ReactNode; testId: string } & ({ href: string } | { onClick: () => void })) {
  const look = `${n.sec} ${s.second}`;
  return 'href' in to ? <a className={look} href={to.href} data-testid={testId}>{children}</a> : <button type="button" className={look} onClick={to.onClick} data-testid={testId}>{children}</button>;
}

/** What is asked and for whom, once the headline has scrolled away. */
export function AnswerMini({ title, who, backHref, after }: { title: string; who: string; backHref: string; /** Shown once this element is out of sight. */ after: string }) {
  const t = useT();
  const ref = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = document.querySelector(`[data-testid="${after}"]`);
    if (!el) { setOn(false); return; }
    const io = new IntersectionObserver(([e]) => setOn(!!e && !e.isIntersecting && e.boundingClientRect.top < 0));
    io.observe(el);
    return () => io.disconnect();
  });
  return (
    <div ref={ref} className={s.mini} data-visible={on || undefined} data-testid="mini-header" aria-hidden={!on}>
      <a className={s.miniBack} href={backHref} aria-label={t('nav.back')} tabIndex={on ? undefined : -1}><BackIcon /></a>
      <b>{title}</b><span>{who}</span>
    </div>
  );
}
