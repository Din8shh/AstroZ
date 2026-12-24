// Job and Income at 360/390 px in te and en, for comparison with design/handoff JobTe/JobEn, IncomeTe/IncomeEn.
import { expect, test, type Page } from '@playwright/test';
import { addPerson, openApp } from './support/start';

async function seed(page: Page) {
  await openApp(page);
  await addPerson(page, { name: 'శ్రావణి', date: '1995-08-14', time: '05:40', city: ['Vijay', 'Vijayawada'], relation: 'Me', gender: 'Female' });
}

async function shot(page: Page, file: string, width: number) {
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), file).toBeLessThanOrEqual(0);
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  await page.setViewportSize({ width, height });
  await page.screenshot({ path: `test-results/outlook/${file}`, fullPage: true, animations: 'disabled' });
  await page.setViewportSize({ width, height: 800 });
}

for (const width of [360, 390]) {
  test(`job and income screens @ ${width}px`, async ({ browser }) => {
    test.setTimeout(120_000);
    const ctx = await browser.newContext({ viewport: { width, height: 800 }, deviceScaleFactor: 2, timezoneId: 'Asia/Kolkata' });
    const page = await ctx.newPage();
    await page.clock.install({ time: new Date('2026-11-22T10:00:00+05:30') });
    await seed(page);
    for (const lang of ['te', 'en'] as const) {
      await page.goto('./#/wishes');
      await page.getByRole('radio', { name: lang === 'te' ? 'తెలుగు' : 'English' }).click();
      await page.goto('./#/wishes/job');
      await expect(page.getByTestId('job-hero')).toBeVisible({ timeout: 20_000 });
      await shot(page, `job-${lang}-${width}.png`, width);
      await page.goto('./#/wishes/income');
      await expect(page.getByTestId('inc-bars')).toBeVisible({ timeout: 20_000 });
      await shot(page, `income-${lang}-${width}.png`, width);
    }
    await ctx.close();
  });
}
