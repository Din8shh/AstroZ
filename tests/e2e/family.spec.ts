// Family: adding people, their birth star screen, changing details, export and delete.
import { expect, test } from '@playwright/test';
import { addPerson } from './support/start';

const DESIGN_NOW = new Date('2026-11-21T11:02:00+05:30');

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: DESIGN_NOW });
  await page.goto('./#/family');
  await page.getByRole('radio', { name: 'English' }).click();
});

test('add a person with a birth time: Reveal shows rasi, nakshatra, lagna and nama nakshatra', async ({ page }) => {
  await addPerson(page, { name: 'Sravani', date: '1995-08-14', time: '05:40', city: ['Vijay', 'Vijayawada'], relation: 'Me' });
  await expect(page.getByRole('heading', { name: 'Your chart is ready' })).toBeVisible();
  await expect(page.getByText('14 Aug 1995, 05:40 · Vijayawada')).toBeVisible();
  await expect(page.getByTestId('reveal-lagna')).toContainText('Karkataka'); // independent chart fixture: lagna 4
  await expect(page.getByText('Uttara Bhadra · 2')).toBeVisible(); // fixture: nakshatra 26, pada 2
  await expect(page.getByTestId('reveal-nama')).toContainText('Shatabhisha');
  await expect(page.getByTestId('reveal-approx')).toHaveCount(0);
  // Birth details never reach the URL.
  expect(page.url()).not.toMatch(/Sravani|1995|05:40|Vijayawada/);
});

test('time not known: no lagna anywhere, approximate label instead', async ({ page }) => {
  await addPerson(page, { name: 'Amma', date: '1970-03-21', city: ['Visakha', 'Visakhapatnam'], relation: 'Mother' });
  await expect(page.getByTestId('reveal-lagna')).toHaveCount(0);
  await expect(page.getByTestId('reveal-approx')).toContainText('Approximate');
  await page.goto('./#/family');
  const row = page.getByTestId('person-row').filter({ hasText: 'Amma' });
  await expect(row).toContainText('Approximate');
  await expect(page.getByTestId('ask-elder')).toBeVisible();
  await expect(row).not.toContainText('lagna');
  await expect(row).toContainText('Purva Phalguni · Simha rasi'); // fixture: nakshatra 11, rasi 5
});

test('time not known and the Moon changed star that day: the sky names both stars, like the tile', async ({ page }) => {
  // Meghana's sample date (Design 2.0 boards): the Moon moved from Rohini to Mrigashira on 25 Mar 1996.
  await addPerson(page, { name: 'Meghana', date: '1996-03-25', city: ['Vijay', 'Vijayawada'], relation: 'Me' });
  const tile = page.locator('[data-testid="fact-tile"][data-fact="nakshatra"]');
  await expect(tile).toContainText('Rohini / Mrigashira');
  await expect(page.getByTestId('sky-star')).toHaveText('Rohini / Mrigashira');
});

test('Reveal: keyboard focus reaching the sheet during the animation lands it at once', async ({ page }) => {
  await addPerson(page, { name: 'Sravani', date: '1995-08-14', time: '05:40', city: ['Vijay', 'Vijayawada'], relation: 'Me' });
  // Opened again from Family the sky rewinds first (straight from the questions the stars are already in place).
  await page.goto('./#/family');
  await page.getByTestId('person-row').click();
  const screen = page.locator('[data-phase]').first();
  await expect(screen).toHaveAttribute('data-phase', 'rewind', { timeout: 15_000 });
  // The calculating screen carries data-phase="rewind" too and has no sheet yet: wait for the sheet, or the Tabs
  // are spent on the header before there is anything to reach. Then stop at the first Tab that enters the sheet.
  await expect(page.getByTestId('fact-tile').first()).toBeAttached();
  for (let i = 0; i < 8 && (await page.locator('main :focus').count()) === 0; i++) await page.keyboard.press('Tab');
  await expect(screen).toHaveAttribute('data-phase', 'reveal');
  await expect(page.locator('main :focus')).toBeInViewport();
});

test('name only: nama nakshatra, prompt to add birth details', async ({ page }) => {
  await addPerson(page, { name: 'Naveen', relation: 'Father' });
  await expect(page.getByTestId('reveal-nama')).toContainText('Hasta / Anuradha / Uttara Bhadra', { timeout: 15_000 });
  await page.goto('./#/family');
  const row = page.getByTestId('person-row').filter({ hasText: 'Naveen' });
  await expect(row).toContainText('Name only');
  await expect(page.getByTestId('add-birth')).toHaveText('Add birth details');
});

test('Change details: a line opens in place, says what happens to the star, and saves by itself', async ({ page }) => {
  await addPerson(page, { name: 'Meghana', date: '1996-03-25', time: '05:42', city: ['Vijay', 'Vijayawada'], relation: 'Me', gender: 'Female' });
  await page.getByRole('link', { name: 'Change details' }).click();
  await expect(page.getByTestId('edit-line')).toHaveText('Rohini · 3 · Vrishabha');
  await expect(page.getByTestId('edit-row')).toHaveCount(5);
  // Eight minutes later the Moon is in the same star.
  await page.getByRole('button', { name: /Birth time/ }).click();
  await expect(page.getByTestId('edit-open')).toHaveCount(1);
  await page.keyboard.type('0550');
  await expect(page.getByTestId('edit-status')).toHaveText('Birth star stays Rohini.');
  await page.getByTestId('edit-save').click();
  await expect(page.getByRole('button', { name: /Birth time/ })).toContainText('05:50');
  await expect(page.getByRole('button', { name: /Birth time/ })).toBeFocused();
  // A day later it has moved on. Going to another line keeps the change; a date that cannot be is refused.
  await page.getByRole('button', { name: /Birth date/ }).click();
  await page.getByLabel('Day', { exact: true }).fill('32');
  await page.getByTestId('edit-save').click({ force: true });
  await expect(page.getByTestId('edit-open')).toHaveCount(1);
  await page.getByLabel('Day', { exact: true }).fill('26');
  await expect(page.getByTestId('edit-status')).toContainText('Birth star becomes Mrigashira');
  await page.getByRole('button', { name: /Birthplace/ }).click();
  await expect(page.getByRole('button', { name: /Birth date/ })).toContainText('26 March 1996');
  await expect(page.getByTestId('edit-line')).toContainText('Mrigashira');
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('edit-open')).toHaveCount(0);
  // The name is needed.
  await page.getByRole('button', { name: /^Name/ }).click();
  await page.getByLabel('Name').fill('');
  await expect(page.getByText('Add a name — we use it for peru balam.')).toBeVisible();
  await page.getByTestId('edit-save').click({ force: true });
  await expect(page.getByTestId('edit-open')).toHaveCount(1);
  // All of it is still there after a reload.
  await page.reload();
  await expect(page.getByRole('button', { name: /^Name/ })).toContainText('Meghana');
  await expect(page.getByTestId('edit-line')).toContainText('Mrigashira');
  expect(page.url()).not.toMatch(/Meghana|1996|05:50|Vijayawada/);
});

test('Today shows tarabalam and chandrabalam for the active person', async ({ page }) => {
  await addPerson(page, { name: 'Sravani', date: '1995-08-14', time: '05:40', city: ['Vijay', 'Vijayawada'], relation: 'Me' });
  await page.goto('./#/today');
  await page.getByTestId('why').click();
  const card = page.getByTestId('your-day');
  // Birth: Uttara Bhadra (26), Meena (12). Day star at 11:02 = Revati (27) → count 2, Sampat (good);
  // Moon in Meena → house 1 (good).
  await expect(card).toContainText('Today\'s star is number 2 from yours (Sampat tara) · until 05:55 before dawn', { timeout: 15_000 });
  await expect(card).toContainText('The moon is in house 1 from your rasi · until 05:55 before dawn');
  await expect(page.getByTestId('best-window')).toContainText('11:39 – 12:24'); // Abhijit, clear of every avoid period on this Saturday
});

test('Settings: export downloads a file; delete everything empties Family', async ({ page }) => {
  await addPerson(page, { name: 'Kiran', date: '1993-02-10', time: '10:15', city: ['Hyder', 'Hyderabad'], relation: 'Spouse' });
  await page.goto('./#/more');
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('export').click()]);
  expect(download.suggestedFilename()).toMatch(/^astroz-\d{4}-\d{2}-\d{2}\.json$/);
  await page.getByTestId('delete-all').click();
  // The sheet offers a copy first, and stays open for the choice.
  const [copy] = await Promise.all([page.waitForEvent('download'), page.getByTestId('delete-export').click()]);
  expect(copy.suggestedFilename()).toMatch(/^astroz-/);
  await page.getByTestId('delete-confirm').click();
  await expect(page.getByTestId('delete-sheet')).toHaveCount(0);
  await page.goto('./#/family');
  await expect(page.getByTestId('person-row')).toHaveCount(0);
  await page.reload();
  await expect(page.getByTestId('person-row')).toHaveCount(0);
});

test('profiles survive a reload (IndexedDB)', async ({ page }) => {
  await addPerson(page, { name: 'Ravi', date: '1990-05-01', time: '08:00', city: ['Hyder', 'Hyderabad'], relation: 'Son' });
  await page.goto('./#/family');
  await page.reload();
  await expect(page.getByTestId('person-row').filter({ hasText: 'Ravi' })).toBeVisible();
});
