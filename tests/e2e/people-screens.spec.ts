// Screenshots of the Phase 4 screens at 360/390 px in te and en, for comparison with design/handoff.
// Output: test-results/people/*.png
import { expect, test, type Page } from '@playwright/test';
import { addPerson, openApp } from './support/start';

const DESIGN_NOW = new Date('2026-11-21T11:02:00+05:30');

async function seed(page: Page) {
  await openApp(page);
  await addPerson(page, { name: 'శ్రావణి', date: '1995-08-14', time: '05:40', city: ['Vijay', 'Vijayawada'], relation: 'Me' });
  await addPerson(page, { name: 'Kiran', date: '1993-02-10', time: '10:15', city: ['Hyder', 'Hyderabad'], relation: 'Spouse' });
  await addPerson(page, { name: 'Amma', date: '1970-03-21', city: ['Visakha', 'Visakhapatnam'], relation: 'Mother' });
}

async function shot(page: Page, file: string, width: number) {
  await page.evaluate(() => document.fonts.ready);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow, `${file}: horizontal scroll`).toBeLessThanOrEqual(0);
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  await page.setViewportSize({ width, height });
  await page.screenshot({ path: `test-results/people/${file}`, fullPage: true, animations: 'disabled' });
  await page.setViewportSize({ width, height: 800 });
}

for (const width of [360, 390]) {
  test(`people screens @ ${width}px`, async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width, height: 800 }, deviceScaleFactor: 2, timezoneId: 'Asia/Kolkata' });
    const page = await ctx.newPage();
    await page.clock.install({ time: DESIGN_NOW });
    await seed(page);
    const firstId = await page.evaluate(() => location.hash.split('/')[2]);
    for (const lang of ['te', 'en'] as const) {
      await page.goto('./#/family');
      await page.getByRole('radio', { name: lang === 'te' ? 'తెలుగు' : 'English' }).click();
      await shot(page, `family-${lang}-${width}.png`, width);
      await page.goto(`./#/family/${firstId}/reveal`);
      await expect(page.getByTestId('reveal-nama')).toBeVisible({ timeout: 15_000 });
      await shot(page, `reveal-${lang}-${width}.png`, width);
      await page.goto('./#/today');
      await expect(page.getByTestId('person-title')).toBeVisible({ timeout: 15_000 });
      await shot(page, `today-${lang}-${width}.png`, width);
    }
    await ctx.close();
  });
}
