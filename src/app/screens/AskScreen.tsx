// "The sky asks" (Design 3.0 wave A, boards Ask-*): one question a screen. Who, name, date, time, place, and each
// answer gives something back: a face, the name's star, that day's moon, the sun at that hour, that morning's
// sunrise. Skip is on every step and a name alone is enough. Answers wait in memory (askStore) until the end; the
// routes hold only the name of the step. One screen stays mounted through all five, so the sky does not blink.
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import type { BirthChart } from '../../engine/api';
import { getEngine, initEngine } from '../../engine/client';
import { askedFrom, profileFrom, STEPS, useAsk, type Draft, type Step } from '../askStore';
import { checkDate, checkTime, partsOf, type DateParts } from '../birthDate';
import { clockPart, PART_KEY } from '../components/AngaTimeline';
import { AskProgress } from '../components/AskProgress';
import { BirthSettle } from '../components/BirthSettle';
import { ElderSheet } from '../components/ElderSheet';
import { Icon } from '../components/Icon';
import { MoonDisc } from '../components/MoonDisc';
import { faceFor, MugguFace } from '../components/MugguFace';
import { NightSky } from '../components/NightSky';
import { DateBoxes, TimeBoxes, type TimeParts } from '../components/NumberBoxes';
import { PlaceField } from '../components/PlaceField';
import { Horizon } from '../components/SkyBackdrop';
import { ArrowIcon, BackIcon, CautionIcon, IosShareIcon, Spark } from '../components/SkyGlyphs';
import { StarPattern } from '../components/StarPattern';
import { SunArc } from '../components/SunArc';
import { hm, sunMinutes, type SunMinutes } from '../dayWheel';
import { longDate, shortDayMonth, todayIn } from '../dates';
import { useBirthDay, useNameStar } from '../hooks/useBirthSky';
import { usePlace } from '../hooks/useDay';
import { prefersReducedMotion } from '../hooks/useDayTime';
import { birthInput, derivedFrom } from '../hooks/useEngine';
import { useName, useT } from '../i18n';
import { placeName, placesById, type Place } from '../places';
import { newId, RELATION_CHOICES, useProfiles, type Gender, type Profile, type RelationChoice } from '../profiles';
import { navigate, replaceWith, unwind } from '../router';
import { useSettings } from '../store/settings';
import { skyAt, skyBackground } from '../sky';
import n from '../styles/night.module.css';
import s from './Ask.module.css';

/** Stars fly (0.9 s) and the lines draw; then Reveal's sheet rises. 2.4 s in all with the sheet. */
const SETTLE_MS = 1700;
/** Where the questions and the sky's answers stand (390 px wide boxes): no star behind words. */
const QUIET = [[16, 62, 374, 372], [70, 372, 320, 470], [30, 490, 360, 700], [60, 776, 372, 834]] as const;
/** The sky before the engine has that day's sun. */
const PLAIN_SUN: SunMinutes = { sr: 360, ss: 1080, nsr: 1800 };

const path = (step: Step) => (step === 'who' ? ['new'] : ['new', step]);
const minutesOf = (time: string | null) => { if (!time) return null; const [h, m] = time.split(':').map(Number); return h! * 60 + m!; };

export function AskScreen({ step: segment }: { step?: string | undefined }) {
  const t = useT();
  const lang = useSettings((st) => st.lang);
  const homePlaceId = useSettings((st) => st.homePlaceId);
  const home = usePlace(homePlaceId);
  const step: Step = (STEPS as readonly string[]).includes(segment ?? '') ? (segment as Step) : 'who';
  const index = STEPS.indexOf(step);
  const draft = useAsk((st) => st.draft);
  const save = useProfiles((st) => st.save);
  const [entry] = useState(index);
  const [settle, setSettle] = useState<{ profile: Profile; chart: BirthChart; city: string } | null>(null);
  const [dragging, setDragging] = useState(false);
  const leaving = useRef(false);
  const timer = useRef(0);

  // Opened from a link: start with nothing given. Opened on a later step with nothing given (a reload): start over.
  const lost = index > 0 && !draft?.name.trim() && !(index === 1 && draft);
  useEffect(() => {
    if (leaving.current) return;
    if (!draft) useAsk.getState().begin({ from: askedFrom() });
    if (lost) replaceWith('family', 'new');
  }, [draft, lost]);

  // Half-given answers are dropped when the reader goes elsewhere.
  const mounted = useRef(0);
  useEffect(() => {
    mounted.current++;
    return () => {
      mounted.current--;
      window.clearTimeout(timer.current);
      window.setTimeout(() => { if (!mounted.current && !leaving.current) useAsk.getState().reset(); });
    };
  }, []);

  const place = draft?.place ?? home;
  const day = useBirthDay(draft?.date ?? null, place);
  if (!draft && !settle) return <div className={`${n.sky} ${n.night}`} />;

  const steps = Math.max(0, index - entry);
  /** Back to the screen that asked, dropping what was given. */
  const leave = () => {
    const from = useAsk.getState().draft?.from ?? useAsk.getState().finished?.from;
    if (from) unwind(steps + 1, () => undefined);
    else unwind(steps, () => replaceWith('today'));
  };
  const reveal = (id: string) => {
    window.clearTimeout(timer.current);
    unwind(steps, () => replaceWith('family', id, 'reveal'));
  };
  const finish = async (patch: Partial<Draft> = {}) => {
    if (leaving.current || !draft) return;
    leaving.current = true;
    const d = { ...draft, ...patch };
    const old = useProfiles.getState().profiles.find((p) => p.id === d.id);
    const profile = profileFrom(d, d.name.trim(), home, { id: old?.id ?? newId(), createdAt: old?.createdAt ?? Date.now() });
    let chart: BirthChart | null = null;
    const born = d.place ?? home;
    if (profile.birth) {
      try {
        await initEngine();
        const engine = getEngine();
        const [c, nama] = await Promise.all([engine.birthChart(birthInput(profile.birth, born)), engine.namaNakshatra(profile.name)]);
        chart = c;
        profile.derived = derivedFrom(c, nama);
      } catch { /* Reveal says so and works it out again */ }
    }
    await save(profile);
    if (chart && !prefersReducedMotion()) {
      setSettle({ profile, chart, city: placeName(born, lang) });
      timer.current = window.setTimeout(() => reveal(profile.id), SETTLE_MS);
    }
    useAsk.getState().finish(profile.id);
    if (!chart || prefersReducedMotion()) reveal(profile.id);
  };

  if (settle) {
    const birth = settle.profile.birth!;
    return (
      <div className={`${n.sky} ${n.night} ${s.screen}`}>
        <NightSky seed={21} count={130} quiet={QUIET} />
        <BirthSettle chart={settle.chart} />
        <header className={n.hd}>
          <button type="button" className={n.rnd} aria-label={t('form.close')} onClick={() => { window.clearTimeout(timer.current); leave(); }}><Icon name="close" size={22} /></button>
          <button type="button" className={n.skip} onClick={() => reveal(settle.profile.id)}>{t('ask.skip')}</button>
        </header>
        <main className={`${n.rep} ${s.settling}`} id="main" data-testid="ask-settling" role="status">
          <h1 className={n.sub}>{t('reveal.turning')}</h1>
          <p className={`${n.num} ${s.settleDate}`}>{shortDayMonth(birth.date, lang)} {birth.date.slice(0, 4)}</p>
          <p className={`${n.num} ${s.settleTime}`}>{[birth.time, birth.placeKnown === false ? '' : settle.city].filter(Boolean).join(' · ')}</p>
        </main>
        <Privacy />
      </div>
    );
  }
  if (!draft) return null;

  const d = draft;
  const self = d.relation === 'self';
  const done = [!!d.relation, !!d.name.trim(), !!d.date, !!d.time || d.timeUnknown, !!d.place];
  const goTo = (to: Step) => navigate('family', ...path(to));
  const skip = { who: leave, name: leave, date: () => finish({ date: null }), time: () => goTo('place'), place: () => finish({ place: null }) }[step];
  // Someone already saved with a name only has nothing to save here: skipping the date is leaving.
  const onSkip = step === 'date' && d.id ? leave : skip;
  const minute = step === 'time' ? minutesOf(d.time) : null;
  const sun = day ? sunMinutes(day) : PLAIN_SUN;
  const sky = minute === null ? null : skyAt(minute, sun);
  const dawn = step === 'place' && !!d.place && !!day;
  const shared: StepProps = { d, day, sun, self, goTo };

  return (
    <div className={`${n.sky} ${n.night} ${sky?.tone === 'light' ? `${n.day} ${s.light}` : ''} ${s.screen}`} data-testid="ask-screen" data-step={step}>
      <SkyLayer background={sky ? skyBackground(sky) : dawn ? 'var(--az-ask-dawn)' : null} dragging={dragging} />
      <NightSky seed={21} count={130} quiet={QUIET} opacity={sky ? sky.stars : 1} />
      {step === 'time' ? <Horizon height={92} fill={sky?.tone === 'light' ? 'rgba(150,96,30,.2)' : 'rgba(12,8,36,.55)'} /> : null}
      {dawn ? <SunUp key={d.place!.id} /> : null}
      {step === 'place' ? <Horizon height={104} fill={dawn ? '#2a1640' : 'rgba(8,6,30,.6)'} /> : null}
      <header className={n.hd}>
        {index === entry && step === 'who'
          ? <button type="button" className={n.rnd} aria-label={t('form.close')} onClick={leave}><Icon name="close" size={22} /></button>
          : <button type="button" className={n.rnd} aria-label={t('nav.back')} onClick={() => (steps ? window.history.back() : leave())}><BackIcon /></button>}
        <AskProgress done={done} at={index} />
        <button type="button" className={n.skip} data-testid="ask-skip" onClick={onSkip}>{t('ask.skip')}</button>
      </header>
      {step === 'who' ? <Who {...shared} />
        : step === 'name' ? <NameStep {...shared} />
          : step === 'date' ? <DateStep {...shared} today={todayIn(place.tz)} />
            : step === 'time' ? <TimeStep {...shared} minute={minute} onDrag={setDragging} />
              : <PlaceStep {...shared} home={home} onFinish={() => finish()} />}
      {step === 'who' ? <Privacy /> : step === 'time' || (step === 'place' && dawn) ? null : (
        <div className={n.foot}>
          {done[1] && !d.id ? <button type="button" className={n.txt} data-testid="ask-save-name" onClick={() => finish({ date: null })}>{t('ask.saveName')}</button> : null}
        </div>
      )}
    </div>
  );
}

function Privacy() {
  const t = useT();
  return <div className={`${n.foot} ${n.mid}`}><p className={n.priv} data-testid="ask-privacy"><Icon name="lock" size={18} /><span>{t('form.privacy')}</span></p></div>;
}

/** The sky of an answer over the night, fading from the one before it. While the sun is dragged it simply follows. */
function SkyLayer({ background, dragging }: { background: string | null; dragging: boolean }) {
  const [under, setUnder] = useState<string | null>(null);
  useEffect(() => {
    const id = window.setTimeout(() => setUnder(background), 700);
    return () => window.clearTimeout(id);
  }, [background]);
  return (
    <div className={s.layers} aria-hidden="true">
      {under && background ? <div style={{ background: under }} /> : null}
      {background ? <div key={dragging ? 'drag' : background} className={dragging ? undefined : s.fade} style={{ background }} /> : null}
    </div>
  );
}

/** The answer is complete: on to the button, which also puts the phone's keyboard away so the sky can be seen. */
const toButton = () => { requestAnimationFrame(() => document.getElementById('ask-go')?.focus({ preventScroll: true })); };

type StepProps = { d: Draft; day: ReturnType<typeof useBirthDay>; sun: SunMinutes; self: boolean; goTo: (s: Step) => void };

/** The question, what it gives, the field and the one button. `ready` colours the button; a press before that explains. */
function Question({ title, gives, children, next, ready, onNext, nextId = 'ask-next', after }: {
  title: string; gives?: string[]; children: ReactNode; next?: string | undefined; ready: boolean; onNext: () => void; nextId?: string; after?: ReactNode;
}) {
  const submit = (e: FormEvent) => { e.preventDefault(); onNext(); };
  return (
    <main className={n.ask} id="main">
      <form onSubmit={submit} noValidate autoComplete="off">
        <h1 className={n.q} id="ask-q">{title}</h1>
        {gives ? <p className={n.gives} data-testid="ask-gives"><Spark size={14} /><span>{gives.join(' · ')}</span></p> : null}
        {children}
        {next ? <div className={s.next}><button type="submit" id="ask-go" className={n.go} aria-disabled={!ready || undefined} data-testid={nextId}>{next}<ArrowIcon /></button></div> : null}
        {after}
      </form>
    </main>
  );
}

const Fix = ({ id, children }: { id: string; children: ReactNode }) => <div className={`${n.fix} ${s.fix}`} id={id} role="status"><CautionIcon />{children}</div>;

/* 1 · who */
function Who({ d, goTo }: StepProps) {
  const t = useT();
  const set = useAsk((st) => st.set);
  const choice = RELATION_CHOICES.find((r) => r.id === d.relation);
  const askGender = !!choice && !choice.gender;
  const pick = (relation: RelationChoice) => set({ relation, ...(relation !== d.relation && { gender: undefined }) });
  const genders: Gender[] = ['f', 'm', 'x'];
  return (
    <>
      <Question title={t('ask.q.who')} ready={!!d.relation} next={t('ask.next.name')} onNext={() => { if (d.relation) goTo('name'); }}>
        <div className={`${n.chips} ${s.field}`} role="group" aria-labelledby="ask-q" data-testid="ask-field">
          {RELATION_CHOICES.map((r) => <button key={r.id} type="button" className={n.chip} aria-pressed={r.id === d.relation} onClick={() => pick(r.id)}>{t(`rel.${r.id}`)}</button>)}
        </div>
      </Question>
      <section className={`${s.reply} ${s.centre}`} data-testid="sky-reply" aria-live="polite">
        <MugguFace kind={faceFor(d.relation, d.gender)} size={askGender || !d.relation ? 196 : 232} />
        {askGender ? (
          <div>
            <div className={`${n.t14} ${n.b6} ${s.gender}`} id="ask-g">{t('form.gender')}</div>
            <div className={`${n.chips} ${s.mid}`} role="group" aria-labelledby="ask-g">
              {genders.map((g) => <button key={g} type="button" className={n.chip} aria-pressed={g === d.gender} onClick={() => set({ gender: g === d.gender ? undefined : g })}>{t(`gender.${g}`)}</button>)}
            </div>
          </div>
        ) : null}
        {d.relation ? null : <p className={`${n.t14} ${s.hint}`}>{t('ask.who.empty')}</p>}
      </section>
    </>
  );
}

/* 2 · name */
function NameStep({ d, self, goTo }: StepProps) {
  const t = useT();
  const name = useName();
  const set = useAsk((st) => st.set);
  const [tried, setTried] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const { nama, known } = useNameStar(d.name);
  const has = !!d.name.trim();
  const error = tried && !has;
  useEffect(() => { input.current?.focus({ preventScroll: true }); }, []);
  const stars = nama?.candidates ?? [];
  return (
    <>
      <Question title={t(self ? 'ask.q.name' : 'ask.q.nameTheir')} gives={[t('ask.gives.nameStar'), t('ask.gives.peru')]} ready={has} next={t(self ? 'ask.next.date' : 'ask.next.dateTheir')}
        onNext={() => { if (has) goTo('date'); else { setTried(true); input.current?.focus(); } }}>
        <input ref={input} className={`${n.big} ${s.field}`} data-testid="ask-field" aria-labelledby="ask-q" autoComplete="off" autoCapitalize="words" spellCheck={false} enterKeyHint="next"
          placeholder={t('form.namePlaceholder')} value={d.name} aria-invalid={error || undefined} aria-describedby={error ? 'ask-err' : undefined} onChange={(e) => set({ name: e.target.value })} />
        {error ? <Fix id="ask-err"><span>{t('form.nameError')}</span></Fix> : null}
      </Question>
      <section className={`${s.reply} ${s.centre}`} data-testid="sky-reply" aria-live="polite">
        {has && stars.length ? (
          <>
            <StarPattern key={stars[0]!.nakshatra} nakshatra={stars[0]!.nakshatra} width={316} height={200} />
            <div className={`${n.rep} ${n.up}`} key={`n${stars[0]!.nakshatra}`}>
              <div className={n.kick}>{t('reveal.nama')}</div>
              <div className={n.star}>{[...new Set(stars.map((c) => name(c.name)))].join(' / ')}</div>
              <div className={n.sub}>{t('reveal.namaSub', { aksharam: nama!.aksharam })}</div>
            </div>
          </>
        ) : (
          <>
            <StarPattern nakshatra={4} width={260} height={156} waiting draw={false} />
            <p className={`${n.t14} ${s.hint}`}>{has && known ? t('ask.name.noStar') : t('ask.name.empty')}</p>
          </>
        )}
      </section>
    </>
  );
}

/* 3 · date */
function DateStep({ d, day, self, goTo, today }: StepProps & { today: string }) {
  const t = useT();
  const name = useName();
  const lang = useSettings((st) => st.lang);
  const set = useAsk((st) => st.set);
  const field = useId();
  const [parts, setParts] = useState<DateParts>(() => partsOf(d.date));
  const check = checkDate(parts, today);
  const change = (v: DateParts) => {
    setParts(v);
    const c = checkDate(v, today);
    set({ date: c.state === 'ok' ? c.date : null });
  };
  const wrong = check.state === 'fix' || check.state === 'bad';
  const next = () => {
    if (check.state === 'ok') { goTo('time'); return; }
    const at = parts.d ? (parts.m ? 2 : 1) : 0;
    document.getElementById(field)?.querySelectorAll('input')[at]?.focus();
  };
  const monthName = (date: string) => new Intl.DateTimeFormat(lang === 'te' ? 'te-IN' : 'en-GB', { month: 'long', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`));
  return (
    <>
      <Question title={t(self ? 'ask.q.date' : 'ask.q.dateTheir')} gives={[t('reveal.nakSub'), t('reveal.rasi'), t('today.tarabalam')]} ready={check.state === 'ok'}
        next={wrong ? undefined : t('ask.next.time')} onNext={next}>
        <div className={s.boxes} id={field}><DateBoxes value={parts} onChange={change} onFull={(v) => { if (checkDate(v, today).state === 'ok') toButton(); }} labelledBy="ask-q" testId="ask-field" invalid={check.state === 'fix' ? 2 : wrong ? 3 : 0} describedBy="ask-err" autoFocus /></div>
        {check.state === 'fix' ? (
          <Fix id="ask-err">
            <span>{check.why === 'day' ? t('ask.date.fixMonth', { month: monthName(check.date), year: parts.y, n: String(check.lastDay) }) : t('ask.date.fixSwap', { n: String(check.month) })}</span>
            <button type="button" className={n.chip} data-testid="ask-fix" onClick={() => { change(partsOf(check.date)); toButton(); }}>{t('ask.date.use', { date: shortDayMonth(check.date, lang) })}</button>
          </Fix>
        ) : check.state === 'bad' ? <Fix id="ask-err"><span>{t('form.dateError')}</span></Fix> : null}
      </Question>
      <section className={`${s.reply} ${s.centre}`} data-testid="sky-reply" aria-live="polite">
        {day ? (
          <>
            <svg className={s.moon} width="240" height="214" viewBox="0 0 240 214" aria-hidden="true"><MoonDisc key={day.date} tithi={day.tithi[0]!.number} r={74} x={120} y={108} pop /></svg>
            <div className={`${n.rep} ${n.up}`} key={day.date}>
              <div className={n.star}>{name(day.vara.name)}</div>
              <div className={n.sub}>{name(day.paksha.name)} · {name(day.tithi[0]!.name)}</div>
            </div>
          </>
        ) : (
          <>
            <svg width="170" height="170" viewBox="0 0 170 170" aria-hidden="true"><circle cx="85" cy="85" r="66" fill="rgba(207,200,255,.06)" stroke="#CFC8FF" strokeWidth="1.4" strokeDasharray="1 8" strokeLinecap="round" /></svg>
            <p className={`${n.t14} ${s.hint}`}>{t(wrong ? 'ask.date.wait' : 'ask.date.empty')}</p>
          </>
        )}
      </section>
    </>
  );
}

/* 4 · time */
function TimeStep({ d, sun, goTo, minute, onDrag }: StepProps & { minute: number | null; onDrag: (on: boolean) => void }) {
  const t = useT();
  const set = useAsk((st) => st.set);
  const field = useId();
  const [elder, setElder] = useState(false);
  const [parts, setParts] = useState<TimeParts>(() => { const [h = '', m = ''] = (d.time ?? '').split(':'); return { h, m }; });
  const check = checkTime(parts.h, parts.m);
  const type = (v: TimeParts) => {
    setParts(v);
    const c = checkTime(v.h, v.m);
    set({ time: c.state === 'ok' ? c.time : null, ...((v.h || v.m) && { timeUnknown: false }) });
  };
  const turn = (m: number, dragging: boolean) => {
    onDrag(dragging);
    const time = hm(m);
    const [h = '', mm = ''] = time.split(':');
    setParts({ h, m: mm });
    set({ time, timeUnknown: false });
  };
  const unknown = () => { setParts({ h: '', m: '' }); set({ time: null, timeUnknown: !d.timeUnknown }); };
  const next = () => {
    if (minute !== null || d.timeUnknown) goTo('place');
    else document.getElementById(field)?.querySelectorAll('input')[parts.h ? 1 : 0]?.focus();
  };
  const part = minute === null ? '' : t(PART_KEY[clockPart(minute, sun)]);
  return (
    <>
      <Question title={t('ask.q.time')} gives={[t('reveal.lagna'), t('ask.gives.dasha')]} ready={minute !== null || d.timeUnknown} next={t('ask.next.place')} onNext={next}
        after={(
          <div className={`${n.grid2} ${s.pair}`}>
            <button type="button" className={n.sec} aria-pressed={d.timeUnknown} data-testid="ask-time-unknown" onClick={unknown}>{d.timeUnknown ? <Icon name="check" size={16} /> : null}{t('form.timeUnknown')}</button>
            <button type="button" className={n.sec} data-testid="ask-elder" onClick={() => setElder(true)}>{t('ask.elder')}<IosShareIcon size={18} /></button>
          </div>
        )}>
        <div className={s.timeRow} id={field}>
          <TimeBoxes value={parts} onChange={type} onFull={(v) => { if (checkTime(v.h, v.m).state === 'ok') toButton(); }} labelledBy="ask-q" testId="ask-field" invalid={check.state === 'bad' ? 2 : 0} describedBy="ask-err" autoFocus={!d.timeUnknown} />
          <span className={`${n.t16} ${n.b6} ${s.part}`} data-testid="ask-daypart">{part}</span>
        </div>
        {check.state === 'bad' ? <Fix id="ask-err"><span>{t('ask.time.bad')}</span></Fix> : null}
      </Question>
      <section className={`${s.reply} ${s.arc}`} data-testid="sky-reply" aria-live="polite">
        <SunArc sun={sun} time={minute} unknown={d.timeUnknown} label={t('form.time')} valueText={`${d.time ?? ''}, ${part}`} onChange={turn} />
        {d.timeUnknown ? (
          <>
            <div className={`${n.star} ${s.approx}`}>{t('approx')}</div>
            <p className={`${n.sub} ${s.unknownNote}`}>{t('form.timeUnknownNote')}</p>
          </>
        ) : minute === null ? <p className={`${n.sub} ${s.turns}`}>{t('ask.time.empty')}</p> : (
          <>
            <div className={`${n.num} ${s.clock}`}>{d.time}</div>
            <p className={`${n.sub} ${s.drag}`}><span>{t('ask.time.drag')}</span></p>
          </>
        )}
      </section>
      {elder ? <ElderSheet relation={d.relation} gender={d.gender} onClose={() => setElder(false)} onLater={() => { set({ time: null, timeUnknown: true }); goTo('place'); }} /> : null}
    </>
  );
}

/* 5 · place */
function PlaceStep({ d, day, self, home, onFinish }: StepProps & { home: Place; onFinish: () => void }) {
  const t = useT();
  const lang = useSettings((st) => st.lang);
  const set = useAsk((st) => st.set);
  const profiles = useProfiles((st) => st.profiles);
  const field = useId();
  const [open, setOpen] = useState(false);
  const [used, setUsed] = useState<Place[]>([]);
  // Nothing is filled in: towns already in the app are one tap away instead.
  useEffect(() => {
    let live = true;
    const ids = [home.id, ...profiles.map((p) => p.birth?.placeKnown === false ? '' : p.birth?.placeId ?? '')].filter(Boolean);
    placesById([...new Set(ids)].slice(0, 4)).then((p) => { if (live) setUsed(p); }).catch(() => undefined);
    return () => { live = false; };
  }, [home, profiles]);
  const finish = () => { if (d.place) onFinish(); else document.getElementById(field)?.querySelector('input')?.focus(); };
  return (
    <>
      <Question title={t(self ? 'ask.q.place' : 'ask.q.placeTheir')} gives={[t('ask.gives.sunrise'), t('reveal.lagna')]} ready={!!d.place} next={open ? undefined : t('form.submit')} nextId="ask-finish" onNext={finish}
        after={!d.place && !open && used.length ? (
          <div className={`${n.chips} ${s.used}`} role="group" aria-label={t('ask.place.used')}>
            {used.map((p) => <button key={p.id} type="button" className={n.chip} onClick={() => set({ place: p })}><Icon name={p.id === home.id ? 'location' : 'clock'} size={18} />{placeName(p, lang)}</button>)}
          </div>
        ) : null}>
        <div className={s.search} id={field}><PlaceField picked={d.place} onPick={(p) => set({ place: p })} onOpen={setOpen} testId="ask-field" placeholder={t('form.placePlaceholder')} labelledBy="ask-q" autoFocus={!d.place} /></div>
      </Question>
      <section className={`${s.reply} ${d.place ? s.dawn : s.offline}`} data-testid="sky-reply" aria-live="polite">
        {d.place ? (day ? (
          <div className={`${n.rep} ${n.up}`} key={d.place.id}>
            <div className={n.kick}>{t('today.sunrise')}</div>
            <div className={`${n.num} ${s.sunrise}`}>{day.sunrise.time.slice(0, 5)}</div>
            <div className={n.sub}>{placeName(d.place, lang)}{d.date ? ` · ${longDate(d.date, lang)}` : ''}</div>
          </div>
        ) : null) : open ? null : <p className={`${n.sub} ${s.off}`}><Icon name="offline" size={18} /><span>{t('form.placeHint')}</span></p>}
      </section>
    </>
  );
}

/** That morning's sun coming up over the birthplace. */
function SunUp() {
  const id = useId();
  return (
    <svg className={s.sunUp} viewBox="0 0 390 120" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
      <defs><radialGradient id={id}><stop offset="0" stopColor="#FFE08A" stopOpacity=".9" /><stop offset="1" stopColor="#FF9A4D" stopOpacity="0" /></radialGradient></defs>
      <circle cx="236" cy="92" r="92" fill={`url(#${id})`} /><circle cx="236" cy="92" r="30" fill="#FFD27A" />
    </svg>
  );
}
