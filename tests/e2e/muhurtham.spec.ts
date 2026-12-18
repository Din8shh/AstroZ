import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';

const DESIGN_NOW = new Date('2026-11-21T11:02:00+05:30');

async function addPerson(page: Page, name: string, date: string, time: string, city: [string, string], relation: string, gender: 'Female' | 'Male') {
  await page.goto('./#/family/new');
  await page.getByLabel('Name').fill(name);
  await page.getByLabel('Birth date').fill(date);
  await page.getByLabel('Birth time').fill(time);
  await page.getByRole('combobox', { name: 'Birthplace' }).fill(city[0]);
  await page.getByRole('option', { name: new RegExp(city[1]) }).first().click();
  await page.getByRole('radio', { name: relation, exact: true }).click();
  await page.getByRole('radio', { name: gender, exact: true }).click();
  await page.getByRole('button', { name: 'Show my chart' }).click();
  await expect(page.getByRole('heading', { name: 'Your chart is ready' })).toBeVisible({ timeout: 15_000 });
}

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: DESIGN_NOW });
  await page.goto('./');
  await page.getByRole('radio', { name: 'English' }).click();
  await addPerson(page, 'Sravani', '1995-08-14', '05:40', ['Vijay', 'Vijayawada'], 'Me', 'Female');
  await addPerson(page, 'Kiran', '1993-02-10', '10:15', ['Hyder', 'Hyderabad'], 'Spouse', 'Male');
});

test('finder: 90-day vivaham search in the worker < 2 s, diya calendar, detail card, ranked list, .ics without birth details', async ({ page }) => {
  await page.goto('./#/wishes');
  await page.getByRole('link', { name: /Muhurtham/ }).click();
  await expect(page.getByRole('radio', { name: 'Vivaham' })).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByRole('button', { name: /Sravani/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: /Kiran/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('range-label')).toHaveText('21 November 2026 – 18 February 2027');
  await page.getByRole('button', { name: 'Find dates' }).click();
  const results = page.getByTestId('mh-results');
  await expect(results).toBeVisible({ timeout: 15_000 });
  const ms = Number(await results.getAttribute('data-ms'));
  console.log(`findMuhurtham vivaham 90 days in the browser worker: ${ms} ms`);
  test.info().annotations.push({ type: 'findMuhurtham worker (ms)', description: String(ms) });
  expect(ms).toBeLessThan(2000);

  // Ranked list, best first; the best date is selected in the calendar and shown in the detail card.
  const rows = page.getByTestId('mh-ranked-row');
  expect(await rows.count()).toBeGreaterThanOrEqual(1);
  const scores = await rows.evaluateAll((els) => els.map((e) => Number(e.getAttribute('data-score'))));
  expect([...scores].sort((a, b) => b - a)).toEqual(scores);
  // A window after midnight is listed under its panchangam day and names the calendar date it falls on.
  for (const row of await rows.all()) {
    const text = await row.innerText();
    if (!text.includes('before dawn')) continue;
    const next = new Date(`${await row.getAttribute('data-date')}T00:00:00Z`);
    next.setUTCDate(next.getUTCDate() + 1);
    expect(text).toContain(`before dawn, ${next.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).replace(',', '')}`);
  }
  const best = (await rows.first().getAttribute('data-date'))!;
  await expect(page.locator(`[data-testid="mh-day"][data-date="${best}"]`)).toHaveAttribute('aria-pressed', 'true');
  const detail = page.getByTestId('mh-detail');
  await expect(detail).toHaveAttribute('data-date', best);
  const reasons = await detail.locator('li').count();
  expect(reasons).toBeGreaterThanOrEqual(1);
  expect(reasons).toBeLessThanOrEqual(5);
  // The form folds away behind the header chips once dates are on screen.
  await expect(page.getByRole('button', { name: 'Find dates' })).toHaveCount(0);

  // Why sheet
  await detail.getByRole('button', { name: 'Why this time?' }).click();
  await expect(page.getByRole('dialog')).toContainText('Tithi');
  await page.keyboard.press('Escape');

  // .ics from the detail card
  const [dl] = await Promise.all([page.waitForEvent('download'), detail.getByTestId('add-to-calendar').click()]);
  const ics = await readFile((await dl.path())!, 'utf8');
  expect(ics).toContain('BEGIN:VEVENT');
  expect(ics).toMatch(/DTSTART:\d{8}T\d{6}Z/);
  expect(ics).toContain('SUMMARY:Wedding muhurtham');
  expect(ics).not.toMatch(/Sravani|Kiran|1995|1993|05:40|10:15|Vijayawada/);
  await expect(detail.getByTestId('add-to-calendar')).toHaveText('Added to calendar');

  // Picking another ranked date moves the selection and resets the card.
  if (await rows.count() > 1) {
    const second = (await rows.nth(1).getAttribute('data-date'))!;
    await rows.nth(1).click();
    await expect(detail).toHaveAttribute('data-date', second);
    await expect(rows.nth(1)).toHaveAttribute('aria-pressed', 'true');
    await expect(detail.getByTestId('add-to-calendar')).toHaveText('Add to calendar');
    await expect(page.locator(`[data-testid="mh-day"][data-date="${second}"]`)).toHaveAttribute('aria-pressed', 'true');
  }

  // Detail screen: the route carries only the date.
  await detail.getByRole('link', { name: 'All details' }).click();
  await expect(page).toHaveURL(/#\/wishes\/muhurtham\/\d{4}-\d{2}-\d{2}$/);
  await expect(page.getByTestId('mh-window')).toBeVisible();
  await expect(page.getByTestId('shuddhi-row')).toHaveCount(6);
  await expect(page.getByTestId('person-strength')).toHaveCount(2);
  await expect(page.getByText('Only the date and time are sent — no birth details.')).toBeVisible();
  const [dl2] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Add to calendar' }).click()]);
  expect(await readFile((await dl2.path())!, 'utf8')).not.toMatch(/Sravani|Kiran|1995|1993/);
  expect(page.url()).not.toMatch(/Sravani|Kiran|1995|1993/);

  // Back on the finder, the header chips open the form again.
  await page.goBack();
  await expect(page.getByTestId('mh-results')).toBeVisible();
  const change = page.getByRole('button', { name: /Sravani, Kiran.*Hyderabad.*Change dates, town or people/ });
  await change.click();
  await expect(page.getByRole('button', { name: 'Find dates' })).toBeVisible();
  await expect(page.locator('#mh-form')).toBeFocused();
});

test('nothing in range: this week has no gruhapravesam → nearest good date', async ({ page }) => {
  await page.goto('./#/wishes/muhurtham');
  await page.getByRole('radio', { name: 'Gruhapravesam' }).click();
  await page.getByRole('radio', { name: 'This week' }).click();
  await page.getByRole('button', { name: 'Find dates' }).click();
  const none = page.getByTestId('mh-none');
  await expect(none).toBeVisible({ timeout: 15_000 });
  await expect(none).toContainText('No good muhurtham for gruhapravesam');
  await expect(none.getByTestId('mh-detail')).toHaveCount(1);
  await none.getByRole('button', { name: 'Why?' }).first().click();
  await expect(page.getByRole('dialog')).toContainText('Outside the months used for gruhapravesam');
});

test('new house: door, best dates, entry direction table, checklist, reminder .ics', async ({ page }) => {
  await page.goto('./#/wishes');
  await page.getByRole('link', { name: /Gruhapravesam|New house/ }).first().click();
  await expect(page.getByRole('radio', { name: 'East' })).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByTestId('nh-results')).toBeVisible({ timeout: 15_000 });
  await expect(page.getByTestId('nh-results')).toContainText('Purna tithis, for the east door');
  // The same diya calendar and detail card as the finder.
  await expect(page.getByTestId('nh-results').getByTestId('mh-detail')).toHaveCount(1);
  await expect(page.getByTestId('door-row')).toHaveCount(4);
  await expect(page.getByTestId('door-row').filter({ hasText: 'south door' })).toContainText('Nanda tithis');
  await expect(page.getByTestId('door-row').filter({ hasText: 'north door' })).toContainText('Jaya tithis');
  await expect(page.getByTestId('door-row').filter({ hasText: 'west door' })).toContainText('Bhadra tithis');
  await expect(page.getByTestId('todos').locator('li')).toHaveCount(5);
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /Set a reminder for/ }).click()]);
  const ics = await readFile((await dl.path())!, 'utf8');
  expect(ics).toContain('BEGIN:VALARM');
  expect(ics).toContain('TRIGGER:-PT1440M');
  await page.getByRole('radio', { name: 'North' }).click();
  await expect(page.getByTestId('nh-results')).toContainText('Jaya tithis, for the north door', { timeout: 15_000 });
});
