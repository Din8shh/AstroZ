// Pieces shared by the muhurtham finder, its detail screen and New house.
import { useEffect, useMemo, useState } from 'react';
import type { Door, EventId, MuhurthamQuery, MuhurthamWindowView } from '../../engine/api';
import { useAsk } from '../askStore';
import { Icon } from '../components/Icon';
import { AddProfileChip, ProfileChip } from '../components/ProfileChip';
import { QuickAdd } from '../components/QuickAdd';
import { WhySheet, type Factor } from '../components/WhySheet';
import { buildIcs, downloadIcs } from '../ics';
import { useName, useT, type MessageKey } from '../i18n';
import { muhurthamId, type KeptMuhurtham } from '../keptStore';
import { useNameStar } from '../hooks/useBirthSky';
import { useMhText } from '../muhurthamText';
import { placeName, type Place } from '../places';
import { relationChoice, useProfiles, type Profile } from '../profiles';
import { useSettings } from '../store/settings';
import { dayMonth, shortDate } from '../dates';
import type { Lang } from '../types';
import s from './Muhurtham.module.css';

export const hm = (x: { time: string }) => x.time.slice(0, 5);
/** "09:40 – 10:45"; a window that runs past midnight names the end's civil date ("23:40 – 00:30, 3 Dec"). */
export const windowLabel = (w: MuhurthamWindowView, lang: Lang = 'en') =>
  `${hm(w.start)} – ${hm(w.end)}${w.end.date !== w.start.date ? `, ${shortDate(w.end.date, lang)}` : ''}`;
/** A full-day (vivaham) window after midnight belongs to the previous panchangam day: its civil date differs from w.date. */
export const afterMidnight = (w: MuhurthamWindowView) => w.start.date !== w.date;

/** A window as something to keep on Today: when it is and what was asked, so its screen can work it out again. */
export function keptOf(w: MuhurthamWindowView, q: { base: KeptMuhurtham['base']; event: EventId; place: Place; peopleIds: string[]; door?: Door | undefined }): KeptMuhurtham {
  const moment = (x: { date: string; time: string }) => ({ date: x.date, time: x.time });
  const what = { event: q.event, date: w.date, placeId: q.place.id, peopleIds: q.peopleIds };
  return { kind: 'muhurtham', id: muhurthamId(what), base: q.base, ...what, start: moment(w.start), end: moment(w.end), ...(q.door && { door: q.door }) };
}

/** Saved people whose star is known (needed for tarabalam / chandrabalam), from the birth details or from the name. */
export function useParticipantProfiles(): Profile[] {
  const all = useProfiles((st) => st.profiles);
  return useMemo(() => all.filter((p) => bornStar(p) || p.derived?.namaNakshatra?.length), [all]);
}

/** Star and rasi from the birth details. */
export function bornStar(p: Profile): { nakshatra: number; rasi: number } | null {
  const { nakshatra, rasi } = p.derived ?? {};
  return nakshatra && rasi ? { nakshatra, rasi } : null;
}

/** What the engine asks about each person: the star of the birth details, or the name when there are none. */
export function participantsOf(profiles: Profile[], ids: string[]): MuhurthamQuery['people'] {
  return profiles.filter((p) => ids.includes(p.id)).map((p) => ({ id: p.id, ...(bornStar(p) ?? { name: p.name, ...(p.nameStar && { star: p.nameStar }) }) }));
}

/** Default people: self and spouse when saved, else the first person; and whoever was just added from this screen.
 *  Someone known by name alone is chosen only by the reader, because a star from a name is approximate. */
export function useDefaultPeople(profiles: Profile[], initial: string[] | undefined): [string[], (ids: string[]) => void] {
  const [added] = useState(() => { const f = useAsk.getState().finished; return f?.from?.startsWith('wishes/') && profiles.some((p) => p.id === f.id) ? [f.id] : []; });
  const [ids, setIds] = useState<string[]>(() => (initial ? [...new Set([...initial, ...added])] : []));
  useEffect(() => {
    if (initial || ids.length || !profiles.length) return;
    const born = profiles.filter(bornStar);
    const pick = born.filter((p) => p.relation === 'self' || p.relation === 'spouse').map((p) => p.id);
    setIds(pick.length || added.length ? [...new Set([...pick, ...added])] : born.slice(0, 1).map((p) => p.id));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profiles.length]);
  return [ids, setIds];
}

/** Whom the dates are for. Someone new is added in a sheet over the form (Design 3.0), so nothing chosen there is lost. */
export function PeoplePicker({ profiles, ids, home, onChange }: { profiles: Profile[]; ids: string[]; home: Place; onChange: (ids: string[]) => void }) {
  const t = useT();
  const { nak } = useMhText();
  const [adding, setAdding] = useState(false);
  const [joined, setJoined] = useState<Profile | null>(null);
  const star = joined?.derived?.nakshatra;
  return (
    <div data-testid="mh-people">
      <div className={s.people}>
        {profiles.map((p) => {
          const fresh = p.id === joined?.id;
          return (
            <ProfileChip key={p.id} name={p.name} testId={fresh ? 'mh-new' : undefined} selected={ids.includes(p.id)}
              sub={!bornStar(p) ? t('approx') : fresh && star ? nak(star) : t(`rel.${relationChoice(p)}`)}
              onClick={() => onChange(ids.includes(p.id) ? ids.filter((x) => x !== p.id) : [...ids, p.id])} />
          );
        })}
        <AddProfileChip label={t('mh.addPerson')} testId="mh-add" onClick={() => setAdding(true)} />
      </div>
      {profiles.filter((p) => ids.includes(p.id) && !bornStar(p)).map((p) => <WhichStar key={p.id} person={p} />)}
      <p className={s.joined} role="status">{joined && !adding ? <span data-testid="mh-added-note"><Icon name="check" size={18} />{t('mh.joined', { name: joined.name })}</span> : null}</p>
      {adding ? <QuickAdd home={home} onSaved={(p) => { setJoined(p); onChange([...ids, p.id]); }} onClose={() => setAdding(false)} /> : null}
    </div>
  );
}

/** A name alone can fit more than one star. The one counted is shown, and the reader can say which it is, once for good. */
function WhichStar({ person }: { person: Profile }) {
  const t = useT();
  const word = useName();
  const { nama } = useNameStar(person.name);
  const save = useProfiles((st) => st.save);
  if (!nama || nama.candidates.length < 2) return null;
  const id = (c: { nakshatra: number; pada: number }) => `${c.nakshatra}-${c.pada}`;
  const all = nama.candidates.map((c) => ({ id: id(c), text: `${word(c.name)} · ${c.pada}` }));
  const own = person.nameStar && id(person.nameStar);
  const label = t('mh.whichStar', { name: person.name });
  return (
    <div className={s.whichStar} data-testid="mh-which-star">
      <p className={s.note}>{label}</p>
      <Choices label={label} options={all} value={all.some((c) => c.id === own) ? own! : all[0]!.id}
        onChange={(x) => { const [nakshatra, pada] = x.split('-').map(Number) as [number, number]; void save({ ...person, nameStar: { nakshatra, pada } }); }} />
    </div>
  );
}

/** The single-select chip row used for event, range and door. */
export function Choices<T extends string>({ label, options, value, onChange }: { label: string; options: { id: T; text: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className={s.choices} role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={o.id} type="button" role="radio" aria-checked={o.id === value} className={s.choice} onClick={() => onChange(o.id)}>
          {o.id === value ? <CheckMark /> : null}{o.text}
        </button>
      ))}
    </div>
  );
}
const CheckMark = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
);

/** The Why sheet for one window: the five angas with their status, each person's strength, and the method. */
export function WindowWhy({ w, event, people, onClose }: { w: MuhurthamWindowView; event: EventId; people: { id: string; name: string }[]; onClose: () => void }) {
  const t = useT();
  const name = useName();
  const { lines } = useMhText();
  const lang = useSettings((st) => st.lang);
  const quality = (id: string) => (w.reasons.find((r) => r.ruleId === id)?.values.quality === 'good' ? 'good' : 'mixed');
  const factors: Factor[] = [
    { label: t('today.tithi'), value: `${name(w.panchanga.paksha.name)} · ${name(w.panchanga.tithi.name)}`, status: w.reasons.some((r) => r.ruleId === 'mh.tithi') ? quality('mh.tithi') : 'good' },
    { label: t('today.nakshatram'), value: name(w.panchanga.nakshatra.name), status: quality('mh.nakshatra') },
    { label: t('mhd.vaaram'), value: name(w.panchanga.vara.name), status: quality('mh.vara') },
    { label: t('today.yogam'), value: name(w.panchanga.yoga.name), status: 'good' },
    { label: t('today.karanam'), value: name(w.panchanga.karana.name), status: 'good' },
    ...w.people.map((p): Factor => {
      const who = people.find((x) => x.id === p.id)?.name ?? '';
      return { label: who, value: `${t('today.tarabalam')}: ${name(p.tara.name)} · ${t('today.chandrabalam')}: ${p.house}`, status: p.taraStatus === 'good' && p.chandraStatus === 'good' ? 'good' : 'mixed' };
    }),
  ];
  return (
    <WhySheet title={`${dayMonth(w.start.date, lang)} · ${windowLabel(w, lang)}`} kicker={t('why.kicker')} closeLabel={t('form.close')} factors={factors} method={t('mhd.method')} onClose={onClose}>
      <ul className={s.whyLines}>
        {lines(w, event, people, 6).map((l, i) => <li key={i}>{l.text}</li>)}
      </ul>
    </WhySheet>
  );
}

/** .ics for a window: event name + town; never names or birth details. */
export function useCalendarExport() {
  const t = useT();
  const lang = useSettings((st) => st.lang);
  return (w: MuhurthamWindowView, event: EventId, place: Place, alarmMinutes?: number) => {
    const ics = buildIcs({
      uid: `${w.start.jdUt.toFixed(5)}-${event}@astroz`,
      title: t(`event.${event}.muhurtham` as MessageKey),
      start: w.start.jdUt, end: w.end.jdUt,
      location: placeName(place, lang),
      description: t('ics.description'),
      ...(alarmMinutes !== undefined && { alarmMinutes }),
    });
    downloadIcs(ics, `astroz-${event}-${w.date}.ics`);
  };
}
