// The next clear good time in the town (Design 3.0). Which window that is comes from the engine and its table; this
// card shows it, says when it falls on another date, and explains itself.
import { useState } from 'react';
import type { GoodWindow, LocalTime } from '../../engine/api';
import { chipDate, longDate, weekdayName } from '../dates';
import { formatDuration, useName, useT } from '../i18n';
import { useSettings } from '../store/settings';
import { VerdictStamp } from './VerdictStamp';
import { WhySheet } from './WhySheet';
import s from './BestWindow.module.css';

type Props = { window: GoodWindow | null; loading: boolean; /** The date Today shows. */ date: string; city: string; nowJd: number };

const hm = (x: LocalTime) => x.time.slice(0, 5);

export function BestWindow({ window: w, loading, date, city, nowJd }: Props) {
  const t = useT();
  const name = useName();
  const lang = useSettings((st) => st.lang);
  const [why, setWhy] = useState(false);
  if (loading) return <div className={`${s.card} ${s.wait}`} aria-hidden="true" />;
  if (!w) return null;
  const range = `${hm(w.start)} – ${hm(w.end)}`;
  const elsewhere = w.start.date !== date; // after midnight, or a following day: the date is part of the answer
  return (
    <section className={s.card} data-testid="best-window" data-when={w.when} data-dated={elsewhere || undefined} aria-labelledby="best-h">
      <div className={s.words}>
        <h2 className={s.label} id="best-h">{t(w.when === 'now' ? 'today.best.now' : 'today.best', { city })}</h2>
        {elsewhere ? <b className={s.on}>{weekdayName(w.start.date, lang)}, {longDate(w.start.date, lang)}</b> : null}
        <div className={s.time}>{range}</div>
        <div className={s.kind}>
          {name(w.name)}
          {w.when === 'now' ? <> · {t('today.wheel.endsIn', { duration: formatDuration(t, (w.end.jdUt - nowJd) * 1440) })}</> : null}
          {' · '}<button type="button" className={s.why} data-testid="best-why" onClick={() => setWhy(true)}>{t('match.why')}</button>
        </div>
      </div>
      <VerdictStamp status="good" />
      {why ? (
        <WhySheet title={`${name(w.name)} · ${range}`} kicker={t('why.kicker')} closeLabel={t('form.close')} method={t('today.best.why')} onClose={() => setWhy(false)}>
          {w.skipped.length ? w.skipped.map((x, i) => (
            <p key={i}>{t('today.best.skipped', { name: name(x.name), time: `${x.start.date === date ? '' : `${chipDate(x.start.date, lang)} · `}${hm(x.start)} – ${hm(x.end)}`, by: x.by.map((b) => name(b.name)).join(', ') })}</p>
          )) : null}
        </WhySheet>
      ) : null}
    </section>
  );
}
