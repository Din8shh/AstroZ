// The two questions a person brings when something weighs on them: is Guru balam here, and is it Elinati Shani
// (tables: worries.json for what each state shows, gochara.json for the houses). Pure functions over the planet's stays
// in the rasis; every date is a moment the planet really changes rasi. Calm by design: a state, its dates, never harm.
import table from '../tables/worries.json';
import gochara from '../tables/gochara.json';
import { transit } from './gochara';
import type { Reason, Status } from './strength';

export type WorryKind = keyof typeof table.kinds;
export const WORRY_KINDS = Object.keys(table.kinds) as WorryKind[];
export type WorryState = 'with' | 'away' | 'in' | 'pause' | 'out';
/** What a stay in one rasi is, counted from the janma rasi. */
export type StretchKind = 'with' | 'between' | 'elinati' | 'ashtama' | 'ardhashtama' | 'support' | 'plain';
export type PartNumber = 1 | 2 | 3;

/** One stay of a planet in one rasi, JD UT. A planet that turns back stays in the same rasi more than once. */
export type RasiStay = { start: number; end: number; rasi: number };
export type Piece = { start: number; end: number };
export type Stay = RasiStay & { house: number; kind: StretchKind; part?: PartNumber; /** Entered moving backwards. */ back: boolean };
export type LedgerRow = { kind: 'with' | 'between' | 'elinati'; part?: PartNumber; pieces: Piece[]; state: 'passed' | 'here' | 'ahead' };

export type Answer = {
  state: WorryState;
  /** Absent: no stamp. */
  status?: Status;
  now: Stay;
  /** The date the answer names: Guru balam's first exit or its return, or the last day of Elinati Shani. */
  date?: number;
  /** Guru balam moves on within `soonDays`. */
  soon: boolean;
  /** Guru balam, while it is here: when it comes back after it has moved on. */
  returns?: number;
  ledger: LedgerRow[];
  part?: PartNumber;
  /** Elinati Shani from the first entry to the last exit. */
  run?: Piece;
  /** Inside the run, but Shani stands outside the three houses until `end`. */
  pause?: Piece;
  /** Not in it: the first day of the next one. */
  next?: number;
  ashtama?: { until: number; breaks: Piece[] };
  stays: Stay[];
  /** What the long view lists: every stretch with Guru balam, or every named stretch of Shani, in order. */
  stretches: Stretch[];
  todos: { id: string }[];
  remedies: string[];
  reasons: Reason[];
};
export type Stretch = Piece & { kind: StretchKind };

export const worryRule = (kind: WorryKind) => ({ ...table.kinds[kind], planet: table.kinds[kind].planet as 'jupiter' | 'saturn' });
/** The houses the question is about, from gochara.json. */
export const worryHouses = (kind: WorryKind): number[] => (kind === 'guru-balam' ? gochara.planets.jupiter.good : gochara.planets.saturn.phases.sadeSati);

const partOf = (house: number) => (table.kinds.shani.parts as Record<string, number>)[house] as PartNumber | undefined;

/** The stays as seen from a janma rasi. */
export function staysFrom(kind: WorryKind, janmaRasi: number, stays: RasiStay[]): Stay[] {
  return stays.map((s, i) => {
    const t = transit(worryRule(kind).planet, janmaRasi, s.rasi);
    const good = t.status === 'good';
    const back = i > 0 && (s.rasi - stays[i - 1]!.rasi + 12) % 12 === 11;
    if (kind === 'guru-balam') return { ...s, house: t.house, kind: good ? 'with' : 'between', back };
    const part = t.phase === 'sadeSati' ? partOf(t.house) : undefined;
    return { ...s, house: t.house, kind: t.phase === 'sadeSati' ? 'elinati' : t.phase ?? (good ? 'support' : 'plain'), back, ...(part && { part }) };
  });
}

/** Stretches of one kind, the short breaks of a planet turning back counted in. */
export function runsOf(stays: Stay[], kind: StretchKind): { start: number; end: number; pieces: Stay[] }[] {
  const runs: { start: number; end: number; pieces: Stay[] }[] = [];
  for (const s of stays) {
    if (s.kind !== kind) continue;
    const last = runs[runs.length - 1];
    if (last && s.start - last.end < table.mergeGapDays) { last.end = s.end; last.pieces.push(s); }
    else runs.push({ start: s.start, end: s.end, pieces: [s] });
  }
  return runs;
}

/** The gaps between the pieces of a stretch, leaving out those already over. Pieces that touch have none. */
const breaksOf = (pieces: Piece[], now: number): Piece[] =>
  pieces.slice(1).flatMap((p, i) => (p.start > pieces[i]!.end && p.start > now ? [{ start: pieces[i]!.end, end: p.start }] : []));

const at = <T extends Piece>(list: T[], now: number) => list.find((x) => x.start <= now && now < x.end);

export function worryAnswer(kind: WorryKind, janmaRasi: number, rasiStays: RasiStay[], now: number): Answer {
  const stays = staysFrom(kind, janmaRasi, rasiStays);
  const here = at(stays, now);
  if (!here) throw new RangeError('the stays do not cover the day');
  const rule = worryRule(kind);
  const shown = (state: WorryState) => {
    const r = (rule.states as Record<string, { status: string | null; todos: string[]; remedies: string[] }>)[state]!;
    return { state, ...(r.status && { status: r.status as Status }), todos: r.todos.map((id) => ({ id })), remedies: r.remedies };
  };
  const reasons: Reason[] = [
    { ruleId: `worry.${kind}.houses`, values: { houses: worryHouses(kind) } },
    { ruleId: `worry.${kind}.now`, values: { rasi: here.rasi, house: here.house, janmaRasi, ...(here.part && { part: here.part }) } },
  ];

  if (kind === 'guru-balam') {
    const on = here.kind === 'with';
    const next = stays.filter((s) => s.kind === 'with' && s.start > now);
    const first = next[0], second = next[1];
    if (!first || !second) throw new RangeError('the stays do not reach the next Guru balam');
    const piece = ({ start, end }: Piece): Piece => ({ start, end });
    const between = (start: number, end: number, state: LedgerRow['state']): LedgerRow => ({ kind: 'between', pieces: [{ start, end }], state });
    // Without Guru balam now, the stretch in between began when the last one ended.
    const last = [...stays].reverse().find((s) => s.kind === 'with' && s.end <= now);
    const ledger: LedgerRow[] = on
      ? [{ kind: 'with', pieces: [piece(here)], state: 'here' }, between(here.end, first.start, 'ahead'), { kind: 'with', pieces: [piece(first)], state: 'ahead' }]
      : [between(last?.end ?? here.start, first.start, 'here'), { kind: 'with', pieces: [piece(first)], state: 'ahead' }, { kind: 'with', pieces: [piece(second)], state: 'ahead' }];
    const stretches = stays.flatMap((s): Stretch[] => (s.kind === 'with' ? [{ start: s.start, end: s.end, kind: s.kind }] : []));
    return { ...shown(on ? 'with' : 'away'), stretches, now: here, date: on ? here.end : first.start, soon: on && here.end - now <= table.soonDays, ...(on && { returns: first.start }), ledger, stays, reasons };
  }

  const runs = runsOf(stays, 'elinati');
  // Guru's gaps are each a line of their own, because a wedding date can fall in one. Shani's short breaks are not.
  const named = (list: Stay[], k: StretchKind) => runsOf(list, k).map(({ start, end }): Stretch => ({ start, end, kind: k }));
  const slow = (['elinati', 'ashtama', 'ardhashtama'] as const).flatMap((k) => named(stays, k));
  // A supportive house that Shani only steps back into belongs to the slow stretch around it, so no two stretches overlap.
  const support = named(stays.filter((x) => !slow.some((r) => r.start <= x.start && x.end <= r.end)), 'support');
  const stretches = [...slow, ...support].sort((a, b) => a.start - b.start);
  const run = at(runs, now);
  if (run) {
    const pause = here.kind === 'elinati' ? undefined : breaksOf(run.pieces, now).find((b) => b.start <= now);
    // In a pause the part that Shani left, and comes back to, is the one that is under way.
    const part = here.part ?? [...run.pieces].reverse().find((p) => p.end <= now)!.part!;
    const ledger = ([1, 2, 3] as const).map((n): LedgerRow => {
      const pieces = run.pieces.filter((p) => p.part === n).map(({ start, end }) => ({ start, end }));
      return { kind: 'elinati', part: n, pieces, state: n === part ? 'here' : pieces.some((p) => p.start > now) ? 'ahead' : 'passed' };
    });
    return { ...shown(pause ? 'pause' : 'in'), now: here, date: run.end, soon: false, part, run: { start: run.start, end: run.end }, ...(pause && { pause }), ledger, stays, stretches, reasons };
  }
  const ashtama = table.nameAshtama ? at(runsOf(stays, 'ashtama'), now) : undefined;
  const next = runs.find((r) => r.start > now);
  return {
    ...shown('out'), now: here, soon: false, ledger: [], stays, stretches, reasons,
    ...(next && { next: next.start }),
    ...(ashtama && { ashtama: { until: ashtama.end, breaks: breaksOf(ashtama.pieces, now) } }),
  };
}
