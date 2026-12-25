// How a person's day looks at one glance (table: day-glance.json): one mark for tarabalam and chandrabalam together,
// split where either of them changes during the panchangam day. The mark is not a verdict on a time, so it has words of
// its own ('gentle' is not 'avoid').
import table from '../tables/day-glance.json';
import type { Reason, Status } from './strength';

export type DayMark = 'good' | 'mixed' | 'gentle';
export type DayLine = 'both' | 'star' | 'moon' | 'gentle';
type Span = { start: number; end: number; reading: { status: Status; reasons: Reason[] } };

export type GlanceSpan = {
  start: number;
  end: number;
  mark: DayMark;
  line: DayLine;
  reasons: Reason[];
  /** A weaker part of this day came before. */
  turned: boolean;
  /** When a better mark follows later in this day. */
  betterFrom?: number;
  /** When a weaker mark follows later in this day. */
  weakerFrom?: number;
};

const ORDER = table.order as DayMark[];
const rank = (m: DayMark) => ORDER.indexOf(m);

export function markOf(tara: Status, chandra: Status): { mark: DayMark; line: DayLine } {
  const t = tara === 'good', c = chandra === 'good';
  const row = table.lines.find((x) => x.tarabalam === t && x.chandrabalam === c)!;
  return { mark: table.marks[String(Number(t) + Number(c)) as keyof typeof table.marks] as DayMark, line: row.line as DayLine };
}

/** Both lists cover the same day, each in order and without gaps. */
export function dayGlance(tarabalam: Span[], chandrabalam: Span[]): GlanceSpan[] {
  // A star and a rasi can begin at the same point of the sky; the two crossings are each found to a second, so two cuts
  // that close are one.
  const cuts = [...tarabalam, ...chandrabalam].map((s) => s.start).sort((a, b) => a - b).filter((x, i, all) => i === 0 || x - all[i - 1]! > 3 / 86_400);
  const last = Math.max(...tarabalam.map((s) => s.end));
  const at = (list: Span[], x: number) => list.find((s) => x >= s.start && x < s.end)!;
  const spans = cuts.map((start, i) => {
    const end = cuts[i + 1] ?? last, mid = (start + end) / 2;
    const t = at(tarabalam, mid).reading, c = at(chandrabalam, mid).reading;
    const { mark, line } = markOf(t.status, c.status);
    return { start, end, mark, line, reasons: [{ ruleId: `glance.${mark}`, values: { tarabalam: t.status, chandrabalam: c.status } }, ...t.reasons, ...c.reasons] };
  });
  return spans.map((s, i) => {
    const later = spans.slice(i + 1);
    const better = later.find((x) => rank(x.mark) > rank(s.mark)), weaker = later.find((x) => rank(x.mark) < rank(s.mark));
    return {
      ...s,
      turned: spans.slice(0, i).some((x) => rank(x.mark) < rank(s.mark)),
      ...(better && { betterFrom: better.start }),
      ...(weaker && { weakerFrom: weaker.start }),
    };
  });
}
