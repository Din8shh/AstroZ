// The words of a Guru balam or Elinati Shani answer: content templates filled with what the engine returned. The engine
// sends states, dates and houses, never prose, and nothing is worked out here.
import type { WorryAnswer, WorryKind, WorryReading, WorryStay } from '../engine/api';
import { shortDateYear } from './dates';
import { useName, useT } from './i18n';
import { useSettings } from './store/settings';

const SHANI = ['worry.shani', 'worry.shani.where', 'worry.shani.why1'] as const;
const GURU = ['worry.guru', 'worry.guru.where', 'worry.guru.why1'] as const;

export function useWorryText(kind: WorryKind) {
  const t = useT();
  const word = useName();
  const lang = useSettings((st) => st.lang);
  const guru = kind === 'guru-balam';
  const [title, where, rule] = guru ? GURU : SHANI;
  // A date never breaks across two lines.
  const D = (x: { date: string }) => shortDateYear(x.date, lang).replace(/ /g, '\u00a0');
  // The same number under both planets' names, because a borrowed Telugu line keeps the placeholder it came with.
  const h = (house: number) => ({ g: String(house), s: String(house) });
  const time = (x: { years: number; months: number }) => t('worry.ym', { y: String(x.years), m: String(x.months) });

  const ashtama = (a: NonNullable<WorryAnswer['ashtama']>) => {
    const [b, c] = a.breaks;
    const v = { date: D(a.until), ...(b && { a: D(b.start), b: D(b.end) }), ...(c && { c: D(c.start), d: D(c.end) }) };
    return t(c ? 'worry.shani.ashtama3' : b ? 'worry.shani.ashtama2' : 'worry.shani.ashtama', v);
  };

  /** The headline, its date and the line under it, for one person and one rasi. */
  const head = (a: WorryAnswer, name: string): { lead: string; date?: string; support: string } => {
    const at = t(where, { rasi: word(a.now.rasiName), name, ...h(a.now.house) });
    switch (a.state) {
      case 'with': {
        if (!a.soon) return { lead: t('worry.guru.on', { name }), date: D(a.date!), support: at };
        const back = { n: String(a.days), date: D(a.returns!) };
        return { lead: t('worry.guru.soon', { name }), date: D(a.date!), support: t(a.days! > 1 ? 'worry.guru.soonSup' : a.days === 1 ? 'worry.guru.soonTomorrow' : 'worry.guru.soonToday', back) };
      }
      case 'away': return { lead: t('worry.guru.off', { name }), date: D(a.date!), support: `${at}${at.endsWith('.') ? '' : '.'} ${t('worry.guru.factor')}` };
      case 'in': return { lead: t('worry.shani.in', { name }), date: D(a.date!), support: t('worry.shani.calm') };
      case 'pause': return { lead: t('worry.shani.in', { name }), date: D(a.date!), support: t('worry.shani.pause', { a: D(a.pause!.start), b: D(a.pause!.end) }) };
      case 'out': return { lead: t('worry.shani.out', { name }), support: a.ashtama ? ashtama(a.ashtama) : at };
    }
  };

  /** Why, in one or two lines: the rule, then where the planet stands. */
  const why = (a: WorryAnswer): string[] => [
    t(rule),
    guru ? t('worry.guru.why2', h(a.now.house)) : a.now.part ? t('worry.shani.why2', { ...h(a.now.house), p: String(a.now.part) }) : t('worry.shani.why2out', h(a.now.house)),
  ];

  /** One line for a row in the family's list, and the day that decides its place there. */
  const brief = (r: WorryReading): { text: string; mark: 'good' | 'mixed' | 'two' | null; change: string } => {
    const one = (a: WorryAnswer) => {
      if (a.state === 'with') return { text: t('worry.fam.guru.on', { date: D(a.date!) }), mark: 'good' as const, change: a.date!.date };
      if (a.state === 'away') return { text: t('kept.returns', { date: D(a.date!) }), mark: 'mixed' as const, change: a.date!.date };
      if (a.state === 'out') return { text: t('worry.fam.shani.out'), mark: null, change: a.next?.date ?? '9999' };
      return { text: t('worry.fam.shani.in', { time: D(a.date!) }), mark: null, change: a.date!.date };
    };
    const all = r.answers.map(one), first = all[0]!;
    if (all.every((x) => x.text === first.text)) return first;
    return { text: t(all.length > 2 ? 'worry.fam.several' : 'worry.fam.two'), mark: 'two', change: all.map((x) => x.change).sort()[0]! };
  };

  /** What one stretch of the long view is. */
  const stretch = (x: Pick<WorryStay, 'kind' | 'part'>): string => {
    if (x.kind === 'with') return t('worry.guru.with');
    if (x.kind === 'between') return t('worry.guru.between');
    if (x.kind === 'elinati') return x.part ? `${t('worry.shani')} · ${t('worry.part', { n: String(x.part) })}` : t('worry.shani');
    return t(`road.${x.kind}`);
  };

  return { t, word, lang, guru, title: t(title), rule: t(rule), D, h, time, head, why, brief, stretch };
}
