// Renders the design handoff's Today artboards at the same widths as the app screenshots, for side-by-side review.
// The handoff is served from disk through a route handler (no extra server).
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { test } from '@playwright/test';

const ROOT = 'design/handoff';
const ROOT2 = 'design/handoff-2'; // Design 2.0 "living sky" boards
const TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.json': 'application/json' };

const ARTBOARDS = [
  ['today', 'te', 'TodayTe.dc.html'], ['today', 'en', 'TodayEn.dc.html'],
  ['family', 'te', 'FamilyTe.dc.html'], ['family', 'en', 'FamilyEn.dc.html'],
  ['add', 'te', 'AddPerson.dc.html'], ['add', 'en', 'AddPersonEnglish.dc.html'],
  ['reveal', 'te', 'Reveal.dc.html'],
  ['wishes', 'te', 'WishesHub.dc.html'], ['pick', 'te', 'MatchPick.dc.html'],
  ['result', 'te', 'MatchMixed.dc.html'], ['result', 'en', 'MatchStrongEn.dc.html'], ['why', 'te', 'MatchWhySheet.dc.html'],
  ['finder', 'te', 'MhFinder.dc.html'], ['nothing', 'te', 'MhNothing.dc.html'],
  ['detail', 'te', 'MhDetail.dc.html'], ['detail', 'en', 'MhDetailEn.dc.html'],
  ['house', 'te', 'NewHouseTe.dc.html'], ['house', 'en', 'NewHouseEn.dc.html'],
  ['job', 'te', 'JobTe.dc.html'], ['job', 'en', 'JobEn.dc.html'],
  ['income', 'te', 'IncomeTe.dc.html'], ['income', 'en', 'IncomeEn.dc.html'],
] as const;

// Design 2.0: Today at fixed clocks (te and en), and the other five boards (Telugu by default).
const ARTBOARDS_2 = [
  ...['0650', '1350', '1750', '0200'].flatMap((c) => (['te', 'en'] as const).map((lang) => [`today-${c}`, lang, `Main-${c}-${lang}.dc.html`] as const)),
  ['welcome', 'te', 'Onboarding.dc.html'], ['reveal', 'te', 'Reveal.dc.html'], ['wishes', 'te', 'Wishes.dc.html'],
  ['match', 'te', 'Match.dc.html'], ['muhurtham', 'te', 'Muhurtham.dc.html'],
] as const;

for (const width of [360, 390]) {
  for (const [screen, lang, file] of ARTBOARDS) {
    test(`design ${screen} ${lang} @ ${width}px`, async ({ browser }) => {
      const ctx = await browser.newContext({ viewport: { width, height: 800 }, deviceScaleFactor: 2 });
      await ctx.route('http://design.local/**', async (route) => {
        const path = decodeURIComponent(new URL(route.request().url()).pathname);
        try {
          const body = await readFile(join(ROOT, path));
          await route.fulfill({ body, contentType: TYPES[extname(path)] ?? 'application/octet-stream' });
        } catch {
          await route.fulfill({ status: 404 });
        }
      });
      const page = await ctx.newPage();
      await page.goto(`http://design.local/${file}`);
      await page.waitForTimeout(1500);
      await page.evaluate(() => document.fonts.ready);
      const dir = screen === 'today' ? 'today' : ['wishes', 'pick', 'result', 'why'].includes(screen) ? 'marriage' : ['finder', 'nothing', 'detail', 'house'].includes(screen) ? 'muhurtham' : ['job', 'income'].includes(screen) ? 'outlook' : 'people';
      await page.screenshot({ path: `test-results/${dir}/design-${screen}-${lang}-${width}.png`, fullPage: true });
      await ctx.close();
    });
  }
}

// Boards are 844 px tall with their own scroller; the screenshot is the first screen, as on the canvas.
for (const width of [360, 390]) {
  for (const [screen, lang, file] of ARTBOARDS_2) {
    test(`design 2.0 ${screen} ${lang} @ ${width}px`, async ({ browser }) => {
      const ctx = await browser.newContext({ viewport: { width, height: 844 }, deviceScaleFactor: 2, reducedMotion: 'reduce' });
      await ctx.route('http://design.local/**', async (route) => {
        const path = decodeURIComponent(new URL(route.request().url()).pathname);
        try {
          const body = await readFile(join(ROOT2, path));
          await route.fulfill({ body, contentType: TYPES[extname(path)] ?? 'application/octet-stream' });
        } catch {
          await route.fulfill({ status: 404 });
        }
      });
      const page = await ctx.newPage();
      await page.goto(`http://design.local/${file}`);
      await page.waitForTimeout(1500);
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({ path: `test-results/design-2/${screen}-${lang}-${width}.png` });
      await ctx.close();
    });
  }
}
