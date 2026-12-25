# AstroZ launch evidence (Phase 8, 2026-11-22)

Status of each line in docs/SPEC.md §12, with the evidence. Unticked lines need a person.

## Done

| Checklist line | Evidence |
|---|---|
| Lighthouse ≥ 90 (PWA, a11y, perf), throttled mobile | Lighthouse 11.7.1, mobile, preview build at `/AstroZ/`. **Simulated throttling (median of 5, Lighthouse's recommended method):** performance 99 (runs: 99, 99, 99, 99, 98); accessibility, best practices and PWA 100 every run. One earlier single run scored 88 (LCP 3.8 s): on localhost the simulation sometimes attributes LCP to the app's first render instead of the static shell. **DevTools throttling** (Slow 4G, 4× CPU): performance 98, the others 100; FCP 1.4 s, LCP 1.4 s, TBT 100 ms, CLS 0.007.<br><br>**Design 2.0 re-run, 18 Dec 2026** (Lighthouse 11.7.1, mobile, simulated throttling, preview build, a different container and Chromium than above). The release build of `main` scored performance 86–87 on `#/today` in these runs (LCP 3.9 s), so these numbers are not comparable with Phase 8's.<br>• **Today** (`#/today`), runs alternating with `main` in the same session: performance 87, 88, 88 against `main`'s 87, 87 (and one 99), LCP 3.7 s against 3.9 s, FCP 1.7 s against 1.8 s. Accessibility, best practices and PWA 100. The first PR 8 build scored 79–81 (LCP 4.6–4.7 s): the largest text, the wheel's 54 px clock, painted only once the engine had returned the day. Fixed in PR 8: the wheel's frame and clock are drawn at once (they need no engine) and the arcs, sun or moon and verdict fade in later; the sky block no longer runs the generic section fade-in, whose opacity-0 first frame kept the clock from counting; the clock uses a 2 KB digits-only cut of Fraunces inlined in the CSS (`scripts/build-clock-font.py`), loaded before the app mounts; and Welcome and the other tabs' code load after the first screen (prefetched after load), so Today's first download is smaller than `main`'s. This container cannot show 90 even for `main`, so the checklist line stays unticked until a run where `main` also reaches 90.<br>• **Welcome** (start page, first run): performance 99, 99 after the change above (97, 97 and one run with no LCP before it). Accessibility, best practices and PWA 100. With DevTools throttling, performance is 79 (LCP 5.2 s): the board's choreography fades the wordmark, taglines and buttons in from 2.6 s to 3.9 s.<br>• Two accessibility findings were fixed in Design 2.0 PR 8: past rows in "Through the day" were dimmed with opacity, at 3.2:1 contrast, and are now muted ink; and the larger-text button's name now starts with its visible "అ+" / "A+".<br><br>**Design 3.0 wave A, 24 Dec 2026** (Lighthouse 11.7.1, mobile, simulated throttling, preview build, runs alternating with `main` in the same session, `#/today` with nobody saved): performance 87, 87, 86 against `main`'s 86, 89, 89; LCP 3.8–3.9 s against 3.6 s, FCP 1.5 s for both. Best practices, SEO and PWA 100. The first build scored 81–83 (LCP 4.4 s): the large date waited for all of Fraunces and for the sheet's fade. Fixed: the date uses a 2 KB digits-only cut, the sheet only moves, and the digit fonts ship with the code instead of the CSS that the first paint waits for. A build also leaves the writers' notes in `te.json` out of the download. The remaining 0.2 s is the new code of the first view. **Town and Welcome** (start page, first run): performance 99, the others 100. Accessibility reads 96 on `#/today` for `main` and this build alike at night: axe compares the starlight text with the page colour, because it cannot see the drawn night sky behind it.<br><br>**Design 3.0 complete, 25 Dec 2026** (same method, three runs each alternating with `main` in one session, `#/today` with nobody saved): performance 98, 98, 98 against `main`'s 90, 90, 90; LCP 1.8 s against 3.5 s, FCP 1.7 s against 1.5 s, TBT 110–130 ms against 60–100 ms. Accessibility, best practices, SEO and PWA 100 for both. Simulated numbers move between containers, so only the difference within one session counts. |
| te/en at 360 px with elder text | `tests/e2e/polish.spec.ts`, "elder text at 360 px": 7 screens × 2 languages with no horizontal overflow; screenshots in `test-results/polish/elder-*`. |
| Disclaimer, methodology, privacy pages | `#/more/disclaimer`, `#/more/method`, `#/more/privacy`, linked from Settings; e2e "settings…". |
| LICENSE | AGPL-3.0-or-later (`LICENSE`, `THIRD_PARTY_NOTICES.md`). |
| In-app Source link (AGPL §13) | Settings → About → Source code → https://github.com/Din8shh/AstroZ (e2e checks the href). |
| Parabhava table, Plavanga reminder | `src/engine/tables/yearly/parabhava-2026-27.json`: 12 rasis, all 48 values match the source. A one-time scheduled task fires 24 Mar 2027 to add `plavanga-2027-28.json` before Ugadi (7 Apr 2027). Until that file exists, the Income screen says the table isn't loaded yet. |

## Also checked in Phase 8
- **Accessibility:** axe (wcag2a/aa, 21aa) on 12 screens in te and en, light and dark: no serious or critical issues (`tests/e2e/a11y.spec.ts`). Design 3.0 (Dec 2026) added the questions, the answers with everything open, the long view, the sheets and Today with a kept date. Every screen-reader label comes from `src/content/{te,en}.json`.
- **Display:** dark mode and reduced motion are covered by e2e; larger text works from Settings and from the header అ+ / A+ button.
- **Offline:**
  - after the first visit every tab opens offline and Today still computes;
  - lazily loaded screens open offline because their chunks are precached;
  - a failed engine start is retried rather than stuck.
- **Updates:** a new version waits for the update toast instead of reloading in the middle of a form.
- **Tests:** `npm test` 543 passed, 10 todo; `npx playwright test` 96 passed. On 25 Dec 2026, with Design 3.0: `npm test` 1736 passed, 13 todo; `npx playwright test` 180 passed.
- **Code review of the full diff:** 12 findings, all fixed and re-checked. That covers the muhurtham date after midnight, Today's date in the home city's zone and before sunrise, engine-start retry, Why sheets and a disclaimer on Today, name initials, the update toast and delete-all clearing memory. Follow-ups also added a worker-load failure retry and an error boundary for lazy screens.

## Needs a person before an honest launch
1. **Pandit review**
   - All rule tables, and the dosha copy.
   - Specific open choices:
     - the gruhapravesam door ↔ tithi groups (now the Muhurtha Chintamani scheme from two agreeing sites; east changed bhadra → purna);
     - the new-job tithis and lagna rule (nakshatras and weekdays now cited to Muhurta Chintamani 2.26);
     - the chaturmas limits;
     - the adhika-Chaitra Ugadi convention (`outlook.json` `year.adhikaChaitra`; next case is Ugadi 2029);
     - Monday for gruhapravesam;
     - which events the nine bad yogas and the fixed karanas apply to;
     - kuja cancellations.
2. **Golden fixtures**
   - Done 2026-11-23 (from the user's research, docs/inputs/research-2026-11-23.md):
     - Tirupati, a second Thursday and an adhika-Chaitra row added;
     - Thursday Durmuhurtham filled;
     - 6 rows completed;
     - all 12 panchangam rows pass.
   - Matching: 13 full reports. 7 reproduce exactly and 6 differ on recorded kootas (gana direction on the onlinejyotish calculator; vashya half-points).
   - Charts: 5 independent-site charts (`charts-published.json`) agree within arcminute truncation, and dasha dates agree to the day.
   - Have a person confirm every row against its reference and set `verified: true`:
     - `panchangam-golden.json` (12 rows, including the 2029 Amrita slots);
     - `charts-golden.json` and `charts-published.json` (5 each);
     - `dasha-golden.json` (5);
     - `matching-golden.json`.
   - Replace the panchangam longitudes sampled from the engine itself with independent ones.
3. **Telugu copy** (counts as of 25 Dec 2026): 399 content strings (`te.json` `$pending`) need human-written Telugu, 39 Design 2.0 lines are Claude's drafts for a person to rewrite (`$draft`), 112 Design 3.0 lines borrow Telugu the app already has and need a look in place (`$borrowed`), and the 141 table names (yogas, karanas, samvatsaras, koota classes…) are loaded as UNREVIEWED machine drafts (src/engine/tables/te-unreviewed.json; 10 flagged) that a fluent Telugu speaker must check. Until then, Telugu users see English for those 399 strings.
4. **Rules that came with Design 3.0** (docs/pending-inputs.md §4, Q20–24): the next good time of a day, the mark for a person's day, the stamps on Guru balam and Elinati Shani, whether Ashtama Shani is named, and whether Guru's and Shani's dates should follow Drik Panchang.
5. **Devices:** install and run offline on a real Android Chrome phone and on iOS Safari.

## Known accuracy notes
- **Systematic offset:** sidereal longitudes are 0.0044–0.0049° ahead of the independent chart fixtures, the same for the Moon and the lagna across 1943–2012. That points to a constant ayanamsa or frame difference (SE_SIDM_LAHIRI vs "Lahiri (IAE)").
- **Lag against Drik Panchang:** tithi, nakshatra and karana end times are 0.7–1.6 min later than Drik. That is within ±2 min but uses up to 79% of the tolerance. The cause needs finding before claiming ±2 min accuracy in public.
- **Guru and Shani changing rasi:** 92 published moments from three sites are in `tests/fixtures/ingress-published.json`. The sites differ from each other by up to hours, and AstroZ from Drik Panchang by 45 minutes to about 33 hours; each difference is recorded there and nothing was tuned. The table is in docs/pending-inputs.md §4.
