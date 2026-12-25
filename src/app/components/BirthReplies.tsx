// The one-line answers under a field on paper (Design 3.0, quick add and Change details): the name's star and the
// day a date fell on.
import type { DayPanchangam, NamaResult } from '../../engine/api';
import { useName, useT } from '../i18n';
import { MoonDisc } from './MoonDisc';
import { Spark } from './SkyGlyphs';
import s from './BirthReplies.module.css';

export function NameReply({ nama }: { nama: NamaResult | null }) {
  const t = useT();
  const name = useName();
  if (!nama?.candidates.length) return null;
  const stars = [...new Set(nama.candidates.map((c) => name(c.name)))].join(' / ');
  return <p className={s.reply} data-testid="quick-reply"><Spark size={16} color="var(--az-caution)" /><span><b>{stars}</b> <span>{t('reveal.nama')} · “{nama.aksharam}”</span></span></p>;
}

export function DayReply({ day }: { day: DayPanchangam | null }) {
  const name = useName();
  if (!day) return null;
  return (
    <p className={s.reply} data-testid="quick-reply">
      <svg width="22" height="22" viewBox="-11 -11 22 22" aria-hidden="true"><MoonDisc tithi={day.tithi[0]!.number} r={9.5} x={0} y={0} /></svg>
      <span><b>{name(day.vara.name)}</b> <span>{name(day.paksha.name)}</span></span>
    </p>
  );
}
