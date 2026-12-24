// Change one thing about a saved person (Design 3.0, boards Edit-*): their sky above, a line for each answer below. A
// line opens in place, says whether the birth star stays or moves, and saves on its own.
import { useEffect, useId, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { askBirthOf } from '../askStore';
import { checkDate, checkTime, partsOf, type DateParts } from '../birthDate';
import { clockPart, PART_KEY } from '../components/AngaTimeline';
import { DayReply, NameReply } from '../components/BirthReplies';
import { DateProblem, Fix, wrongBoxes } from '../components/DateProblem';
import { Icon } from '../components/Icon';
import { NightSky } from '../components/NightSky';
import { DateBoxes, TimeBoxes, type TimeParts } from '../components/NumberBoxes';
import { PlaceField } from '../components/PlaceField';
import { BackIcon, PencilIcon, Spark } from '../components/SkyGlyphs';
import { StarPattern } from '../components/StarPattern';
import { longDate, todayIn } from '../dates';
import { sunMinutes } from '../dayWheel';
import { useBirthDay, useNameStar } from '../hooks/useBirthSky';
import { usePlace } from '../hooks/useDay';
import { derivedFrom, readPerson, useNames } from '../hooks/useEngine';
import { useName, useT } from '../i18n';
import { placeName, type Place } from '../places';
import { approxKey, RELATION_CHOICES, relationChoice, useProfiles, type Birth, type Gender, type Profile } from '../profiles';
import { cameFrom, navigate } from '../router';
import { useSettings } from '../store/settings';
import n from '../styles/night.module.css';
import s from './Edit.module.css';

type Field = 'name' | 'relation' | 'date' | 'time' | 'place';
type Patch = Partial<Pick<Profile, 'name' | 'relation' | 'gender' | 'birth'>>;
const QUIET = [[80, 40, 310, 250]] as const;

export function EditScreen({ id, place = false }: { id: string; place?: boolean }) {
  const t = useT();
  const word = useName();
  const lang = useSettings((st) => st.lang);
  const names = useNames();
  const profile = useProfiles((st) => st.profiles.find((p) => p.id === id));
  const save = useProfiles((st) => st.save);
  const town = usePlace(profile?.birth?.placeId ?? '');
  const { nama } = useNameStar(profile && !profile.derived?.nakshatra ? profile.name : '');
  const [open, setOpen] = useState<Field | null>(place && profile?.birth ? 'place' : null);
  /** What the open line would change, once it is a whole answer. */
  const pending = useRef<Patch | null>(null);
  const back = () => { if (cameFrom()) window.history.back(); else navigate('family'); };

  const header = <header className={n.hd}><button type="button" className={n.rnd} aria-label={t('nav.back')} onClick={back}><BackIcon /></button></header>;
  if (!profile) return <div className={`${n.sky} ${n.night}`}>{header}</div>;

  const { birth, derived } = profile;
  const approx = approxKey(birth);
  const nameStar = nama?.candidates[0];
  const star = derived?.nakshatra ?? nameStar?.nakshatra;
  const line = derived?.nakshatra && names
    ? [word(names.nakshatras[derived.nakshatra - 1]!), birth?.timeKnown ? derived.pada : null, derived.rasi ? word(names.rasis[derived.rasi - 1]!) : null].filter(Boolean).join(' · ')
    : nameStar ? `“${nama!.aksharam}” · ${word(nameStar.name)}` : '';

  const store = async () => {
    const patch = pending.current;
    pending.current = null;
    if (!patch) return;
    const next: Profile = { ...useProfiles.getState().profiles.find((p) => p.id === id)!, ...patch };
    if ('name' in patch || 'birth' in patch) {
      try {
        const read = await readPerson(next);
        next.derived = derivedFrom(read.chart, read.nama);
      } catch { delete next.derived; /* worked out again by Reveal */ }
    }
    await save(next);
  };
  const focusRow = (f: Field) => requestAnimationFrame(() => document.getElementById(`edit-${f}`)?.focus());
  const close = (f: Field) => { pending.current = null; setOpen(null); focusRow(f); };
  const submit = async (f: Field) => { await store(); setOpen(null); focusRow(f); };
  // Going on to the next line keeps what was changed in this one.
  const move = async (f: Field) => { await store(); setOpen(f); };

  const choice = relationChoice(profile);
  const row = (f: Field, label: string, value: string | null, form: () => ReactNode) => open === f ? (
    <div className={s.open} key={f} data-testid="edit-open" onKeyDown={(e) => { if (e.key === 'Escape') close(f); }}>{form()}</div>
  ) : (
    <button type="button" key={f} id={`edit-${f}`} className={s.row} data-testid="edit-row" onClick={() => void move(f)}>
      <span className={s.text}>
        {value ? <span className={s.label}>{label}</span> : null}
        <span className={s.value}>{value ?? label}</span>
      </span>
      {value ? <PencilIcon /> : <Icon name="plus" size={20} />}
    </button>
  );
  const common = (f: Field) => ({ profile, onDraft: (p: Patch | null) => { pending.current = p; }, onSave: () => void submit(f), onClose: () => close(f) });

  return (
    <div className={`${n.sky} ${n.night}`}>
      <NightSky seed={81} quiet={QUIET} />
      {header}
      <div className={s.person}>
        <div className={s.pattern}>{star ? <StarPattern key={star} nakshatra={star} width={216} height={130} /> : null}</div>
        <p className={s.name}>{profile.name}</p>
        <p className={`${n.t14} ${s.line}`} data-testid="edit-line">{line}</p>
        {approx ? <p className={`${n.t13} ${s.line}`}>{t(approx)}</p> : null}
      </div>
      <main className={`${n.sheet} ${s.sheet}`} id="main">
        <h1 className={n.h2}>{t('form.editTitle')}</h1>
        <div className={s.rows}>
          {row('name', t('form.name'), profile.name, () => <NameField {...common('name')} />)}
          {row('relation', t('form.relation'), [t(`rel.${choice}`), profile.gender && t(`gender.${profile.gender}`)].filter(Boolean).join(' · '), () => <RelationField {...common('relation')} />)}
          {birth ? (
            <>
              {row('date', t('form.date'), longDate(birth.date, lang), () => <DateField {...common('date')} birth={birth} town={town} />)}
              {row('time', t('form.time'), birth.time ?? t('form.timeUnknown'), () => <TimeField {...common('time')} birth={birth} town={town} />)}
              {row('place', t('form.place'), birth.placeKnown === false ? null : placeName(town, lang), () => <PlaceRow {...common('place')} birth={birth} town={town} />)}
            </>
          ) : (
            <button type="button" className={s.row} data-testid="edit-add-birth" onClick={() => askBirthOf(profile)}><span className={`${s.text} ${s.value}`}>{t('family.addBirth')}</span><Icon name="plus" size={20} /></button>
          )}
        </div>
        <p className={`${n.priv} ${n.mut} ${s.priv}`}><Icon name="lock" size={16} /><span>{t('form.privacy')}</span></p>
      </main>
    </div>
  );
}

type FieldProps = { profile: Profile; onDraft: (p: Patch | null) => void; onSave: () => void; onClose: () => void };
type BirthFieldProps = FieldProps & { birth: Birth; town: Place };

/** The open line: its field, the answer from the sky, Save and Close. `whole` is false while the answer is not finished. */
function OpenRow({ onSave, onClose, whole, label, children }: { onSave: () => void; onClose: () => void; whole: boolean; label?: string; children: ReactNode }) {
  const t = useT();
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => { (form.current?.querySelector<HTMLElement>('input, [aria-pressed=true], button'))?.focus({ preventScroll: true }); form.current?.scrollIntoView({ block: 'nearest' }); }, []);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (whole) onSave();
    else form.current?.querySelector<HTMLElement>('[aria-invalid=true], input:placeholder-shown, input')?.focus();
  };
  return (
    <form ref={form} onSubmit={submit} noValidate autoComplete="off">
      {children}
      <div className={s.buttons}>
        <button type="submit" className={n.go} data-testid="edit-save" aria-disabled={!whole || undefined}>{label ?? t('edit.save')}</button>
        <button type="button" className={n.sec} onClick={onClose}>{t('form.close')}</button>
      </div>
    </form>
  );
}

function NameField({ profile, onDraft, ...row }: FieldProps) {
  const t = useT();
  const id = useId();
  const [name, setName] = useState(profile.name);
  const { nama } = useNameStar(name);
  const whole = !!name.trim();
  return (
    <OpenRow {...row} whole={whole}>
      <label className={s.label} htmlFor={id}>{t('form.name')}</label>
      <input id={id} className={`${n.big} ${s.nameInput}`} value={name} autoComplete="off" autoCapitalize="words" spellCheck={false} placeholder={t('form.namePlaceholder')}
        aria-invalid={!whole || undefined} aria-describedby={whole ? undefined : `${id}-e`}
        onChange={(e) => { setName(e.target.value); onDraft(e.target.value.trim() ? { name: e.target.value.trim() } : null); }} />
      {whole ? <NameReply nama={nama} /> : <Fix id={`${id}-e`}><span>{t('form.nameError')}</span></Fix>}
    </OpenRow>
  );
}

function RelationField({ profile, onDraft, ...row }: FieldProps) {
  const t = useT();
  const id = useId();
  const [v, setV] = useState({ choice: relationChoice(profile), gender: profile.gender });
  const chosen = RELATION_CHOICES.find((r) => r.id === v.choice)!;
  const pick = (next: typeof v) => {
    const r = RELATION_CHOICES.find((x) => x.id === next.choice)!;
    const gender = r.gender ?? next.gender;
    setV({ choice: next.choice, gender });
    onDraft({ relation: r.relation, ...(gender && { gender }) });
  };
  return (
    <OpenRow {...row} whole>
      <p className={s.label} id={`${id}-r`}>{t('form.relation')}</p>
      <div className={n.chips} role="group" aria-labelledby={`${id}-r`}>
        {RELATION_CHOICES.map((r) => <button key={r.id} type="button" className={n.chip} aria-pressed={r.id === v.choice} onClick={() => pick({ ...v, choice: r.id })}>{t(`rel.${r.id}`)}</button>)}
      </div>
      {chosen.gender ? null : (
        <>
          <p className={`${s.label} ${s.second}`} id={`${id}-g`}>{t('form.gender')}</p>
          <div className={n.chips} role="group" aria-labelledby={`${id}-g`}>
            {(['f', 'm', 'x'] as Gender[]).map((g) => <button key={g} type="button" className={n.chip} aria-pressed={g === v.gender} onClick={() => pick({ ...v, gender: g })}>{t(`gender.${g}`)}</button>)}
          </div>
        </>
      )}
    </OpenRow>
  );
}

function DateField({ profile, birth, town, onDraft, ...row }: BirthFieldProps) {
  const t = useT();
  const id = useId();
  const [parts, setParts] = useState<DateParts>(() => partsOf(birth.date));
  const today = todayIn(town.tz);
  const check = checkDate(parts, today);
  const next = check.state === 'ok' ? { ...birth, date: check.date } : null;
  const type = (v: DateParts) => {
    setParts(v);
    const c = checkDate(v, today);
    onDraft(c.state === 'ok' ? { birth: { ...birth, date: c.date } } : null);
  };
  return (
    <OpenRow {...row} whole={!!next}>
      <p className={s.label} id={`${id}-l`}>{t('form.date')}</p>
      <DateBoxes value={parts} onChange={type} labelledBy={`${id}-l`} testId="edit-field" invalid={wrongBoxes(check)} describedBy={`${id}-e`} />
      <DateProblem id={`${id}-e`} check={check} parts={parts} onFix={(d) => type(partsOf(d))} />
      <DayReply day={useBirthDay(next?.date ?? null, town)} />
      <StarStatus profile={profile} birth={next} />
    </OpenRow>
  );
}

function TimeField({ profile, birth, town, onDraft, ...row }: BirthFieldProps) {
  const t = useT();
  const id = useId();
  const [parts, setParts] = useState<TimeParts>(() => { const [h = '', m = ''] = (birth.time ?? '').split(':'); return { h, m }; });
  const [unknown, setUnknown] = useState(!birth.timeKnown);
  const day = useBirthDay(birth.date, town);
  const check = checkTime(parts.h, parts.m);
  const with_ = (time: string | null): Birth => { const { time: _t, ...rest } = birth; return time ? { ...rest, time, timeKnown: true } : { ...rest, timeKnown: false }; };
  const next = unknown ? with_(null) : check.state === 'ok' ? with_(check.time) : null;
  const type = (v: TimeParts) => {
    setParts(v);
    setUnknown(false);
    const c = checkTime(v.h, v.m);
    onDraft(c.state === 'ok' ? { birth: with_(c.time) } : null);
  };
  const toggle = () => {
    const on = !unknown;
    setUnknown(on);
    if (on) setParts({ h: '', m: '' });
    onDraft(on ? { birth: with_(null) } : null);
  };
  const minute = check.state === 'ok' ? Number(parts.h) * 60 + Number(parts.m) : null;
  return (
    <OpenRow {...row} whole={!!next} label={t('edit.saveTime')}>
      <p className={s.label} id={`${id}-l`}>{t('form.time')}</p>
      <div className={s.time}>
        <TimeBoxes value={parts} onChange={type} labelledBy={`${id}-l`} testId="edit-field" invalid={check.state === 'bad' ? 2 : 0} describedBy={`${id}-e`} />
        <span className={`${n.t16} ${n.b6} ${s.part}`}>{minute !== null && day ? t(PART_KEY[clockPart(minute, sunMinutes(day))]) : null}</span>
      </div>
      {check.state === 'bad' ? <Fix id={`${id}-e`}><span>{t('ask.time.bad')}</span></Fix> : null}
      <button type="button" className={`${n.chip} ${s.unknown}`} aria-pressed={unknown} onClick={toggle}>{unknown ? <Icon name="check" size={18} /> : null}{t('form.timeUnknown')}</button>
      <StarStatus profile={profile} birth={next} />
    </OpenRow>
  );
}

function PlaceRow({ profile, birth, town, onDraft, ...row }: BirthFieldProps) {
  const t = useT();
  const id = useId();
  const known = birth.placeKnown !== false;
  const [picked, setPicked] = useState<Place | null | undefined>(undefined); // undefined: as saved
  const shown = picked === undefined ? (known ? town : null) : picked;
  const { placeKnown: _p, ...rest } = birth;
  const next = shown ? { ...rest, placeId: shown.id } : null;
  return (
    <OpenRow {...row} whole={!!next}>
      <p className={s.label} id={`${id}-l`}>{t('form.place')}</p>
      <div className={s.place}><PlaceField small picked={shown} testId="edit-field" placeholder={t('form.placePlaceholder')} labelledBy={`${id}-l`}
        onPick={(p) => { setPicked(p); onDraft(p ? { birth: { ...rest, placeId: p.id } } : null); }} /></div>
      <StarStatus profile={profile} birth={next} />
    </OpenRow>
  );
}

/** What a change to the birth details does to the birth star, before it is saved. */
function StarStatus({ profile, birth }: { profile: Profile; birth: Birth | null }) {
  const t = useT();
  const word = useName();
  const names = useNames();
  const lang = useSettings((st) => st.lang);
  const key = birth && JSON.stringify(birth) !== JSON.stringify(profile.birth) ? JSON.stringify([profile.name, birth]) : null;
  const [read, setRead] = useState<{ key: string; stars: number[]; pada: number | null } | null>(null);
  const input = useMemo(() => birth, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!key || !input) return;
    let live = true;
    readPerson({ name: profile.name, birth: input }).then(({ chart }) => {
      if (live && chart) setRead({ key, stars: chart.dayRange?.nakshatras.length ? chart.dayRange.nakshatras : [chart.moon.nakshatra], pada: input.timeKnown ? chart.moon.pada : null });
    }).catch(() => undefined);
    return () => { live = false; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  let text = null;
  if (key && read?.key === key && names) {
    const was = profile.derived;
    const same = read.stars.length === 1 && read.stars[0] === was?.nakshatra;
    // The pada is named where the star is not enough to tell what changed; the Telugu line always carries it.
    const pada = read.pada && (lang === 'te' || !same || read.pada !== was?.pada) ? ` · ${read.pada}` : '';
    text = t(same ? 'edit.same' : 'edit.moved', { star: read.stars.map((x) => word(names.nakshatras[x - 1]!)).join(' / ') + pada });
  }
  return <p className={`${n.t14} ${s.status}`} role="status" data-testid="edit-status">{text ? <><Spark size={16} color="var(--az-caution)" /><span>{text}</span></> : null}</p>;
}
