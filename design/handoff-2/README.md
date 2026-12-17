# AstroZ Design 2.0 — "living sky" boards

Exported from the Claude Design canvas "AstroZ Design 2.0" (17 Dec 2026). The implementation spec is the
handover doc linked from the project; this folder is the look-and-motion source of truth.

- `Main.dc.html` — Today, the day wheel (`lang` and `clock` props). `Main-{0650,1350,1750,0200}-{te,en}.dc.html`
  pin the clock for deterministic side-by-side screenshots.
- `Onboarding.dc.html` (Welcome), `Reveal.dc.html`, `Wishes.dc.html`, `Match.dc.html`, `Muhurtham.dc.html`.
- `az2.css` — the shared motion language (36 keyframes). The app's port lives in `src/app/styles/motion.css`
  under the `az2-` prefix.
- `tokens.json` — the new Design 2.0 tokens; `scripts/build-tokens.mjs` appends them to `src/app/styles/tokens.css`.

Board logic is a prototype with hardcoded data (Hyderabad, Thu 17 Dec 2026; Meghana and Kiran). Port layout,
tokens and motion; take every value from the engine and every word from `src/content/{te,en}.json`.
Telugu lines on the boards that are not already in `te.json` are drafts written by Claude: a person must
rewrite them before release (`$draft` in `src/content/te.json`).

Render any board with `npx playwright test tests/e2e/design-reference.spec.ts` (screenshots land in
`test-results/design-2/`), or serve this folder statically. Boards load fonts from Google Fonts.
