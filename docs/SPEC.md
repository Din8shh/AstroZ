# AstroZ — Build Spec (v0.1, 2026-11-21)

## 1. Product
Fun, self-serve Telugu jyotisham PWA for Andhra Pradesh and Telangana households, plus the Telugu diaspora.
Core loop: **Wish → Reading → To-dos and free remedies.** Telugu default, English toggle.

| Module | Telugu | Output | Inputs |
|---|---|---|---|
| Today | నేటి పంచాంగం | Panchangam + day periods for city; tarabalam/chandrabalam for active person | City, profile |
| Marriage | పెళ్లి పొంతన | Ashtakoota /36, Rajju, Vedha, Kuja dosha; names-only peru balam (approximate) | 2 profiles or 2 names |
| Muhurtham | ముహూర్తం | Ranked windows for vivaham, gruhapravesam, vehicle, new job, business start | Event, range, city, participants |
| New house | గృహప్రవేశం | Gruhapravesam dates, entry direction, checklist | Range, family |
| Job | ఉద్యోగం | Dasha/antardasha, Guru/Shani/Rahu transits, best windows (90 days) | Profile |
| Income & expense | ఆదాయ-వ్యయాలు | Ugadi-year aadayam/vyayam/rajapujyam/avamanam + monthly transit strip | Profile |

Out of scope for MVP: accounts, sync, paid features, gemstones/paid remedies, Tamil/other panchangams, full divisional charts.

## 2. Locked decisions
- Real ephemeris in browser (Swiss Ephemeris WASM behind `Ephemeris` interface; astronomy-engine fallback). Licence: repo public under AGPL-3.0-or-later (decided 2026-11-21) — see §11.
- Sidereal, Lahiri, drik ganitam, amanta months, sunrise-to-sunrise day.
- Telugu + English. Remedies simple and free only. Modern-festive design: Design 2.0 "living sky" (`design/handoff-2/`) for Welcome, the Marriage result and the Muhurtham finder; Design 3.0 (`design/handoff-3/`, Dec 2026) for the town question, Today, the Ask tab, the five birth questions, Reveal, Marriage pick, Guru balam, Elinati Shani, Job, Income & expense, Future, Family, More and New house; the first design (`design/handoff/`) for the Muhurtham detail.

## 3. Stack
Vite · React · TypeScript strict · vite-plugin-pwa (Workbox) · hash routing · Comlink worker · Zustand · idb-keyval (IndexedDB) · Luxon (IANA tz) · CSS modules + `tokens.css` · self-hosted woff2 (Noto Sans Telugu, Noto Sans, Ramabhadra, Fraunces) · Vitest · Playwright.

## 4. Folder layout
```
src/app/ screens/ components/ hooks/ store/ data/ styles/{tokens,motion}.css
src/content/{te,en,remedies}.json
src/engine/ephemeris/ core/ rules/ tables/ api.ts client.ts worker.ts
public/data/cities.json
tests/unit/ tests/fixtures/ tests/e2e/
design/handoff/ design/handoff-2/ design/handoff-3/
```
Component names (shared with Claude Design): ProfileChip, KootaRow, DoshaCallout, DateResultCard, WhySheet, TodoList, LangToggle, BottomNav, ShareCard. Design 2.0 replaced DayRibbon with DayWheel + DayTimeline and GunaDial with KootaLotus, and added SkyBackdrop, AngaTile, DiyaCalendar, RankedDates, BirthSky and FactTile. Design 3.0 replaced BirthForm with the five questions (AskScreen), QuickAdd and EditScreen, and WishCard with PlanCard and MindCard. It added NightSky, StarPattern, MugguFace, MoonDisc, SunArc, NumberBoxes, PlaceField, Sheet, DateBlock, BestWindow, VerdictStamp, DayMark, FamilyDots, KeptCard, KeepSwitch, TownSheet, MatchOrbs, InstallOffer; the answer form (Answer: sky, paper, headline, ledger, to-dos; Outlook: rows and folds; Road); Kolam, Compass, Segments and SwitchRow.

## 5. Data model
```ts
type Profile = { id: string; name: string; nameTe?: string;
  relation: 'self'|'spouse'|'child'|'parent'|'other'; gender?: 'f'|'m'|'x';
  birth?: { date: string; time?: string; timeKnown: boolean; placeId: string; placeKnown?: false };  // false: birthplace skipped, placeId is the home town
  nameStar?: { nakshatra: number; pada: number };  // name only: which of the stars its first sound fits, once the reader has said so
  derived?: { rasi: number; nakshatra: number; pada: number; lagna?: number; namaNakshatra?: number[] } };
type Settings = { lang: 'te'|'en'; homePlaceId: string; elderText: boolean; theme: 'system'|'light'|'dark';
  recentPlaceIds?: string[]; installOffered?: true; mindSeen?: true };
type Place = { id: string; nameEn: string; nameTe?: string; lat: number; lon: number; tz: string };
type Reading = { status: 'good'|'mixed'|'avoid'; score?: number; reasons: {ruleId: string; values: Record<string, unknown>}[];
  todos: {id: string}[]; remedies: string[] };
```

## 6. Engine API (worker, via Comlink)
The interface as built is `src/engine/api.ts` (that file is the reference; this is its outline):
```ts
interface AstroEngine {
  init(): Promise<EngineInfo>;
  positions(at: LocalMoment): Promise<PositionsResult>;          // fixtures
  sunTimes(date: string, place: GeoPlace): Promise<SunTimes>;    // fixtures
  ascendant(at: LocalMoment, place: GeoPlace): Promise<number>;  // fixtures
  panchangam(date: string, place: GeoPlace): Promise<DayPanchangam>;
  dayPeriods(date: string, place: GeoPlace): Promise<DayPeriodView[]>;
  goodWindow(q: { date: string; at?: number; place: GeoPlace }): Promise<GoodWindow | null>;
  dayGlance(people: { id: string; nakshatra: number; rasi: number }[], date: string, place: GeoPlace): Promise<DayGlance[]>;  // one mark for a person's day
  dayStrength(person: { nakshatra: number; rasi: number }, date: string, place: GeoPlace): Promise<DayStrength>;
  birthChart(input: BirthInput): Promise<BirthChart>;
  namaNakshatra(name: string): Promise<NamaResult | null>;
  match(input: { bride: MatchPersonInput; groom: MatchPersonInput; basis: 'chart' | 'names' }): Promise<MatchReading>;
  findMuhurtham(q: MuhurthamQuery): Promise<MuhurthamResult>;
  jobOutlook(q: JobOutlookInput): Promise<JobOutlook>;
  yearOutlook(q: YearOutlookInput): Promise<YearOutlook>;
  futureOutlook(q: FutureInput): Promise<FutureOutlook>;
  futureDetail(q: FutureDetailInput): Promise<FutureDetail>;
  worry(q: WorryInput): Promise<WorryReading[]>;                 // Guru balam and Elinati Shani: every piece of each stretch
  names(): Promise<Names>;
}
```
Pipeline: input → UTC (Luxon) → JD → sidereal positions (Lahiri) → panchangam/chart/dasha/transits (pure functions) → rules (tables) → Reading.
Time unknown: Moon at local noon, warn near nakshatra boundary, skip lagna/house checks, label "approximate".

## 7. Screens
1 Onboarding (as built: one Welcome screen with the language choice, then the town question, first run only) · 2 Add person (five questions, one at a time) · 3 Reveal · 4 Today · 5 Wishes · 6 Marriage result · 7 Muhurtham finder · 8 Muhurtham detail (.ics export) · 9 New house · 10 Job · 11 Income & expense · 12 Family + Settings (export/delete data, methodology, disclaimer).
Added after v0.1: the Future tab (dasha timeline and transits for a saved person, with a detail screen per period); Guru balam and Elinati Shani (`#/wishes/guru-balam`, `#/wishes/shani`, each with a long view at `/road`), with dates kept on Today when the reader asks. Tabs: Today, Ask (planning, or on your mind; the route is still `#/wishes`), Future, Family, More.
Elinati Shani is shown only to a reader who asks: no door names it, and Job and Future state the move with its date and house.
States: calculating, time unknown, nothing auspicious in range, offline, mixed signals.

## 8. Content rules
- Readings composed from templates: headline + ≤3 reasons + to-dos + ≤3 remedies. Every reason → Why sheet.
- Doshas calm and factual; never "do not marry"; no health/legal/financial guarantees. Disclaimer on every result.
- Remedies (`content/remedies.json`, keyed by planet/dosha, te+en, `free: true`): stotram names, temple visit, fasting ("if your health allows"), daanam, colours/days. Never gemstones, paid pujas, products or links to buy.
- Astrology names from tables in both scripts; never machine-translated. Western digits default.

## 9. Phases (one fresh Claude Code session each; plan mode; tests as evidence; /clear between)
| Phase | Scope | Done when |
|---|---|---|
| 1 | Shell, tokens, fonts, i18n toggle, PWA, Pages workflow | Build passes; installs and opens offline |
| 2 | Ephemeris adapter in worker, time handling, golden fixture schema | Sunrise ±1 min, longitudes ±0.01°; worker < 1.5 s |
| 3 | Panchangam + day periods from tables; Today screen | Golden fixtures ±2 min; screenshots te/en at 360/390 |
| 4 | Profiles, birth form, offline city search, birth chart, dasha, nama nakshatra, Reveal | 5 chart + 30 name fixtures pass; no lagna when time unknown |
| 5 | Matching + Marriage UI + share card | 10 published reports reproduce koota points |
| 6 | Muhurtham scorer, finder, detail, .ics, New house | 90-day search < 2 s; property test: no window overlaps avoid periods |
| 7 | Job outlook, year outlook, yearly tables | Dasha fixtures; Parabhava table loads for 12 rasis; Ugadi rollover |
| 8 | Polish: elder text, dark, reduced motion, a11y, settings, methodology | Lighthouse PWA/a11y/perf ≥ 90 throttled mobile; launch checklist done |

## 10. Deploy
- `base: '/AstroZ/'` (the Pages path follows the repository's case; CI passes the real path as `VITE_BASE`), or `/` with CNAME. Pages source = GitHub Actions.
- `.github/workflows/deploy.yml`: on push to main → checkout → setup-node (Node 24) → `npm ci` → `actions/configure-pages` → `npm run build` → `actions/upload-pages-artifact` (`./dist`) → `actions/deploy-pages`. Permissions: `contents: read`, `pages: write`, `id-token: write`.
- `.github/workflows/ci.yml`: on every pull request → `npm ci` → `npm run build` (type-check + build) → `npm test`.
- PWA: `start_url` and `scope` = base; `registerType: 'prompt'` + update toast (a new version waits for a tap, so a reload never drops a half-filled form); `globPatterns` include `**/*.{js,css,html,wasm,data,woff2,json}`; maskable icons; `lang: 'te'`.

## 11. Risks
- Swiss Ephemeris is AGPL-3.0 or commercial. **Decided 2026-11-21: keep the repo public under AGPL-3.0-or-later** (`LICENSE`, `THIRD_PARTY_NOTICES.md`). AGPL §13: the deployed app must offer its source — README links it; add an in-app "Source" link in Phase 8 (Settings → About). Alternatives were a commercial licence or astronomy-engine (MIT, ±1′ ≈ up to ~2 min on nakshatra times).
- Sources disagree (Varjyam ghatis, Durmuhurtham slots): data tables + one reference (Drik Panchang Telugu) + fixtures.
- No public aadayam-vyayam formula: yearly tables, add at each Ugadi.
- Historical time zones, Telugu name ambiguity, cultural harm from dosha copy: see mitigations in the build guide.

## 12. Launch checklist
Status 2026-11-22 (Phase 8). Evidence for each line: docs/launch.md.
- [ ] Golden fixtures pass (Hyderabad, Vijayawada, Tirupati, Dallas) — every row passes, including Tirupati (added 2026-11-23, with a Hyderabad Thursday and a Hyderabad adhika-masa row); **no row is confirmed by a person** (all `verified: false`). Matching: 7 of 13 published reports reproduce exactly, 6 differ on recorded kootas (docs/pending-inputs.md)
- [ ] Pandit review of tables and dosha copy — not done (needs a pandit)
- [ ] Installs on Android Chrome + iOS Safari; works offline after first visit — Chromium: installable (Lighthouse PWA 100) and offline after first visit (e2e); **real Android and iOS Safari devices not tested**
- [ ] Lighthouse ≥ 90 (PWA, a11y, perf) on throttled mobile — Phase 8: performance 99 (median of 5, simulated) and 98 (DevTools throttling); accessibility and PWA 100. **Design 2.0 re-run (18 Dec 2026): Today 87–88 simulated, level with `main` (87) in the same run but below 90 in that container; accessibility, best practices and PWA 100.** Design 3.0 (25 Dec 2026): Today 98 against `main`'s 90 in the same session, the others 100 (docs/launch.md)
- [x] te/en at 360 px with elder text
- [x] Disclaimer, methodology, privacy pages
- [x] LICENSE matches ephemeris choice (AGPL-3.0-or-later)
- [x] In-app "Source" link (AGPL §13) — Settings → About → Source code
- [x] Parabhava 2026–27 table loaded; reminder for Plavanga 2027–28 at Ugadi — scheduled task on 24 Mar 2027
