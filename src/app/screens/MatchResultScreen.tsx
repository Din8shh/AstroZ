// Marriage result, Design 2.0 (handover section 5, design/handoff-2/Match.dc.html): a night hero with the couple
// and the ashtakoota lotus, then a paper sheet with the detail card, the eight koota rows, the overall picture,
// calm dosha rows, name strength, to-dos, the muhurtham link, sharing and the disclaimer.
// Every sentence is a content template filled from the reading's reasons; the engine returns no prose.
import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { seeded } from '../skyShapes';
import type { KootaResult, MatchReading } from '../../engine/api';
import { Button, buttonClass } from '../components/Button';
import { CoupleHero } from '../components/CoupleHero';
import { GuruRow } from '../components/Door';
import { DoshaCallout } from '../components/DoshaCallout';
import { Icon } from '../components/Icon';
import { KootaLotus } from '../components/KootaLotus';
import { KootaRow } from '../components/KootaRow';
import { LangToggle } from '../components/LangToggle';
import { ShareCard } from '../components/ShareCard';
import { STATUS_ICON, type Status } from '../components/StatusChip';
import { TodoList, type TodoItem } from '../components/TodoList';
import { WhyLink, WhySheet, type Factor } from '../components/WhySheet';
import { prefersReducedMotion } from '../hooks/useDayTime';
import { useMatchReading, useNames } from '../hooks/useEngine';
import { useName, useT, type MessageKey } from '../i18n';
import { formatScore, PETAL_COLOURS, showerPetals, summaryPicks } from '../lotus';
import { useMatch, usualPair } from '../matchStore';
import { useProfiles, type Profile } from '../profiles';
import { hrefFor } from '../router';
import { drawShareCard, shareOrSave, type ShareCardData } from '../share';
import { useSettings } from '../store/settings';
import remedies from '../../content/remedies.json';
import EN from '../../content/en.json';

/** Optional copy (a note for this koota/status, a 'when' line): present only if the key exists. */
const KEYS: Record<string, unknown> = EN;
import s from './MatchResult.module.css';

type Sheet = { kind: 'score' } | { kind: 'verdict' } | { kind: 'koota'; k: KootaResult } | { kind: 'dosha'; id: 'rajju' | 'vedha' | 'kuja' } | { kind: 'peru' } | null;

/** The board's 44 stars over the match hero, from a fixed seed. */
const STARS = (() => {
  const rnd = seeded(31);
  return Array.from({ length: 44 }, () => ({ x: rnd() * 390, y: rnd() * 600, r: 0.4 + rnd() * 1.2, d: Math.round(rnd() * 3000), tw: 2 + rnd() * 3 }));
})();

export function MatchResultScreen() {
  const t = useT();
  const m = useMatch();
  const profiles = useProfiles((st) => st.profiles);
  const bride = profiles.find((p) => p.id === m.brideId);
  const groom = profiles.find((p) => p.id === m.groomId);
  // Opened without choosing (a reload, or a way in from elsewhere): the pair this phone would have offered.
  const { basis, brideId, groomId, pair, assign } = m;
  useEffect(() => {
    const usual = basis === 'chart' && !brideId && !groomId && pair !== undefined ? usualPair(profiles, pair) : null;
    if (usual) { assign('bride', usual.brideId); assign('groom', usual.groomId); }
  }, [basis, brideId, groomId, pair, assign, profiles]);
  const state = useMatchReading({ basis: m.basis, bride, groom, brideName: m.brideName, groomName: m.groomName, brideChoice: m.brideChoice, groomChoice: m.groomChoice });

  if (state.status === 'ready') return <Result r={state.reading} people={basis === 'chart' && bride && groom ? [bride, groom] : []} />;
  return (
    <div className={s.screen}>
      <section className={s.hero}>
        <HeroHeader />
        <p className={s.status} role="status">{state.status === 'loading' ? t('today.calculating') : '—'}</p>
        {state.status === 'incomplete' ? <div className={s.statusAction}><a className={buttonClass('secondary', true)} href={hrefFor('wishes', 'marriage')}>{t('match.change')}</a></div> : null}
      </section>
    </div>
  );
}

/** Back, title and language over the night sky. */
function HeroHeader() {
  const t = useT();
  return (
    <header className={s.head}>
      <a className={s.back} href={hrefFor('wishes', 'marriage')} aria-label={t('form.close')}><span><Icon name="chevron-right" size={20} /></span></a>
      <h1 className={s.title}>{t('match.title')}</h1>
      <LangToggle />
    </header>
  );
}

function Stars() {
  return (
    <svg className={s.stars} width="390" height="600" viewBox="0 0 390 600" aria-hidden="true">
      {STARS.map((st, i) => (
        <circle key={i} cx={st.x.toFixed(1)} cy={st.y.toFixed(1)} r={st.r.toFixed(2)} className={s.star}
          style={{ animationDelay: `${st.d}ms`, animationDuration: `${st.tw.toFixed(2)}s` }} />
      ))}
    </svg>
  );
}

/** A one-off shower of 28 marigold petals for a good match, removed at 7.6 s. Not shown under Reduce Motion. */
function PetalShower() {
  const [on, setOn] = useState(() => !prefersReducedMotion());
  const petals = useMemo(() => showerPetals(), []);
  useEffect(() => {
    if (!on) return;
    const id = window.setTimeout(() => setOn(false), 7600);
    return () => window.clearTimeout(id);
  }, [on]);
  if (!on) return null;
  return (
    <div className={s.shower} aria-hidden="true">
      <div className={s.showerFrame}>
        {petals.map((p, i) => (
          <svg key={i} width={p.size} height={p.size} viewBox="-10 -10 20 20" className={s.fall}
            style={{ left: p.x, '--d': `${p.delay}ms`, '--fall': `${p.dur}s`, '--dx': `${p.dx}px`, '--rot': `${p.rot}deg` } as CSSProperties}>
            <path d="M0 -9C6 -5 6 5 0 9C-6 5 -6 -5 0 -9Z" fill={PETAL_COLOURS[p.colour]} />
          </svg>
        ))}
      </div>
    </div>
  );
}

function Result({ r, people }: { r: MatchReading; people: Profile[] }) {
  const t = useT();
  const name = useName();
  const lang = useSettings((st) => st.lang);
  const names = useNames();
  const [sheet, setSheet] = useState<Sheet>(null);
  const [sel, setSel] = useState<string | null>(null);
  const nak = (n: number) => (names ? name(names.nakshatras[n - 1]!) : String(n));
  const rasi = (n: number) => (names ? name(names.rasis[n - 1]!) : String(n));
  const kootaName = (id: string) => (names?.kootas[id] ? name(names.kootas[id]!) : id);
  const cls = (id: unknown) => (typeof id === 'string' && names?.classes[id] ? name(names.classes[id]!) : String(id));
  const a = r.bride.name, b = r.groom.name;
  // The Wishes marriage card shows the last reading ("26/36 · Meghana · Kiran"), from memory only.
  useEffect(() => { useMatch.getState().setLast({ score: r.score, max: r.max, a, b }); }, [r, a, b]);
  const namesBasis = r.basis === 'names';
  const v = r.verdict;
  const band = t(`verdict.${v.id}`);
  const verdictText = t(v.id === 'fair' ? (v.issues.length ? 'verdict.text.fairIssue' : 'verdict.text.fairScore')
    : v.id === 'strong' && !r.kuja.checked ? 'verdict.text.strongNoKuja' : `verdict.text.${v.id}`);
  const cancelledBy = (id: string) => v.cancellations.find((c) => c.koota === id);
  /** One highlight line: an issue still standing, a cancellation used, or a strength. */
  const highlight = (h: { ruleId: string; values: Record<string, unknown> }): { text: string; status: Status } => {
    const x = h.values;
    const dist = x.distance as number[] | undefined;
    const vars: Record<string, string> = {
      cls: cls(x.bride), bride: cls(x.bride), groom: cls(x.groom),
      a: String(dist?.[0] ?? ''), b: String(dist?.[1] ?? ''),
      points: typeof x.points === 'number' ? formatScore(x.points) : '', max: String(x.max ?? ''),
      rule: typeof x.rule === 'string' ? t(`verdict.rule.${x.rule}` as MessageKey) : '',
    };
    return { text: t(h.ruleId as MessageKey, vars), status: h.ruleId.startsWith('verdict.issue.') ? 'mixed' : 'good' };
  };
  const approxLabel = namesBasis ? t('match.namesApprox') : r.approximate ? t('approx') : undefined;
  // Time unknown: the Moon changed nakshatra or rasi on the birth date, so the points may differ.
  const uncertain = (['bride', 'groom'] as const).filter((w) => { const d = r[w].dayRange; return !!d && (d.nakshatras.length > 1 || d.rasis.length > 1); });

  const shareData: ShareCardData = {
    names: [a, b], score: r.score, max: r.max, verdict: band, status: v.status,
    approxLabel,
    kicker: t('share.kicker'), foot: t('share.foot'), lang,
  };

  const note = (k: KootaResult) => {
    const c = cancelledBy(k.id);
    if (c) return t('why.cancelledBy', { rule: t(`verdict.rule.${c.ruleId}` as MessageKey) });
    const key = `note.${k.id}.${k.status}` as MessageKey;
    if (!(key in KEYS)) return t(k.points >= k.max ? 'match.detail.full' : k.points > 0 ? 'match.detail.some' : 'match.detail.none');
    const d = k.reasons[0]?.values.distance as number[] | undefined;
    const text = t(key, d ? { a: String(d[0]), b: String(d[1]) } : undefined);
    return k.reasons[0]?.values.uncertain ? `${t('approx')} · ${text}` : text;
  };

  // The detail card's summary line: the heaviest full kootas and the lowest one, then the tap hint.
  const summary = (() => {
    const picks = summaryPicks(r.kootas);
    const parts: string[] = [];
    if (picks.full.length === 2) parts.push(t('match.summary.full', { kootas: t('match.summary.and', { a: kootaName(picks.full[0]!), b: kootaName(picks.full[1]!) }) }));
    else if (picks.full.length === 1) parts.push(t('match.summary.fullOne', { kootas: kootaName(picks.full[0]!) }));
    if (picks.low) parts.push(t('match.summary.low', { kootas: kootaName(picks.low) }));
    return `${parts.length ? `${parts.join('; ')}. ` : ''}${t('match.summary.tap')}`;
  })();
  const selK = sel ? r.kootas.find((k) => k.id === sel) ?? null : null;
  const pick = (id: string) => setSel((cur) => (cur === id ? null : id));

  const todos: TodoItem[] = [
    ...r.todos.map(({ id }) => ({
      id, text: t(`${id}.text` as MessageKey),
      when: (`${id}.when` in KEYS ? t(`${id}.when` as MessageKey) : undefined), free: true,
    })),
  ];
  const helps = r.remedies.map((id) => remedies.items.find((x) => x.id === id)).filter(Boolean).map((x) => (lang === 'te' ? x!.te : x!.en));

  const share = async (mode: 'share' | 'save') => {
    try { await shareOrSave(await drawShareCard(shareData), mode); } catch { /* user cancelled the share sheet */ }
  };
  const why = t('match.why');
  const pct = (points: number, max: number) => (max > 0 ? Math.max(0, Math.min(1, points / max)) : 0);

  return (
    <div className={s.screen}>
      <section className={s.hero}>
        <Stars />
        <HeroHeader />
        <CoupleHero people={[
          { name: a, star: `${nak(r.bride.nakshatra)} · ${r.bride.pada}` },
          { name: b, star: `${nak(r.groom.nakshatra)} · ${r.groom.pada}` },
        ]} />
        <KootaLotus
          kootas={r.kootas.map((k) => ({ id: k.id, points: k.points, max: k.max, label: t('match.lotus.petal', { koota: kootaName(k.id), points: formatScore(k.points), max: String(k.max) }) }))}
          score={r.score} label={t('match.lotus.label', { score: formatScore(r.score), max: String(r.max) })} ofLabel={t('match.lotus.of', { max: String(r.max) })}
          selected={sel} onSelect={setSel} />
        <div className={s.bandRow}>
          <span className={s.band} data-status={v.status}><Icon name={v.status === 'good' ? 'check' : STATUS_ICON[v.status]} size={16} />{band}</span>
          <span className={s.hint}>{t('match.lotus.tapHint')}</span>
          {approxLabel ? <span className={s.approx}><Icon name="clock" size={16} />{approxLabel}</span> : null}
        </div>
      </section>

      <main className={s.sheet} id="main">
        {namesBasis ? (
          <div className={s.banner} role="note">
            <span className={s.bannerTitle}><Icon name="why" size={20} />{t('match.namesBanner')}</span>
            <span className={s.text}>{t('dosha.kuja.notChecked')}</span>
            <a className={buttonClass('secondary')} href={hrefFor('family', 'new')}>{t('family.addBirth')}</a>
          </div>
        ) : null}

        <section className={s.detail} data-testid="match-detail" aria-live="polite">
          <div className={s.detailHead}>
            <h2 className={s.detailName}>{selK ? kootaName(selK.id) : t('match.total')}</h2>
            <span className={s.detailPts}>{selK ? `${formatScore(selK.points)}/${selK.max}` : `${formatScore(r.score)}/${r.max}`}</span>
          </div>
          <div className={s.detailTrack} aria-hidden="true">
            <span className={s.detailBar} style={{ transform: `scaleX(${selK ? pct(selK.points, selK.max) : pct(r.score, r.max)})` }} />
          </div>
          <p className={s.detailNote}>{selK ? note(selK) : summary}</p>
          {selK
            ? <WhyLink label={why} onClick={() => setSheet({ kind: 'koota', k: selK })} />
            : <WhyLink label={t('match.whyScore')} onClick={() => setSheet({ kind: 'score' })} />}
        </section>

        <section className={s.section} aria-labelledby="kootas-h">
          <h2 className={s.h2} id="kootas-h">{t('match.kootas')}</h2>
          <div className={s.rows}>
            {r.kootas.map((k) => (
              <KootaRow key={k.id} name={kootaName(k.id)} points={k.points} max={k.max} selected={sel === k.id} onSelect={() => pick(k.id)}
                whyLabel={why} onWhy={() => setSheet({ kind: 'koota', k })} />
            ))}
          </div>
        </section>

        <section className={s.verdict} data-testid="verdict" data-verdict={v.id} data-status={v.status}>
          <h2 className={s.verdictTitle}><span className={s.verdictMark}><Icon name={STATUS_ICON[v.status]} size={20} /></span>{band}</h2>
          <p className={s.text}>{verdictText}</p>
          <p className={s.muted}>{t(namesBasis ? 'match.summaryNames' : 'verdict.score', { score: formatScore(r.score) })}</p>
          {uncertain.map((w) => <p key={w} className={s.text} role="note" data-testid="day-range">{t('match.dayRange', { name: r[w].name })}</p>)}
          <h3 className={s.h3} id="stands-h">{t('verdict.standsOut')}</h3>
          <ul className={s.hlList} aria-labelledby="stands-h">
            {v.highlights.map((h) => {
              const line = highlight(h);
              return (
                <li key={h.ruleId} className={s.hl} data-testid="verdict-highlight">
                  <span className={line.status === 'good' ? s.hlGood : s.hlMixed}><Icon name={STATUS_ICON[line.status]} size={18} /></span>
                  <span>{line.text}</span>
                </li>
              );
            })}
          </ul>
          {v.provisional ? <p className={s.muted}>{t('verdict.provisional')}</p> : null}
          <WhyLink label={t('why.verdict.title')} onClick={() => setSheet({ kind: 'verdict' })} />
        </section>

        <section className={s.section} aria-labelledby="doshas-h">
          <div>
            <h2 className={s.h2} id="doshas-h">{t('match.doshas')}</h2>
            <p className={s.sub}>{t('match.doshasIntro')}</p>
          </div>
          <div className={s.doshas}>
            {r.kuja.checked ? (
              r.kuja.status === 'good' && !(r.kuja.bride.present && r.kuja.groom.present) ? (
                <DoshaCallout title={t('dosha.kuja.title')} present={false} statusLabel={t('dosha.notPresent')} body={t('dosha.kuja.absent')} whyLabel={why} onWhy={() => setSheet({ kind: 'dosha', id: 'kuja' })} />
              ) : r.kuja.bride.present && r.kuja.groom.present ? (
                <DoshaCallout title={t('dosha.kuja.title')} present={false} statusLabel={t('dosha.balanced')} body={t('dosha.kuja.balanced')} helpsTitle={t('dosha.helps')} helps={helps} whyLabel={why} onWhy={() => setSheet({ kind: 'dosha', id: 'kuja' })} />
              ) : (
                (['bride', 'groom'] as const).filter((who) => r.kuja.checked && r.kuja[who].present).map((who) => {
                  const side = r.kuja.checked ? r.kuja[who] : undefined;
                  const trigger = side?.trigger;
                  const person = who === 'bride' ? a : b;
                  const body = `${t('dosha.kuja.present', { name: person, house: String(trigger?.house ?? '') })} ${trigger ? t('dosha.kuja.ref', { ref: t(`ref.${trigger.from}`) }) : ''}`.trim();
                  return (
                    <DoshaCallout key={who} title={t('dosha.kuja.titleFor', { name: person })} present statusLabel={t('status.mixed')}
                      body={body} helpsTitle={t('dosha.helps')} helps={helps}
                      whyLabel={why} onWhy={() => setSheet({ kind: 'dosha', id: 'kuja' })} />
                  );
                })
              )
            ) : null}
            <DoshaCallout title={t('dosha.rajju.title')} present={r.rajju.present} statusLabel={r.rajju.present ? t(`status.${r.rajju.status}`) : t('dosha.notPresent')}
              body={t(r.rajju.present ? 'dosha.rajju.present' : 'dosha.rajju.absent', { a: nak(r.bride.nakshatra), b: nak(r.groom.nakshatra) })}
              whyLabel={why} onWhy={() => setSheet({ kind: 'dosha', id: 'rajju' })} />
            <DoshaCallout title={t('dosha.vedha.title')} present={r.vedha.present} statusLabel={r.vedha.present ? t(`status.${r.vedha.status}`) : t('dosha.notPresent')}
              body={t(r.vedha.present ? 'dosha.vedha.present' : 'dosha.vedha.absent', { a: nak(r.bride.nakshatra), b: nak(r.groom.nakshatra) })}
              whyLabel={why} onWhy={() => setSheet({ kind: 'dosha', id: 'vedha' })} />
          </div>
        </section>

        {people.length ? (
          <section className={s.section} aria-labelledby="door-h" data-testid="door-section">
            <div>
              <h2 className={s.h2} id="door-h">{t('door.title')}</h2>
              <p className={s.sub}>{t('door.sub')}</p>
            </div>
            <div>{people.map((p) => <GuruRow key={p.id} person={p} />)}</div>
          </section>
        ) : null}

        {!namesBasis && r.peruBalam ? (
          <section className={s.peru} data-testid="peru">
            <div className={s.peruHead}>
              <span>
                <h2 className={s.peruTitle}>{t('match.peru')}</h2>
                <span className={s.peruSub}>{t('match.peruApprox')}</span>
              </span>
              <span className={s.peruScore}>{formatScore(r.peruBalam.score)}<small>/{r.peruBalam.max}</small></span>
            </div>
            <p className={s.text}>{t(`match.peru.${r.peruBalam.status}`, { a, b })}</p>
            {r.peruBalam.ambiguous ? <p className={s.text}>{t('match.peruAmbiguous')}</p> : null}
            <WhyLink label={why} onClick={() => setSheet({ kind: 'peru' })} />
          </section>
        ) : null}

        {v.questions.length ? (
          <section className={s.section} aria-labelledby="ask-h" data-testid="astrologer-questions">
            <div>
              <h2 className={s.h2} id="ask-h">{t('match.askTitle')}</h2>
              <p className={s.sub}>{t('match.askIntro')}</p>
            </div>
            <ol className={s.askList}>
              {v.questions.map((q) => <li key={q} className={s.ask}>{t(`match.ask.${q}` as MessageKey)}</li>)}
            </ol>
          </section>
        ) : null}

        <TodoList title={t('match.todos')} items={todos} freeLabel={t('free')} />

        <a className={s.findMh} href={hrefFor('wishes', 'muhurtham')}>
          <span>{t('match.findMuhurtham')}</span><Icon name="chevron-right" size={20} />
        </a>

        <section className={s.section} aria-labelledby="share-h">
          <h2 className={s.h2} id="share-h">{t('match.shareTitle')}</h2>
          <div className={s.center}><ShareCard d={shareData} /></div>
          <p className={s.lockNote}><span className={s.lockIcon}><Icon name="lock" size={20} /></span>{t('match.shareNote')}</p>
          <button type="button" className={s.whatsapp} onClick={() => void share('share')}><Icon name="share" size={20} /><span>{t('match.shareSend')}</span></button>
          <Button variant="quiet" onClick={() => void share('save')}>{t('match.shareSave')}</Button>
        </section>

        <p className={s.disclaimer}>{t('disclaimer.body')}</p>

        {sheet ? <WhyFor sheet={sheet} r={r} onClose={() => setSheet(null)} nak={nak} rasi={rasi} kootaName={kootaName} cls={cls} /> : null}
      </main>
      {v.status === 'good' ? <PetalShower /> : null}
    </div>
  );
}

type WhyProps = { sheet: NonNullable<Sheet>; r: MatchReading; onClose: () => void; nak: (n: number) => string; rasi: (n: number) => string; kootaName: (id: string) => string; cls: (id: unknown) => string };

function WhyFor({ sheet, r, onClose, nak, rasi, kootaName, cls }: WhyProps) {
  const t = useT();
  const lang = useSettings((st) => st.lang);
  const a = r.bride.name, b = r.groom.name;
  const common = { kicker: t('why.kicker'), closeLabel: t('form.close'), method: t('why.method'), onClose };
  const factors = useMemo<Factor[]>(() => {
    if (sheet.kind === 'score') return r.kootas.map((k) => ({ label: kootaName(k.id), value: `${k.points}/${k.max}`, status: k.status }));
    if (sheet.kind === 'verdict') return [
      { label: t('match.gunas'), value: `${formatScore(r.score)}/${r.max}` },
      ...r.verdict.issues.map((i) => ({ label: i === 'rajju' || i === 'vedha' || i === 'kuja' ? t(`dosha.${i}.title`) : kootaName(i), value: t('status.mixed'), status: 'mixed' as const })),
      ...r.verdict.cancellations.map((c) => ({ label: kootaName(c.koota), value: t('why.cancelledBy', { rule: t(`verdict.rule.${c.ruleId}` as MessageKey) }), status: 'good' as const })),
    ];
    if (sheet.kind === 'peru' && r.peruBalam) return [{ label: t('match.peru'), value: `${formatScore(r.peruBalam.score)}/${r.peruBalam.max}`, status: r.peruBalam.status === 'avoid' ? 'mixed' : r.peruBalam.status }];
    if (sheet.kind === 'koota') {
      const v = sheet.k.reasons[0]!.values;
      const base: Factor[] = [
        { label: t('why.nakshatraOf', { name: a }), value: nak(r.bride.nakshatra) },
        { label: t('why.nakshatraOf', { name: b }), value: nak(r.groom.nakshatra) },
        { label: t('why.rasiOf', { name: a }), value: rasi(r.bride.rasi) },
        { label: t('why.rasiOf', { name: b }), value: rasi(r.groom.rasi) },
      ];
      if (sheet.k.id === 'bhakoot') base.push({ label: t('why.distance'), value: (v.distance as number[]).join(' – '), status: sheet.k.status });
      else if (sheet.k.id === 'tara') base.push({ label: kootaName('tara'), value: `${String(v.brideToGroom)} · ${String(v.groomToBride)}`, status: sheet.k.status });
      else if (sheet.k.id === 'grahaMaitri') base.push({ label: t('why.lords'), value: `${String(v.bride)} · ${String(v.groom)}`, status: sheet.k.status });
      else base.push({ label: kootaName(sheet.k.id), value: `${cls(v.bride)} · ${cls(v.groom)}`, status: sheet.k.status });
      return base;
    }
    return [
      { label: t('why.nakshatraOf', { name: a }), value: nak(r.bride.nakshatra) },
      { label: t('why.nakshatraOf', { name: b }), value: nak(r.groom.nakshatra) },
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sheet, r, lang]);
  const title =
    sheet.kind === 'score' ? t('match.whyScore')
    : sheet.kind === 'verdict' ? t('why.verdict.title')
    : sheet.kind === 'peru' ? t('match.peru')
    : sheet.kind === 'koota' ? t('why.title', { koota: kootaName(sheet.k.id), points: String(sheet.k.points), max: String(sheet.k.max) })
    : t(`dosha.${sheet.id}.title`);
  const body = sheet.kind === 'verdict' ? t('why.verdict.body')
    : sheet.kind === 'koota' && sheet.k.id === 'bhakoot' ? t('why.body.bhakoot')
    : sheet.kind === 'koota' && sheet.k.id === 'varna' ? t('why.varna.note') : undefined;
  const cancelled = sheet.kind === 'koota' ? r.verdict.cancellations.find((c) => c.koota === sheet.k.id) : undefined;
  return (
    <WhySheet title={title} factors={factors} {...common}>
      {body ? <p>{body}</p> : null}
      {cancelled ? <p>{t('why.cancelledBy', { rule: t(`verdict.rule.${cancelled.ruleId}` as MessageKey) })}</p> : null}
    </WhySheet>
  );
}
