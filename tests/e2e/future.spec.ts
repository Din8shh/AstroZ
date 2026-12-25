// Future tab: configurable horizon (3 years by month, 10 years by year, whole life by mahadasha).
import { expect, test, type Page } from '@playwright/test';
import { addPerson, openApp } from './support/start';

async function seed(page: Page, name = 'Sravani') {
  await openApp(page);
  await addPerson(page, { name, date: '1995-08-14', time: '05:40', city: ['Vijay', 'Vijayawada'], relation: 'Me', gender: 'Female' });
}

test('Future tab: the period running now, 10 years by default, then 3 years and whole life', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-11-23T10:00:00+05:30') });
  await seed(page);
  await page.goto('./#/today');
  await page.getByRole('navigation').getByRole('link', { name: 'Future' }).click();
  await expect(page).toHaveURL(/#\/future$/);
  await expect(page.getByTestId('outlook-answer')).toContainText('Ketu mahadasha · Rahu antardasha', { timeout: 20_000 });
  await expect(page.getByRole('radio', { name: '10 years' })).toBeChecked();
  await page.locator('[data-fold="years"]').click();
  const years = await page.getByTestId('future-year').count();
  expect(years).toBeGreaterThanOrEqual(10);
  expect(years).toBeLessThanOrEqual(11);
  await page.locator('[data-fold="changes"]').click();
  await expect(page.getByTestId('future-milestone')).toHaveCount(8); // first 8, then "Show more"
  await page.getByTestId('more-changes').click();
  expect(await page.getByTestId('future-milestone').count()).toBeGreaterThan(8);
  await page.getByTestId('why').click();
  await expect(page.getByRole('dialog')).toContainText('Guru transit');
  await page.keyboard.press('Escape');

  await page.getByRole('radio', { name: '3 years' }).check({ force: true });
  await page.locator('[data-fold="months"]').click();
  await expect.poll(() => page.getByTestId('future-month').count(), { timeout: 20_000 }).toBeGreaterThanOrEqual(36);

  await page.getByRole('radio', { name: 'Whole life' }).check({ force: true });
  await expect(page.getByRole('heading', { name: 'Mahadasha by mahadasha' })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId('future-period')).toHaveCount(9);
  await expect(page.getByTestId('future-chapters').locator('[aria-current="true"]')).toContainText('Ketu');
  expect(page.url()).not.toMatch(/Sravani|1995/);
});

for (const width of [360, 390]) {
  test(`Future screenshots @ ${width}px`, async ({ browser }) => {
    test.setTimeout(90_000);
    const ctx = await browser.newContext({ viewport: { width, height: 800 }, deviceScaleFactor: 2, timezoneId: 'Asia/Kolkata' });
    const page = await ctx.newPage();
    await page.clock.install({ time: new Date('2026-11-23T10:00:00+05:30') });
    await seed(page, 'శ్రావణి');
    for (const lang of ['te', 'en'] as const) {
      await page.goto('./#/wishes');
      await page.getByRole('radio', { name: lang === 'te' ? 'తెలుగు' : 'English' }).click();
      await page.goto('./#/future');
      await expect(page.getByTestId('outlook-answer')).toBeVisible({ timeout: 20_000 });
      await page.evaluate(() => document.fonts.ready);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
      const h = await page.evaluate(() => document.documentElement.scrollHeight);
      await page.setViewportSize({ width, height: h });
      await page.screenshot({ path: `test-results/future/future-${lang}-${width}.png`, fullPage: true, animations: 'disabled' });
      await page.setViewportSize({ width, height: 800 });
    }
    await ctx.close();
  });
}

test('Future detail: year → months → month (best days, lunar days); 3-year month; whole-life mahadasha → years', async ({ page }) => {
  test.setTimeout(120_000);
  await page.clock.install({ time: new Date('2026-11-23T10:00:00+05:30') });
  await seed(page);
  await page.goto('./#/future');
  await expect(page.getByTestId('future-period').first()).toBeVisible({ timeout: 20_000 });

  // A year in detail.
  await page.locator('[data-fold="years"]').click();
  await page.getByTestId('future-year').first().click();
  await expect(page).toHaveURL(/#\/future\/[0-9a-f-]+\/2026-11-23\/2027-10-31$/);
  expect(page.url()).not.toMatch(/Sravani|1995|05:40/);
  await expect(page.getByTestId('future-detail')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId('fd-dashas').getByRole('listitem').first()).toContainText('Ketu – Rahu antardasha');
  await page.locator('[data-fold="pratyantars"]').click();
  expect(await page.getByTestId('fd-pratyantars').getByRole('listitem').count()).toBeGreaterThan(3);
  for (const planet of ['jupiter', 'saturn', 'rahu']) await page.locator(`[data-fold="${planet}"]`).click();
  await expect(page.getByTestId('fd-transit')).toHaveCount(3);
  await expect(page.getByTestId('fd-period')).toHaveCount(12);

  // Drill into a month.
  await page.getByTestId('fd-period').nth(1).click();
  await expect(page).toHaveURL(/\/2026-12-01\/2026-12-31$/);
  await expect(page.getByTestId('outlook-date')).toHaveText('December 2026', { timeout: 20_000 });
  await expect(page.getByRole('heading', { name: 'Good days' })).toBeVisible();
  // Pournami, Amavasya and Ekadashi are drawn on their days and named for a screen reader.
  await expect(page.getByTestId('month-grid').getByLabel(/Ekadashi|Pournami|Amavasya/)).not.toHaveCount(0);
  expect(await page.getByTestId('month-key').locator('> span').count()).toBeGreaterThanOrEqual(3);
  await page.getByTestId('why').click();
  await expect(page.getByRole('dialog')).toContainText('Vimshottari');
  await page.keyboard.press('Escape');
  // The way back is the year it was opened from.
  await page.getByRole('link', { name: 'Back' }).first().click();
  await expect(page).toHaveURL(/\/2026-11-23\/2027-10-31$/);

  // 3 years: a month opens the month.
  await page.goto('./#/future');
  await page.getByRole('radio', { name: '3 years' }).check({ force: true });
  await page.locator('[data-fold="months"]').click();
  await page.getByTestId('future-month').nth(2).click();
  await expect(page).toHaveURL(/\/2027-01-01\/2027-01-31$/);
  await expect(page.getByRole('heading', { name: 'Good days' })).toBeVisible({ timeout: 20_000 });

  // Whole life: a mahadasha opens year by year.
  await page.goto('./#/future');
  await page.getByRole('radio', { name: 'Whole life' }).check({ force: true });
  await expect(page.getByTestId('future-period')).toHaveCount(9, { timeout: 20_000 });
  await page.getByTestId('future-chapters').locator('[aria-current="true"] a').click();
  await expect(page.getByRole('heading', { name: 'Year by year' })).toBeVisible({ timeout: 20_000 });
  expect(await page.getByTestId('fd-period').count()).toBeGreaterThanOrEqual(7);
});

for (const width of [360, 390]) {
  test(`Future detail screenshots @ ${width}px`, async ({ browser }) => {
    test.setTimeout(90_000);
    const ctx = await browser.newContext({ viewport: { width, height: 800 }, deviceScaleFactor: 2, timezoneId: 'Asia/Kolkata' });
    const page = await ctx.newPage();
    await page.clock.install({ time: new Date('2026-11-23T10:00:00+05:30') });
    await seed(page, 'శ్రావణి');
    await page.goto('./#/future');
    await page.getByTestId('future-period').first().click();
    await expect(page.getByTestId('future-detail')).toBeVisible({ timeout: 20_000 });
    const yearUrl = page.url();
    for (const lang of ['te', 'en'] as const) {
      for (const [kind, url] of [['chapter', yearUrl], ['month', yearUrl.replace(/[\d-]+\/[\d-]+$/, '2026-12-01/2026-12-31')]] as const) {
        await page.goto('./#/future');
        await page.getByRole('radio', { name: lang === 'te' ? 'తెలుగు' : 'English' }).click();
        await page.goto(url);
        await expect(page.getByTestId('future-detail')).toBeVisible({ timeout: 20_000 });
        await page.evaluate(() => document.fonts.ready);
        expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
        const h = await page.evaluate(() => document.documentElement.scrollHeight);
        await page.setViewportSize({ width, height: h });
        await page.screenshot({ path: `test-results/future/detail-${kind}-${lang}-${width}.png`, fullPage: true, animations: 'disabled' });
        await page.setViewportSize({ width, height: 800 });
      }
    }
    await ctx.close();
  });
}
