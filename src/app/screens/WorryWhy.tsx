// "Why" for a worry (Design 3.0, board Why-*): the houses the rule counts, every change of rasi with its date, planets
// turning back included, and where the dates and the rule come from.
import type { WorryAnswer, WorryKind } from '../../engine/api';
import { DayMark } from '../components/DayMark';
import { Icon } from '../components/Icon';
import { Sheet } from '../components/Sheet';
import { useWorryText } from '../worryText';
import n from '../styles/night.module.css';
import s from './Worry.module.css';

const HOUSES = Array.from({ length: 12 }, (_, i) => i + 1);

export function WorryWhy({ kind, a, name, onClose }: { kind: WorryKind; a: WorryAnswer; name: string; onClose: () => void }) {
  const { t, word, D, guru, title, rule } = useWorryText(kind);
  const counted = (a.reasons.find((r) => r.ruleId === `worry.${kind}.houses`)?.values.houses ?? []) as number[];
  const now = a.stays.findIndex((x) => x.start.date === a.now.start.date && x.rasi === a.now.rasi);
  // Guru: where it stands and its next six moves. Elinati Shani: every move of this one. Not in it: from here on.
  const rows = a.run ? a.stays.filter((x) => x.start.date >= a.run!.start.date && x.start.date <= a.run!.end.date) : a.stays.slice(Math.max(0, now), Math.max(0, now) + 7);
  return (
    <Sheet labelledBy="wy" testId="why-sheet" closeLabel={t('form.close')} onClose={onClose}>
      <div className={s.whyHead}>
        <div>
          <p>{name} · {word(a.rasiName)}</p>
          <h2 className={n.h2} id="wy">{t('why.kicker')} {title}</h2>
        </div>
        <button type="button" className={n.rnd} aria-label={t('form.close')} onClick={onClose}><Icon name="close" size={20} /></button>
      </div>
      <p className={s.ruleText}>{rule}</p>
      <div className={s.houses} data-testid="why-houses" role="img" aria-label={t('why.houses', { now: String(a.now.house), list: counted.join(', ') })}>
        {HOUSES.map((h) => <span key={h}><b data-on={counted.includes(h) || undefined} data-now={h === a.now.house || undefined}>{h}</b><small>{h === a.now.house ? t('job.now') : null}</small></span>)}
      </div>
      <h3 className={s.movesHead}>{t(guru ? 'why.moves' : 'why.moves.shani')}</h3>
      <ol className={s.moves} tabIndex={0} aria-label={t(guru ? 'why.moves' : 'why.moves.shani')} data-testid="why-moves">
        {rows.map((x) => (
          <li key={x.start.date} aria-current={x.start.date === a.now.start.date ? 'true' : undefined}>
            <span className="az-nowrap">{D(x.start)}</span>
            <span>{word(x.rasiName)} · {x.house}{x.back ? <> <small>{t('why.back')}</small></> : null}</span>
            <span>{x.part ? <b className={s.numeral}>{x.part}</b> : guru ? <DayMark mark={x.kind === 'with' ? 'good' : 'mixed'} size={18} /> : null}</span>
          </li>
        ))}
      </ol>
      <p className={s.source} data-testid="why-source">{t('why.src')}</p>
    </Sheet>
  );
}
