# AstroZ Design 3.0

Exported from the Claude Design canvas "AstroZ Design 3.0" (24 Dec 2026). Design 3.0 keeps the night sky and the day
wheel of Design 2.0 and adds a large date, a round verdict stamp, one question at a time and one form for every
answer. It was drawn and built in waves:

| Wave | Screens | Boards |
|---|---|---|
| A | Town, Today with its invitation and named, the five questions, Reveal, Marriage pick, quick add, Change details, install offer | `Town-*`, `Today-*`, `Ask-Who-*` to `Ask-Settle-*`, `Reveal-*`, `Pick-*`, `Quick-*`, `Edit-*`, `Install-*` |
| B | Home: family marks, the day in a line, dates kept on Today, the town in a sheet | `Home-*`, `Page-*`, `Kept-*` |
| C | The Ask tab, Guru balam and Elinati Shani, their long view, the doors from Marriage and Muhurtham | `Ask-Planning-*`, `Ask-Mind-*`, `Ask-Dot`, `Guru-*`, `Shani-*`, `Road-*`, `Why-*`, `Family-Six`, `Door-*`, `Mh-*` |
| D | Job, Money, Future with a chapter and a month, Family as a kolam, More, New house with a compass | `Job-*`, `Money-*`, `Future-*`, `Kolam-*`, `More-*`, `House-*` |

- `{Screen}-{State}-{en,te}.dc.html`: one board per state, 390 px wide, with `az3.css`. They use the runtime in
  `../handoff-2/_runtime` and load fonts from Google Fonts. Serve `design/` statically to open one.
- `tokens.json`: the new tokens only; `scripts/build-tokens.mjs` appends them to `src/app/styles/tokens.css`.

The boards are drawn pictures with the engine's values typed in: Hyderabad, Thursday 24 December 2026, 13:13, and
made-up people (Meghana, Kiran, Amma, whose birth time is not known, and a few others for the family screens). Dates in
[brackets] on the wave C boards were a trial run; the app has them from `engine.worry`. Port layout, tokens and motion; take
every value from the engine and every word from `src/content/{te,en}.json`.

## Rules the screens keep

1. **The town comes first.** Sunrise there is the first thing given back. Inside India nothing is preselected, because
   one time zone cannot tell Telugu towns apart. Abroad the phone's clock gives a guess, worded as a question. The
   phone's location is never asked for.
2. **One question a step:** who, name, date, time, place. The field and the main button end within the top 55% of a
   360 × 640 screen with larger text, so the keyboard never covers them. Every step can be skipped, and a name alone
   is enough to save.
3. **Every answer gives something back** within 700 ms: a face in muggu line, the name's star, the Moon of that night,
   the Sun at that hour, the sunrise of that town.
4. **A date that cannot be** is said plainly with the date that can, one tap away. A date with two readings is left
   to the reader.
5. **Birthplace not known:** the home town's clock stands in, no lagna is shown, and the chart says approximate.
6. **Asking an elder** shares only the question, worded for the relation. No name, date or place leaves the phone.
7. **Quick add** is one sheet over the task, which stays in sight. Reveal's main button returns to whatever asked.
8. **The next good time** is the next clear window from the engine (`src/engine/tables/good-window.json`), for the
   town and not for a person. Which window counts is open for a person to confirm.
9. **The stamp says good or mixed only,** and it is the mark of the date beside it. Which reading gives which mark is a
   rule table each time (`day-glance.json`, `worries.json`), open for a person to confirm.
10. **Motion** is transform, opacity and stroke only. Reduce Motion lands everything in place.
11. **Elinati Shani is shown only to a reader who asks.** It is not on Today unless they keep it there, no door names it,
    and Job and Future state the move with its date and house and link to the answer. No light, no celebration, no
    countdown, no red. The care line is the first thing under its answer.
12. **Every answer has one form:** the answer with its date, the road, what can be done, then the rest in folds that say in
    one line what is inside. Nothing the older screens told is lost.
13. **Every piece of a stretch is listed,** because Guru and Shani turn back. "Until" is the last exit; for Guru balam the
    headline names the first, since a wedding date can fall in the gap.
14. **Two possible rasis are one switch and one answer at a time.** When both give the same answer, the screen says so.
15. **Marks differ in shape first:** a filled leaf with a tick, a half ring, an open ring. Colour only repeats it.
16. **The kolam is one closed line** with a loop for each person; the open place is at the bottom. A dotted petal is a
    missing birth time. From eleven people it shows nine and a count, and the list shows everyone.
17. **The compass is four radio buttons.** The house turns the shorter way. A person a date is weak for is named under it.
18. **Deleting everything asks in a sheet** that offers a copy first.

Where the app differs from the boards: a slow stretch that is not running shows when the next one starts, for each rasi
if two are possible; answers with a skipped birthplace say they are approximate; New house has a link to all details of
its date; a day on its calendar opens that date; and the safety note stands under every list with a lit diya.

## Telugu

Nothing was translated. A line is either Telugu the app already had (`$borrowed` in `te.json`, with its source) or
stays in English until a person writes it (`$pending`). Lists for the writer are in `docs/inputs/`.

## Test ids (the contract with `tests/e2e/design3.spec.ts`)

| Screen | Test ids |
|---|---|
| Town | `town-screen`, `town-chips`, `town-option`, `town-guess`, `town-go`, `sky-reply` |
| Today | `town-chip`, `day-wheel`, `date-block`, `today-invite`, `invite-name`, `invite-go`, `person-title`, `family-dots`, `best-window` (`data-when` now, next or tomorrow), `verdict-stamp` (`data-status` good or mixed), `why`, `day-timeline`, `panchangam` |
| Questions | `ask-progress`, `ask-field`, `ask-gives`, `ask-next`, `ask-finish`, `ask-skip`, `ask-save-name`, `ask-fix`, `ask-daypart`, `ask-sun`, `ask-time-unknown`, `ask-elder`, `ask-privacy`, `sky-reply`, `ask-settling` |
| Ask an elder | `elder-sheet`, `elder-message`, `elder-send`, `elder-later` |
| Reveal | `sky-star`, `fact-tile`, `ask-lagna`, `add-birth`, `add-place`, `reveal-exit`, `exit-day`, `exit-add`, `exit-match`, `install-offer`, `install-steps`, `install-done` |
| Marriage pick | `orb-bride`, `orb-groom`, `pick-add`, `name-bride`, `name-groom`, `match-cta` |
| Quick add | `quick-sheet`, `quick-name`, `quick-date`, `quick-time`, `quick-place`, `quick-more`, `quick-reply`, `quick-add`, `quick-add-time`, `quick-add-place`, `quick-back` |
| Change details | `edit-line`, `edit-row`, `edit-open`, `edit-field`, `edit-status`, `edit-save`, `edit-add-birth` |
| Home | `your-day`, `calm-line`, `why-lines`, `approx`, `town-sheet`, `day-until`, `kept`, `kept-card` (`data-kind`), `kept-all`, `kept-sheet`, `kept-row`, `unkeep`, `kept-undo`, `keep-switch`, `on-your-mind`, `door`, `today-footer` |
| Ask tab | `mood-switch`, `mind-dot`, `ask-people`, `ask-add`, `plan-card` (`data-wish`), `last-match`, `last-date`, `mind-cards`, `mind-card` (`data-worry`) |
| Guru balam, Elinati Shani | `worry-title`, `worry-person`, `worry-answer` (`data-status`), `worry-part`, `worry-date`, `worry-support`, `worry-progress`, `rasi-switch`, `two-note`, `two-same`, `road`, `road-more`, `ledger`, `worry-todos`, `worry-muhurtham`, `care-line`, `worry-family`, `why`, `worry-calendar`, `disclaimer`, `worry-name`, `worry-go`, `worry-birth`, `worry-place` |
| Long view | `long-road`, `road-readout`, `road-handle`, `road-now`, `road-key` |
| Doors, Muhurtham | `door-section`, `door-guru`, `door-note`, `mh-people`, `mh-add`, `mh-new`, `mh-find`, `mh-added-note` |
| Job, Money, Future, New house | `outlook-answer` (`data-status`), `outlook-date`, `outlook-person`, `outlook-todos`, `outlook-behind`, `outlook-calendar`, `fold` (`data-fold`), `need-add` |
| Job | `job-windows`, `none-good`, `job-joining`, `hold-off`, `none-today`, `dasha-rows`, `outlook-transits`, `outlook-family`, `to-future`, `door-worry` |
| Money | `inc-numbers`, `aadayam`, `vyayam`, `inc-ledger`, `months`, `month` |
| Future | `future-scale`, `future-chapters` (`data-kind`), `future-years`, `future-period`, `future-month`, `more-chapters`, `future-milestones`, `more-changes`, `fd-periods`, `fd-pratyantars`, `fd-gooddays`, `month-grid`, `month-key` |
| Family | `kolam` (`data-people`), `kolam-person`, `kolam-add`, `kolam-rest`, `kolam-line`, `family-list`, `person-row`, `family-add`, `ask-elder`, `add-birth` |
| More | `city-picker`, `elder-switch`, `export`, `delete-all`, `delete-sheet`, `delete-export`, `delete-confirm`, `delete-cancel`, `method-link`, `disclaimer-link`, `source-link` |
| New house | `compass` (`data-door`), `person-reason`, `date-reason`, `mh-summary`, `nh-form`, `diya-calendar`, `mh-day`, `ranked`, `mh-ranked-row`, `nh-none`, `see-90`, `door-rows`, `nh-remind`, `nh-details` |
