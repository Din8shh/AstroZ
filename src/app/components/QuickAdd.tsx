// Add someone without leaving the task (Design 3.0, boards Quick-*): name and date in one sheet, time and place if
// they are to hand, one line back from the sky for each, then a short reveal. A name alone is enough to save.
import { useEffect, useId, useState, type FormEvent } from 'react';
import type { BirthChart } from '../../engine/api';
import { checkDate, checkTime, partsOf, type DateParts } from '../birthDate';
import { todayIn } from '../dates';
import { useBirthDay, useNameStar } from '../hooks/useBirthSky';
import { derivedFrom, readPerson, useNames } from '../hooks/useEngine';
import { useName, useT } from '../i18n';
import type { Slot } from '../matchStore';
import type { Place } from '../places';
import { newId, useProfiles, type Profile } from '../profiles';
import { DayReply, NameReply } from './BirthReplies';
import { DateProblem, Fix, wrongBoxes } from './DateProblem';
import { AskTile, FactTile } from './FactTile';
import { Icon } from './Icon';
import { DateBoxes, TimeBoxes, type TimeParts } from './NumberBoxes';
import { PlaceField } from './PlaceField';
import { Sheet } from './Sheet';
import { ArrowIcon } from './ArrowIcon';
import { StarPattern } from './StarPattern';
import n from '../styles/night.module.css';
import s from './QuickAdd.module.css';

/** What the task shows of this person while they are typed. */
export type QuickPreview = { name: string; nakshatra?: number | undefined; sub?: string | undefined; done: boolean };

type Props = {
  /** The place in the match being filled. Left out: someone these dates are for. */
  slot?: Slot | undefined;
  home: Place;
  onPreview?: (p: QuickPreview | null) => void;
  /** Saved: the person now belongs to the task. */
  onSaved: (p: Profile) => void;
  onClose: () => void;
};

export function QuickAdd({ slot, home, onPreview, onSaved, onClose }: Props) {
  const t = useT();
  const word = useName();
  const names = useNames();
  const save = useProfiles((st) => st.save);
  const uid = useId();
  const [id] = useState(newId);
  const [createdAt] = useState(Date.now);
  const [name, setName] = useState('');
  const [date, setDate] = useState<DateParts>({ d: '', m: '', y: '' });
  const [time, setTime] = useState<TimeParts>({ h: '', m: '' });
  const [place, setPlace] = useState<Place | null>(null);
  const [more, setMore] = useState({ time: false, place: false });
  const [tried, setTried] = useState(false);
  const [done, setDone] = useState<BirthChart | null>(null);

  const typed = name.trim();
  const born = place ?? home;
  const today = todayIn(born.tz);
  const dateCheck = checkDate(date, today), timeCheck = checkTime(time.h, time.m);
  const { nama } = useNameStar(name);
  const day = useBirthDay(dateCheck.state === 'ok' ? dateCheck.date : null, born);

  // The person's place in the sky fills as they are typed.
  const nakWords = (nums: number[]) => nums.map((x) => (names ? word(names.nakshatras[x - 1]!) : '')).join(' / ');
  const several = done?.dayRange?.nakshatras ?? [];
  const birthStar = done ? (several.length > 1 ? nakWords(several) : `${word(done.moon.nakshatraName)} · ${done.moon.pada}`) : '';
  const nameStar = nama?.candidates[0];
  const nameStars = [...new Set((nama?.candidates ?? []).map((c) => word(c.name)))].join(' / ');
  useEffect(() => {
    if (!onPreview) return;
    if (!typed) onPreview(null);
    else if (done) onPreview({ name: typed, nakshatra: done.moon.nakshatra, sub: birthStar, done: true });
    else onPreview({ name: typed, nakshatra: nameStar?.nakshatra, sub: nameStars || undefined, done: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [typed, done, birthStar, nameStar?.nakshatra, nameStars]);

  const focusIn = (cell: string) => requestAnimationFrame(() => document.getElementById(`${uid}-${cell}`)?.querySelector('input')?.focus());
  const dateGiven = !!(date.d || date.m || date.y), timeGiven = !!(time.h || time.m);
  const ready = !!typed && (!dateGiven || dateCheck.state === 'ok') && (!timeGiven || timeCheck.state === 'ok');
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!ready) {
      setTried(true);
      focusIn(!typed ? 'name' : dateGiven && dateCheck.state !== 'ok' ? 'date' : 'time');
      return;
    }
    const timeKnown = timeCheck.state === 'ok';
    const p: Profile = {
      id, createdAt, name: typed, relation: 'other', ...(slot && { gender: slot === 'bride' ? 'f' as const : 'm' as const }),
      ...(dateCheck.state === 'ok' && { birth: { date: dateCheck.date, ...(timeKnown && { time: timeCheck.time }), timeKnown, placeId: born.id, ...(!place && { placeKnown: false as const }) } }),
    };
    let chart: BirthChart | null = null;
    try {
      const read = await readPerson(p);
      chart = read.chart;
      p.derived = derivedFrom(chart, read.nama);
    } catch { /* saved all the same; the chart is worked out again where it is needed */ }
    await save(p);
    onSaved(p);
    if (chart) setDone(chart);
    else onClose();
  };
  const reopen = (field: 'time' | 'place') => { setDone(null); setMore((m) => ({ ...m, [field]: true })); focusIn(field); };

  if (done) {
    const timeKnown = timeCheck.state === 'ok';
    const approx = !timeKnown ? 'family.approxTimeUnknown' as const : place ? null : 'approx' as const;
    return (
      <Sheet labelledBy="quick-h" testId="quick-sheet" closeLabel={t('form.close')} onClose={onClose} initialFocus="[data-testid=quick-back]">
        <div className={s.done} role="status">
          <span className={s.star}><StarPattern nakshatra={done.moon.nakshatra} width={58} height={36} line={4} starScale={2} /></span>
          <div>
            <p className={`${n.t13} ${n.mut}`}>{t('reveal.nakSub')} · {typed}</p>
            <h2 className={n.h2} id="quick-h">{birthStar}</h2>
            {approx ? <p className={`${n.t13} ${n.mut}`}>{t(approx)}</p> : null}
          </div>
        </div>
        <div className={n.grid2}>
          <FactTile fact="rasi" label={t('reveal.rasi')} delay={150} segments={12}
            value={(done.dayRange?.rasis ?? []).length > 1 ? done.dayRange!.rasis.map((r) => (names ? word(names.rasis[r - 1]!) : '')).join(' / ') : word(done.moon.rasiName)}
            lit={done.dayRange?.rasis ?? [done.moon.rasi]} />
          {done.lagna ? <FactTile fact="lagna" label={t('reveal.lagna')} delay={250} segments={12} value={word(done.lagna.rasiName)} lit={[done.lagna.rasi]} />
            : timeKnown ? <AskTile testId="quick-add-place" label={t('reveal.lagna')} segments={12} delay={250} ask={t('reveal.addPlace')} onClick={() => reopen('place')} />
              : <AskTile testId="quick-add-time" label={t('reveal.lagna')} segments={12} delay={250} ask={t('quick.addTime')} onClick={() => reopen('time')} />}
        </div>
        <button type="button" className={n.go} data-testid="quick-back" onClick={onClose}>{t(slot ? 'exit.match' : 'exit.muhurtham')}<ArrowIcon /></button>
      </Sheet>
    );
  }
  return (
    <Sheet labelledBy="quick-h" testId="quick-sheet" closeLabel={t('form.close')} onClose={onClose} initialFocus="[data-testid=quick-name]">
      <div className={s.top}>
        <h2 className={n.h2} id="quick-h">{t(slot ? `quick.title.${slot}` : 'quick.title.with')}</h2>
        <button type="button" className={n.rnd} aria-label={t('form.close')} onClick={onClose}><Icon name="close" size={20} /></button>
      </div>
      <form className={s.form} onSubmit={submit} noValidate autoComplete="off">
        <div id={`${uid}-name`}>
          <label className={`${n.t13} ${n.mut}`} htmlFor={`${uid}-n`}>{t('form.name')}</label>
          <input id={`${uid}-n`} className={`${n.big} ${s.name}`} data-testid="quick-name" autoComplete="off" autoCapitalize="words" spellCheck={false} placeholder={t('form.namePlaceholder')} value={name}
            aria-invalid={(tried && !typed) || undefined} aria-describedby={tried && !typed ? `${uid}-ne` : undefined} onChange={(e) => setName(e.target.value)} />
          {tried && !typed ? <Fix id={`${uid}-ne`}><span>{t('form.nameError')}</span></Fix> : nameStar ? <NameReply nama={nama} /> : typed ? null : <p className={`${n.t13} ${n.mut} ${s.hint}`}>{t('quick.name.hint')}</p>}
        </div>
        <div id={`${uid}-date`}>
          <p className={`${n.t13} ${n.mut} ${n.b6}`} id={`${uid}-dl`}>{t('form.date')}</p>
          <DateBoxes value={date} onChange={setDate} labelledBy={`${uid}-dl`} testId="quick-date" invalid={wrongBoxes(dateCheck)} describedBy={`${uid}-de`} />
          <DateProblem id={`${uid}-de`} check={dateCheck} parts={date} onFix={(x) => setDate(partsOf(x))} />
          <DayReply day={day} />
        </div>
        {more.time || more.place ? (
          <div className={s.pair}>
            {more.time ? (
              <div id={`${uid}-time`}>
                <p className={`${n.t13} ${n.mut} ${n.b6}`} id={`${uid}-tl`}>{t('form.time')}</p>
                <TimeBoxes value={time} onChange={setTime} labelledBy={`${uid}-tl`} testId="quick-time" invalid={timeCheck.state === 'bad' ? 2 : 0} describedBy={`${uid}-te`} />
                {timeCheck.state === 'bad' ? <Fix id={`${uid}-te`}><span>{t('ask.time.bad')}</span></Fix> : null}
              </div>
            ) : null}
            {more.place ? (
              <div id={`${uid}-place`}>
                <p className={`${n.t13} ${n.mut} ${n.b6}`} id={`${uid}-pl`}>{t('form.place')}</p>
                <PlaceField small nameOnly picked={place} onPick={setPlace} testId="quick-place" placeholder={t('form.placePlaceholder')} labelledBy={`${uid}-pl`} limit={3} />
              </div>
            ) : null}
          </div>
        ) : null}
        {more.time && more.place ? null : (
          <div className={n.chips} data-testid="quick-more">
            {more.time ? null : <button type="button" className={n.chip} onClick={() => { setMore({ ...more, time: true }); focusIn('time'); }}><Icon name="plus" size={18} />{t('form.time')}</button>}
            {more.place ? null : <button type="button" className={n.chip} onClick={() => { setMore({ ...more, place: true }); focusIn('place'); }}><Icon name="plus" size={18} />{t('form.place')}</button>}
          </div>
        )}
        <button type="submit" className={n.go} data-testid="quick-add" aria-disabled={!ready || undefined}>{slot ? (typed ? t('quick.add', { name: typed }) : t('quick.add.empty')) : typed ? t('quick.add.dates', { name: typed }) : t('quick.add.dates.empty')}<ArrowIcon /></button>
      </form>
      <p className={`${n.priv} ${n.mut}`}><Icon name="lock" size={16} /><span>{t('form.privacy')}</span></p>
    </Sheet>
  );
}
