// The next clear good time of a town (tables/good-window.json): the earliest Abhijit or Amrita kalam that has not
// ended and that no avoid period overlaps. Pure: it only picks among the periods core/dayPeriods.ts worked out.
import table from '../tables/good-window.json';
import type { DayPeriod, PeriodKind } from '../core/dayPeriods';
import type { Reason } from './strength';

export type GoodWindowPick = { period: DayPeriod; reasons: Reason[]; skipped: { period: DayPeriod; by: PeriodKind[] }[] };

const offered = new Set<string>(table.kinds);
const avoided = new Set<string>(table.clearOf);

export const LOOKAHEAD_DAYS = table.lookaheadDays;

/**
 * `periods`: every period near the search, in any order, from the day before the first one searched (its last periods
 * can run past sunrise) to the day after the last. `from` / `until`: JD UT. A window counts while it has not ended at
 * `from`, and must start before `until`. `running: false` asks for a day rather than a moment: a window that started
 * before `from` belongs to the day before and does not count.
 */
export function nextGoodWindow(periods: DayPeriod[], from: number, until: number, { running = true } = {}): GoodWindowPick | null {
  const avoid = periods.filter((p) => avoided.has(p.kind));
  const good = periods.filter((p) => offered.has(p.kind) && (running ? p.end > from : p.start >= from) && p.start < until).sort((a, b) => a.start - b.start);
  const skipped: GoodWindowPick['skipped'] = [];
  for (const period of good) {
    const hits = avoid.filter((a) => a.start < period.end && a.end > period.start);
    if (hits.length) { skipped.push({ period, by: [...new Set(hits.sort((a, b) => a.start - b.start).map((a) => a.kind))] }); continue; }
    return {
      period, skipped,
      reasons: [
        { ruleId: 'goodWindow.kind', values: { kind: period.kind } },
        { ruleId: 'goodWindow.clear', values: { of: table.clearOf } },
        ...skipped.map((s) => ({ ruleId: 'goodWindow.skipped', values: { kind: s.period.kind, by: s.by } })),
      ],
    };
  }
  return null;
}
