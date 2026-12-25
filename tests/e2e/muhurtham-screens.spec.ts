// Muhurtham finder / nothing found / detail and New house at 360/390 px in te and en, for comparison with
// design/handoff-2 Muhurtham (finder: diya calendar) and design/handoff MhNothing, MhDetail(En), NewHouseTe/En.
import { expect, test, type Page } from '@playwright/test';
import { addPerson, openApp } from './support/start';

const DESIGN_NOW = new Date('2026-11-21T11:02:00+05:30');

async function seed(page: Page) {
  await openApp(page);
  await addPerson(page, { name: 'శ్రావణి', date: '1995-08-14', time: '05:40', city: ['Vijay', 'Vijayawada'], relation: 'Me', gender: 'Female' });
  await addPerson(page, { name: 'కిరణ్', date: '1993-02-10', time: '10:15', city: ['Hyder', 'Hyderabad'], relation: 'Spouse', gender: 'Male' });
}

async function shot(page: Page, file: string, width: number) {
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), file).toBeLessThanOrEqual(0);
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  await page.setViewportSize({ width, height });
  await page.screenshot({ path: `test-results/muhurtham/${file}`, fullPage: true, animations: 'disabled' });
  await page.setViewportSize({ width, height: 800 });
}

for (const width of [360, 390]) {
  test(`muhurtham screens @ ${width}px`, async ({ browser }) => {
    test.setTimeout(120_000);
    const ctx = await browser.newContext({ viewport: { width, height: 800 }, deviceScaleFactor: 2, timezoneId: 'Asia/Kolkata' });
    const page = await ctx.newPage();
    await page.clock.install({ time: DESIGN_NOW });
    await seed(page);
    for (const lang of ['te', 'en'] as const) {
      await page.goto('./#/wishes');
      await page.getByRole('radio', { name: lang === 'te' ? 'తెలుగు' : 'English' }).click();
      const find = () => page.locator('main').getByRole('button', { name: lang === 'te' ? 'తేదీలు వెతకండి' : 'Find dates' }).click();
      // With dates on screen the form is folded behind the header chips.
      const openForm = async () => { const b = page.locator('button[aria-controls="mh-form"]'); if (await b.isVisible()) await b.click(); };
      // Finder with results (vivaham, next 90 days)
      await page.goto('./#/wishes/muhurtham');
      await openForm();
      await page.locator('main').getByRole('radio').nth(0).click(); // vivaham
      await page.locator('main').getByRole('radio').nth(5).click(); // next 90 days
      await find();
      await expect(page.getByTestId('mh-results')).toBeVisible({ timeout: 15_000 });
      await page.waitForTimeout(1500); // the Best badge pops at 900 ms
      await shot(page, `finder-${lang}-${width}.png`, width);
      // Detail of the best date
      await page.getByTestId('mh-detail').getByRole('link').click();
      await expect(page.getByTestId('mh-window')).toBeVisible();
      await expect(page.getByTestId('shuddhi-row').first()).toBeVisible();
      await page.waitForTimeout(300);
      await shot(page, `detail-${lang}-${width}.png`, width);
      // Nothing found: gruhapravesam this week
      await page.goto('./#/wishes/muhurtham');
      await openForm();
      await page.locator('main').getByRole('radio').nth(1).click(); // gruhapravesam
      await page.locator('main').getByRole('radio').nth(6).click(); // this week
      await find();
      await expect(page.getByTestId('mh-none')).toBeVisible({ timeout: 15_000 });
      await shot(page, `nothing-${lang}-${width}.png`, width);
      // New house
      await page.goto('./#/wishes/house');
      await expect(page.getByTestId('nh-results')).toBeVisible({ timeout: 15_000 });
      await shot(page, `house-${lang}-${width}.png`, width);
    }
    await ctx.close();
  });
}
