import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { addPerson, openApp } from './support/start';

async function start(page: Page, now: string) {
  await page.clock.install({ time: new Date(now) });
  await openApp(page);
  await addPerson(page, { name: 'Sravani', date: '1995-08-14', time: '05:40', city: ['Vijay', 'Vijayawada'], relation: 'Me', gender: 'Female' });
}
const fold = (page: Page, id: string) => page.locator(`[data-fold="${id}"]`);

test('job: windows, joining days, dasha now, three transits, free to-dos, .ics without birth details', async ({ page }) => {
  await start(page, '2026-11-22T10:00:00+05:30');
  await page.goto('./#/wishes');
  await page.getByTestId('mood-switch').getByRole('link').nth(1).click();
  await page.locator('[data-testid="mind-card"][href$="wishes/job"], [data-testid="mind-card"] a[href$="wishes/job"]').first().click();
  await expect(page.getByTestId('outlook-answer')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId('outlook-person')).toContainText('Sravani');
  const windows = page.getByTestId('job-windows').getByRole('listitem');
  expect(await windows.count()).toBeLessThanOrEqual(3);
  await expect(windows.filter({ hasText: await page.getByTestId('outlook-date').innerText() })).toHaveCount(1);
  expect(await page.getByTestId('job-joining').getByRole('listitem').filter({ hasNot: page.getByTestId('hold-off') }).count()).toBeLessThanOrEqual(2);
  await expect(page.getByTestId('outlook-todos').getByRole('checkbox')).toHaveCount(4);
  // Dasha fixture (tests/fixtures/dasha-golden.json, vij-1995-08-14): Ketu mahadasha, Rahu antardasha on 2026-11-22.
  await fold(page, 'dasha').click();
  await expect(page.getByTestId('dasha-rows').locator('[aria-current="true"]')).toContainText('Ketu – Rahu antardasha');
  await fold(page, 'transits').click();
  const transits = page.getByTestId('outlook-transits').getByRole('listitem');
  await expect(transits).toHaveCount(3);
  await expect(transits.first()).toContainText('Guru transit');
  await page.getByTestId('why').click();
  await expect(page.getByRole('dialog')).toContainText('Mahadasha');
  await page.keyboard.press('Escape');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Add these windows to calendar' }).click()]);
  const ics = await readFile((await dl.path())!, 'utf8');
  expect(ics).toContain('BEGIN:VCALENDAR');
  expect(ics).not.toMatch(/Sravani|1995|05:40|Vijayawada/);
  expect(page.url()).not.toMatch(/Sravani|1995/);
});

test('income: Parabhava year for Meena rasi, 13 months with Karthikam now, Friday reminder repeats weekly', async ({ page }) => {
  await start(page, '2026-11-22T10:00:00+05:30');
  await page.goto('./#/wishes/income');
  await expect(page.getByTestId('outlook-answer')).toContainText('Parabhava year · Ugadi 2026 – Ugadi 2027', { timeout: 20_000 });
  // Parabhava 2026–27 table (reference.md §11), Meena: aadayam 14, vyayam 11, rajapujyam 7, avamanam 2.
  await expect(page.getByTestId('aadayam')).toContainText('14');
  await expect(page.getByTestId('vyayam')).toContainText('11');
  const ledger = page.getByTestId('inc-ledger').getByRole('listitem');
  await expect(ledger.first()).toContainText(/7.*Rajapujyam.*of 7/);
  await expect(ledger.nth(1)).toContainText(/2.*Avamanam.*of 7/);
  await fold(page, 'months').click();
  await expect(page.getByTestId('month')).toHaveCount(13);
  await expect(page.locator('[data-testid="month"][aria-current="date"]')).toContainText('Karthikam');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Set a Friday saving reminder' }).click()]);
  expect(await readFile((await dl.path())!, 'utf8')).toContain('RRULE:FREQ=WEEKLY;BYDAY=FR');
});

test('income rolls over at Ugadi 2027: Plavanga with no table yet, months still shown', async ({ page }) => {
  await start(page, '2027-04-07T10:00:00+05:30');
  await page.goto('./#/wishes/income');
  await expect(page.getByTestId('outlook-answer')).toContainText('Plavanga year · Ugadi 2027 – Ugadi 2028', { timeout: 20_000 });
  await expect(page.getByTestId('outlook-answer')).toContainText('This year’s numbers are not here yet');
  await expect(page.getByTestId('inc-numbers')).toHaveCount(0);
  await expect(page.locator('[data-testid="month"][aria-current="date"]')).toContainText('Chaitram');
});
