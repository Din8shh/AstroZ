import { expect, test, type Page } from '@playwright/test';

// Same moment as the first design's artboards: Saturday 21 Nov 2026, 11:02 in Hyderabad.
// Design 2.0 (design/handoff-2): the day wheel answers for "now"; every anga change sits behind "All changes today".
const DESIGN_NOW = new Date('2026-11-21T11:02:00+05:30');

const allChanges = (page: Page) => page.getByRole('button', { name: 'All changes today' }).click();

for (const width of [360, 390]) {
  for (const lang of ['te', 'en'] as const) {
    test(`Today ${lang} @ ${width}px`, async ({ browser }) => {
      const ctx = await browser.newContext({ viewport: { width, height: 800 }, deviceScaleFactor: 2, timezoneId: 'Asia/Kolkata' });
      const page = await ctx.newPage();
      await page.clock.install({ time: DESIGN_NOW });
      await page.goto('./#/today');
      if (lang === 'en') await page.getByRole('radio', { name: 'English' }).click();
      await expect(page.getByRole('heading', { name: lang === 'te' ? 'పంచాంగం' : 'Panchangam', exact: true })).toBeVisible({ timeout: 15_000 });
      await expect(page.getByTestId('day-wheel')).toBeVisible({ timeout: 15_000 }); // the ready wheel, not the pending one
      await expect(page.getByTestId('day-wheel-clock')).toHaveText('11:02');
      await expect(page.getByTestId('anga-tile')).toHaveCount(4);
      await page.evaluate(() => document.fonts.ready);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow).toBeLessThanOrEqual(0);
      await expect(page.getByTestId('day-wheel')).not.toHaveAttribute('data-intro', /.*/, { timeout: 5_000 }); // the sun has landed
      await page.screenshot({ path: `test-results/today/app-today-${lang}-${width}.png`, fullPage: true, animations: 'disabled' });
      await ctx.close();
    });
  }
}

test('Today shows the engine values for 21 Nov 2026, Hyderabad', async ({ page }) => {
  await page.clock.install({ time: DESIGN_NOW });
  await page.goto('./#/today');
  await page.getByRole('radio', { name: 'English' }).click();
  const card = page.locator('section[aria-labelledby="panchangam-h"]');
  // At 11:02 Ekadashi has ended (06:32); the tile shows Dwadashi and the full list still has Ekadashi.
  await expect(card.locator('[data-anga="tithi"]')).toContainText('Dwadashi', { timeout: 15_000 });
  await allChanges(page);
  await expect(card).toContainText('Ekadashi');
  await expect(card).toContainText('06:32'); // Drik: Ekadashi upto 06:31
  await expect(card).toContainText('Uttara Bhadra');
  await expect(card).toContainText('Siddhi');
  await expect(card).toContainText('Vishti');
  await expect(page.getByText(/Parabhava/)).toBeVisible();
  await expect(page.getByText(/Karthikam/)).toBeVisible();
  const list = page.locator('section[aria-labelledby="day-h"] ol');
  await expect(list.locator('li')).toHaveCount(11); // 8 periods (incl. Saturday's two Durmuhurtham slots) + sunrise, sunset, next sunrise
  await expect(list).toContainText('Rahu kalam');
  await expect(list).toContainText('09:13 – 10:37'); // Drik (geoname 1269843, same coordinates): 09:13 – 10:38
  // 11:02 falls in no period; Abhijit (11:39) is next.
  await expect(page.getByTestId('day-wheel-status')).toHaveText('Clear');
  await expect(page.getByTestId('day-wheel-sub')).toHaveText('Abhijit muhurtham in 37 min');
  await expect(list.locator('li', { hasText: 'Now' })).toHaveCount(0);
});

test('every anga change in the sunrise-to-sunrise day is shown, with day-part words', async ({ page }) => {
  // 21 Nov 2026, Hyderabad: Ekadashi ends 06:32 (minutes after sunrise 06:24), Dwadashi runs to 04:57 before
  // the next sunrise, then Trayodashi. Karanam changes three times. At 11:02 Dwadashi and Bava are running.
  await page.clock.install({ time: DESIGN_NOW });
  await page.goto('./#/today');
  await page.getByRole('radio', { name: 'English' }).click();
  await expect(page.getByTestId('day-wheel')).toBeVisible({ timeout: 15_000 });
  await allChanges(page);
  const card = page.locator('section[aria-labelledby="panchangam-h"]');
  const tithi = card.getByTestId('anga').nth(0);
  await expect(tithi.locator('li')).toHaveCount(3, { timeout: 15_000 });
  await expect(tithi.locator('li').nth(0)).toContainText('Ekadashi');
  await expect(tithi.locator('li').nth(0)).toContainText('until 06:32 morning');
  await expect(tithi.locator('li').nth(1)).toContainText('Dwadashi');
  await expect(tithi.locator('li').nth(1)).toContainText('until 04:57 before dawn');
  await expect(tithi.locator('li').nth(1)).toContainText('Now');
  await expect(tithi.locator('li').nth(2)).toContainText('Trayodashi');
  await expect(tithi.locator('li').nth(2)).toContainText('from 04:57 before dawn');
  const karana = card.getByTestId('anga').nth(3);
  await expect(karana.locator('li')).toHaveCount(4);
  await expect(karana.locator('li', { hasText: 'Now' })).toContainText('Bava');
  await expect(karana.locator('li').nth(2)).toContainText('until 04:57 before dawn');
  await expect(karana.locator('li').nth(1)).toContainText('until 17:50 evening');
  await expect(card.locator('li', { hasText: 'Now' })).toHaveCount(4); // one running anga per row
  // The tiles say the same for the wheel's time: Dwadashi until 04:57 before dawn.
  await expect(card.locator('[data-anga="tithi"]')).toContainText('until 04:57 before dawn');
});

test('Telugu day-part words on the anga times', async ({ page }) => {
  await page.clock.install({ time: DESIGN_NOW });
  await page.goto('./#/today');
  await expect(page.getByTestId('day-wheel')).toBeVisible({ timeout: 15_000 });
  await allChanges(page); // the toggle's Telugu label is still pending a person's wording
  const tithi = page.locator('section[aria-labelledby="panchangam-h"]').getByTestId('anga').nth(0);
  await expect(tithi.locator('li').nth(1)).toContainText('తెల్లవారుజాము 04:57 వరకు', { timeout: 15_000 });
  await expect(tithi.locator('li').nth(2)).toContainText('తెల్లవారుజాము 04:57 నుంచి');
});

test('another date shows no Now marker on the angas', async ({ page }) => {
  await page.clock.install({ time: DESIGN_NOW });
  await page.goto('./#/today');
  await page.getByRole('radio', { name: 'English' }).click();
  await page.getByLabel('Date').fill('2026-11-26');
  await expect(page.getByTestId('today-date')).toHaveText('Thu, 26 Nov');
  await expect(page.getByTestId('day-wheel')).toBeVisible({ timeout: 15_000 });
  await allChanges(page);
  const card = page.locator('section[aria-labelledby="panchangam-h"]');
  // Yogam: Siddha until 07:49, Sadhya to 03:44 before dawn, then Shubha.
  const yoga = card.getByTestId('anga').nth(2);
  await expect(yoga.locator('li')).toHaveCount(3, { timeout: 15_000 });
  await expect(yoga.locator('li').nth(1)).toContainText('until 03:44 before dawn');
  await expect(card.locator('li', { hasText: 'Now' })).toHaveCount(0);
  // Not today: the wheel reads "At" from that day's sunrise, and Back to now returns to today.
  await expect(page.getByTestId('day-wheel-label')).toHaveText('At');
  await page.getByTestId('back-to-now').click();
  await expect(page.getByTestId('today-date')).toHaveText('Sat, 21 Nov');
  await expect(page.getByTestId('day-wheel-label')).toHaveText('Now');
});

test('date picker changes the day', async ({ page }) => {
  await page.clock.install({ time: DESIGN_NOW });
  await page.goto('./#/today');
  await page.getByRole('radio', { name: 'English' }).click();
  await page.getByLabel('Date').fill('2027-04-07');
  await expect(page.getByTestId('today-date')).toHaveText('Wed, 7 Apr');
  await expect(page.getByText(/Plavanga/)).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText(/Chaitram/)).toBeVisible();
  await expect(page.getByTestId('day-wheel-label')).toHaveText('At'); // not today
});
