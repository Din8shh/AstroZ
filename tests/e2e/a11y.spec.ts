// Accessibility sweep (Phase 8): axe on every main screen, in Telugu and English, light and dark.
// Fails on serious or critical violations (missing names/labels, contrast, ARIA misuse).
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { openApp, storedLang } from './support/start';

async function seed(page: Page) {
  await openApp(page);
  await page.goto('./#/family/new');
  await page.getByLabel('Name').fill('Sravani');
  await page.getByLabel('Birth date').fill('1995-08-14');
  await page.getByLabel('Birth time').fill('05:40');
  await page.getByRole('combobox', { name: 'Birthplace' }).fill('Vijay');
  await page.getByRole('option', { name: /Vijayawada/ }).first().click();
  await page.getByRole('radio', { name: 'Me', exact: true }).click();
  await page.getByRole('radio', { name: 'Female', exact: true }).click();
  await page.getByRole('button', { name: 'Show my chart' }).click();
  await expect(page.getByRole('heading', { name: 'Your chart is ready' })).toBeVisible({ timeout: 15_000 });
}

/** The language saved by the settings store (idb-keyval's default database). */

const SCREENS: [string, string][] = [
  ['today', './'], ['wishes', './#/wishes'], ['family', './#/family'], ['settings', './#/more'],
  ['method', './#/more/method'], ['privacy', './#/more/privacy'], ['match', './#/wishes/marriage'],
  ['muhurtham', './#/wishes/muhurtham'], ['house', './#/wishes/house'], ['job', './#/wishes/job'], ['income', './#/wishes/income'], ['future', './#/future'],
  ['add', './#/family/new'],
];

for (const scheme of ['light', 'dark'] as const) {
  test(`axe: no serious or critical issues on any screen, te and en (${scheme})`, async ({ browser }) => {
    test.setTimeout(240_000);
    const ctx = await browser.newContext({ colorScheme: scheme, viewport: { width: 390, height: 800 } });
    const page = await ctx.newPage();
    await page.clock.install({ time: new Date('2026-11-22T10:00:00+05:30') });
    await seed(page);
    const problems: string[] = [];
    for (const lang of ['te', 'en'] as const) {
      await page.goto('./#/wishes');
      await page.getByRole('radio', { name: lang === 'te' ? 'తెలుగు' : 'English' }).click();
      // Settings reach IndexedDB a moment after the tap and the first screen below reloads the page, so wait until
      // the choice is stored (without this the Telugu pass ran in English: <html lang> reads "te" before settings load).
      await expect.poll(() => storedLang(page)).toBe(lang);
      for (const [name, url] of SCREENS) {
        await page.goto(url);
        // Today plays a 2 s intro (wheel sweep, sheet and tiles rising), and the Wishes cards rise in one after another
        // once the tab's code has arrived; axe reads contrast once they have landed.
        await page.waitForTimeout(['job', 'income', 'house', 'future', 'today', 'wishes'].includes(name) ? 2500 : 900);
        const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
        for (const v of r.violations.filter((x) => x.impact === 'serious' || x.impact === 'critical')) {
          problems.push(`${scheme} ${lang} ${name}: ${v.id} (${v.impact}) — ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`);
        }
      }
      // Muhurtham results (Design 2.0 diya calendar, dark detail card, ranked list).
      await page.goto('./#/wishes/muhurtham');
      const change = page.locator('button[aria-controls="mh-form"]');
      if (await change.isVisible()) await change.click();
      await page.locator('main').getByRole('button', { name: lang === 'te' ? 'తేదీలు వెతకండి' : 'Find dates' }).click();
      await expect(page.getByTestId('mh-day').first()).toBeVisible({ timeout: 15_000 });
      await page.waitForTimeout(1500); // the Best badge pops in at 900 ms
      const mh = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
      for (const v of mh.violations.filter((x) => x.impact === 'serious' || x.impact === 'critical')) {
        problems.push(`${scheme} ${lang} muhurtham results: ${v.id} (${v.impact}) — ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`);
      }
      // Marriage result (Design 2.0 lotus), from a names-only match: the pair is kept in memory, not in the URL.
      await page.goto('./#/wishes/marriage');
      await page.getByRole('radio', { name: lang === 'te' ? 'పేర్లతో మాత్రమే' : 'Names only' }).click();
      await page.getByLabel(lang === 'te' ? 'అమ్మాయి' : 'Bride').fill('Lavanya');
      await page.getByLabel(lang === 'te' ? 'అబ్బాయి' : 'Groom').fill('Ravi');
      await page.getByRole('button', { name: lang === 'te' ? 'పొంతన చూడండి' : 'See the match' }).click();
      await expect(page.getByTestId('koota-petal')).toHaveCount(8, { timeout: 15_000 });
      await page.waitForTimeout(3000); // the lotus blooms and the band pill lands at 2.2 s
      const m = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
      for (const v of m.violations.filter((x) => x.impact === 'serious' || x.impact === 'critical')) {
        problems.push(`${scheme} ${lang} match result: ${v.id} (${v.impact}) — ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`);
      }
    }
    await ctx.close();
    expect(problems, problems.join('\n')).toEqual([]);
  });
}

test('axe: Welcome (first run) has no serious or critical issues', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto('./');
  await expect(page.getByTestId('welcome')).toBeVisible();
  await page.waitForTimeout(5000); // the privacy line, last to land, has faded in by 4.7 s; axe reads contrast after that
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
  const problems = r.violations.filter((x) => x.impact === 'serious' || x.impact === 'critical')
    .map((v) => `${v.id} (${v.impact}) — ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`);
  expect(problems, problems.join('\n')).toEqual([]);
});
