// Design 2.0 muhurtham results, shared by the finder and New house (handover section 5): the diya calendar, the
// dark detail card for the chosen date and the ranked list, all reading one selection. Default month = the month
// of the best date; default selection = the best date.
import { useRef, useState } from 'react';
import type { Door, EventId, MuhurthamResult, MuhurthamWindowView } from '../../engine/api';
import { DateResultCard } from '../components/DateResultCard';
import { DiyaCalendar } from '../components/DiyaCalendar';
import { KeepSwitch } from '../components/KeepSwitch';
import { RankedDates } from '../components/RankedDates';
import type { Status } from '../components/StatusChip';
import { dayMonth, monthTitle, weekdayDayMonth, weekdayName } from '../dates';
import { prefersReducedMotion } from '../hooks/useDayTime';
import { formatDuration, useName, useT, type MessageKey } from '../i18n';
import { monthOf, monthsIn, windowSpan } from '../muhurthamCalendar';
import { useMhText } from '../muhurthamText';
import type { Place } from '../places';
import { hrefFor } from '../router';
import { useSettings } from '../store/settings';
import { afterMidnight, keptOf, useCalendarExport, WindowWhy, windowLabel } from './muhurthamShared';

type Person = { id: string; name: string };

/** "before dawn, Fri 15 Jan": a window after midnight is listed under its panchangam day, so it also names the
 *  calendar date it falls on (the .ics carries that date too). Empty for a window within its own day. */
function useBeforeDawn() {
  const t = useT();
  const lang = useSettings((st) => st.lang);
  return (w: MuhurthamWindowView) => (afterMidnight(w) ? t('mh.beforeDawnOn', { date: weekdayDayMonth(w.start.date, lang) }) : '');
}

/** "12:08 – 12:53", or "02:13 – 06:49 · before dawn, Fri 15 Jan". */
function useWindowWords() {
  const lang = useSettings((st) => st.lang);
  const dawn = useBeforeDawn();
  return (w: MuhurthamWindowView) => [windowLabel(w, lang), dawn(w)].filter(Boolean).join(' · ');
}

/** The dark detail card for one window: date, mini wheel, window, score, reasons, Add to calendar, Why. */
export function WindowCard({ w, event, people, place, door, base, onWhy }: { w: MuhurthamWindowView; event: EventId; people: Person[]; place: Place; door?: Door | undefined; base: 'muhurtham' | 'house'; onWhy: () => void }) {
  const t = useT();
  const name = useName();
  const lang = useSettings((st) => st.lang);
  const { lines } = useMhText();
  const exportIcs = useCalendarExport();
  const dawn = useBeforeDawn();
  const all = lines(w, event, people, 99);
  // The board: the strongest reasons with checks, then any caution with an amber mark.
  const reasons = [...all.filter((l) => l.status === 'good').slice(0, 3), ...all.filter((l) => l.status !== 'good').slice(0, 2)];
  const pc = w.panchanga;
  const { minutes } = windowSpan(w);
  return (
    <DateResultCard
      w={w}
      day={String(Number(w.date.slice(8)))}
      month={monthTitle(monthOf(w.date), lang)}
      sub={`${weekdayName(w.date, lang)} · ${name(pc.paksha.name)} · ${name(pc.tithi.name)} · ${name(pc.nakshatra.name)}`}
      windowLabel={t('mhd.window')}
      time={windowLabel(w, lang)}
      note={formatDuration(t, minutes)}
      dawn={dawn(w)}
      score={w.score}
      status={w.status as Status}
      statusLabel={t(`status.${w.status}` as MessageKey)}
      reasons={reasons}
      addLabel={t('mhd.addCalendar')}
      addedLabel={t('mh.detail.added')}
      onAdd={() => exportIcs(w, event, place)}
      whyLabel={t('mhd.whyTime')}
      onWhy={onWhy}
      moreLabel={t('mh.detail.more')}
      moreHref={hrefFor('wishes', base, w.date)}
      keep={<KeepSwitch item={keptOf(w, { base, event, place, peopleIds: people.map((p) => p.id), door })} />}
    />
  );
}

export function MuhurthamDates({ result, event, people, place, door, base, date }: { result: MuhurthamResult; event: EventId; people: Person[]; place: Place; door?: Door | undefined; base: 'muhurtham' | 'house'; /** Start from this date in place of the best one, when it is among the results. */ date?: string | undefined }) {
  const t = useT();
  const lang = useSettings((st) => st.lang);
  const words = useWindowWords();
  const best = result.results[0];
  const start = result.results.find((x) => x.date === date) ?? best;
  const first = result.days[0]?.date ?? best?.date ?? '';
  const months = monthsIn(first, result.days.length || 1);
  const [sel, setSel] = useState<string | null>(start?.date ?? null);
  const [month, setMonth] = useState(monthOf(start?.date ?? first));
  const [why, setWhy] = useState<MuhurthamWindowView | null>(null);
  // A new search starts again from its best date (setState during render, keyed by the result object).
  const [seen, setSeen] = useState(result);
  if (seen !== result) {
    setSeen(result);
    setSel(best?.date ?? null);
    setMonth(monthOf(best?.date ?? first));
  }
  const card = useRef<HTMLDivElement>(null);
  const w = result.results.find((x) => x.date === sel) ?? best;
  if (!w) return null;

  const pickRow = (date: string) => {
    setSel(date);
    setMonth(monthOf(date));
    card.current?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'center' });
  };

  return (
    <>
      <DiyaCalendar result={result} event={event} months={months} month={months.includes(month) ? month : months[0]!} onMonth={setMonth} selected={w.date} onSelect={setSel} />
      <div ref={card}>
        <WindowCard key={w.date} w={w} event={event} people={people} place={place} door={door} base={base} onWhy={() => setWhy(w)} />
      </div>
      <RankedDates
        title={t('mh.ranked.title')}
        sub={t('mh.resultsSub', { count: String(result.results.length), days: String(result.daysSearched) })}
        rows={result.results.map((x) => ({ date: x.date, title: `${dayMonth(x.date, lang)} · ${weekdayName(x.date, lang)}`, window: words(x), score: x.score }))}
        selected={w.date}
        onPick={pickRow}
        moreLabel={(n) => t('mh.more', { n: String(n) })}
      />
      {why ? <WindowWhy w={why} event={event} people={people} onClose={() => setWhy(null)} /> : null}
    </>
  );
}
