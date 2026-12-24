# AstroZ Design 3.0: wave A, the first visit and adding a person

Exported from the Claude Design canvas "AstroZ Design 3.0" (24 Dec 2026). Design 3.0 keeps the night sky and the day
wheel of Design 2.0 and adds a large date, a round verdict stamp and one question at a time. It is built in waves:

| Wave | Screens | Here |
|---|---|---|
| A | Town, Today with its invitation and named, the five questions, Reveal, Marriage pick, quick add, Change details, install offer | yes |
| B | Home: family marks, the day in a line, dates kept on Today | with its pull request |
| C | The Ask tab and Worries | with its pull request |
| D | Job, Money, Future, Family, More, New house | with its pull request |

- `{Screen}-{State}-{en,te}.dc.html`: one board per state, 390 px wide, with `az3.css`. They use the runtime in
  `../handoff-2/_runtime` and load fonts from Google Fonts. Serve `design/` statically to open one.
- `tokens.json`: the new tokens only; `scripts/build-tokens.mjs` appends them to `src/app/styles/tokens.css`.

The boards are drawn pictures with the engine's values typed in: Hyderabad, Thursday 24 December 2026, 13:13, and
three made-up people (Meghana, Kiran, and Amma, whose birth time is not known). Port layout, tokens and motion; take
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
9. **The stamp says good or mixed only.** Elinati Shani is not named on Today.
10. **Motion** is transform, opacity and stroke only. Reduce Motion lands everything in place.

## Telugu

Nothing was translated. A line is either Telugu the app already had (`$borrowed` in `te.json`, with its source) or
stays in English until a person writes it (`$pending`). Lists for the writer are in `docs/inputs/`.

## Test ids (the contract with `tests/e2e/design3.spec.ts`)

| Screen | Test ids |
|---|---|
| Town | `town-screen`, `town-chips`, `town-option`, `town-guess`, `town-go`, `sky-reply` |
| Today | `town-chip`, `day-wheel`, `date-block`, `today-invite`, `invite-name`, `invite-go`, `person-title`, `family-dots`, `best-window` (`data-when` now, next or tomorrow), `verdict-stamp` (`data-status` good or mixed), `why`, `day-lines` |
| Questions | `ask-progress`, `ask-field`, `ask-gives`, `ask-next`, `ask-finish`, `ask-skip`, `ask-save-name`, `ask-fix`, `ask-daypart`, `ask-sun`, `ask-time-unknown`, `ask-elder`, `ask-privacy`, `sky-reply`, `ask-settling` |
| Ask an elder | `elder-sheet`, `elder-message`, `elder-send`, `elder-later` |
| Reveal | `sky-star`, `fact-tile`, `ask-lagna`, `add-birth`, `add-place`, `reveal-exit`, `exit-day`, `exit-add`, `exit-match`, `install-offer`, `install-steps`, `install-done` |
| Marriage pick | `orb-bride`, `orb-groom`, `pick-add`, `name-bride`, `name-groom`, `match-cta` |
| Quick add | `quick-sheet`, `quick-name`, `quick-date`, `quick-time`, `quick-place`, `quick-more`, `quick-reply`, `quick-add`, `quick-add-time`, `quick-add-place`, `quick-back` |
| Change details | `edit-line`, `edit-row`, `edit-open`, `edit-field`, `edit-status`, `edit-save`, `edit-add-birth` |
