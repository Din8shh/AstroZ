// Design 2.0 acceptance tests (handover section 10).
// Added in the Foundations PR with every test marked test.fixme; each screen's PR turns its tests back into test(...).
// Values come from the engine for Hyderabad on Thu 17 Dec 2026 and the two sample people of the boards.
// The test ids used here are the contract in handover section 10; keep them stable.
import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';

const at = (hhmm: string, date = '2026-12-17') => new Date(`${date}T${hhmm}:00+05:30`);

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

async function english(page: Page) {
  await page.goto('./');
  // First run shows Welcome; later runs show the header toggle.
  const welcome = page.getByTestId('welcome');
  const toggle = page.getByRole('radio', { name: 'English' });
  await expect(welcome.or(toggle)).toBeVisible(); // the app mounts once settings are read
  if (await welcome.isVisible()) await page.getByRole('button', { name: 'English' }).click();
  else await toggle.click();
}

/** Screen point on the day wheel for minute-of-day m (Hyderabad, 17 Dec 2026: sunrise 06:39, sunset 17:44, next sunrise 06:40). */
async function wheelPoint(page: Page, m: number): Promise<[number, number]> {
  const SR = 6 * 60 + 39, SS = 17 * 60 + 44, NSR = 1440 + 6 * 60 + 40;
  const deg = m <= SS ? 180 - (180 * (m - SR)) / (SS - SR) : (-180 * (m - SS)) / (NSR - SS);
  const box = (await page.getByTestId('day-wheel').boundingBox())!;
  const s = box.width / 340, q = (deg * Math.PI) / 180;
  return [box.x + (170 + 125 * Math.cos(q)) * s, box.y + (170 - 125 * Math.sin(q)) * s];
}

/**
 * The day is ready (the slider, not the pending wheel) and the 2 s load intro has landed. Never use the clock text
 * as this signal: the pending wheel and the intro already show now.
 */
async function wheelReady(page: Page, { intro = false } = {}) {
  const wheel = page.getByTestId('day-wheel');
  await expect(wheel).toBeVisible({ timeout: 15_000 });
  if (intro) await expect(wheel).not.toHaveAttribute('data-intro', /.*/, { timeout: 5_000 });
}

async function noHorizontalOverflow(page: Page) {
  const [sw, vw] = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
  expect(sw).toBeLessThanOrEqual(vw);
}

test.describe('Today: day wheel', () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.install({ time: at('13:50') });
    await english(page);
    await page.goto('./#/today');
    await wheelReady(page);
  });

  test('live: Now, 13:50, Rahu kalam, ends in 1 h 8 min; slider semantics', async ({ page }) => {
    const wheel = page.getByTestId('day-wheel');
    await expect(page.getByTestId('day-wheel-label')).toHaveText('Now');
    await expect(page.getByTestId('day-wheel-clock')).toHaveText('13:50');
    await expect(page.getByTestId('day-wheel-status')).toHaveText('Rahu kalam');
    await expect(page.getByTestId('day-wheel-sub')).toHaveText('ends in 1 h 8 min');
    await expect(wheel).toHaveAttribute('role', 'slider');
    await expect(wheel).toHaveAttribute('aria-valuetext', /13:50.*Rahu kalam/);
    await expect(page.getByTestId('sky')).toHaveAttribute('data-tone', 'light');
  });

  test('drag to 12:10 shows Abhijit, At label, Back to now; no text gets selected', async ({ page }) => {
    const [x0, y0] = await wheelPoint(page, 13 * 60 + 50);
    const [x1, y1] = await wheelPoint(page, 12 * 60 + 10);
    await page.mouse.move(x0, y0); await page.mouse.down();
    await page.mouse.move(x1, y1, { steps: 12 }); await page.mouse.up();
    await expect(page.getByTestId('day-wheel-label')).toHaveText('At');
    await expect(page.getByTestId('day-wheel-clock')).toHaveText(/12:(09|10|11)/);
    await expect(page.getByTestId('day-wheel-status')).toHaveText('Abhijit muhurtham');
    expect(await page.evaluate(() => window.getSelection()?.toString() ?? '')).toBe('');
    await page.getByTestId('back-to-now').click();
    await expect(page.getByTestId('day-wheel-label')).toHaveText('Now');
    await expect(page.getByTestId('day-wheel-clock')).toHaveText('13:50');
    await expect(page.getByTestId('back-to-now')).toHaveCount(0);
  });

  test('keyboard: Home is sunrise (Yamagandam), arrows move 5 min, Escape returns to now', async ({ page }) => {
    await page.getByTestId('day-wheel').focus();
    await page.keyboard.press('Home');
    await expect(page.getByTestId('day-wheel-clock')).toHaveText('06:39');
    await expect(page.getByTestId('day-wheel-status')).toHaveText('Yamagandam');
    await page.keyboard.press('ArrowRight');
    await expect(page.getByTestId('day-wheel-clock')).toHaveText('06:44');
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('day-wheel-clock')).toHaveText('13:50');
  });

  test('anga tiles follow t: nakshatra flips from Purva Bhadra to Uttara Bhadra at 15:30', async ({ page }) => {
    const nak = page.locator('[data-testid="anga-tile"][data-anga="nakshatra"]');
    await expect(nak).toContainText('Purva Bhadra');
    await page.getByTestId('day-wheel').focus();
    for (let i = 0; i < 2; i++) await page.keyboard.press('PageUp'); // +120 min -> 15:50
    await expect(nak).toContainText('Uttara Bhadra');
    await expect(page.locator('[data-testid="anga-tile"]')).toHaveCount(4);
  });

  test('timeline: current row marked, tapping Gulika jumps the wheel to 09:26', async ({ page }) => {
    // The timeline reads now from the first ready frame, also while the sun sweeps up in the intro.
    await expect(page.getByTestId('day-wheel-clock')).toHaveText('13:50');
    await expect(page.locator('[data-testid="timeline-row"][data-current="true"]')).toContainText('Rahu kalam');
    await page.locator('[data-testid="timeline-row"]').filter({ hasText: 'Gulika' }).click();
    await expect(page.getByTestId('day-wheel-clock')).toHaveText('09:26');
    await expect(page.getByTestId('day-wheel-status')).toHaveText('Gulika kalam');
  });

  test('timeline: every row containing t is tagged; the tapped period names the pill', async ({ page }) => {
    await expect(page.getByTestId('day-wheel-clock')).toHaveText('13:50');
    // Durmuhurtham (10:21) runs inside Gulika kalam (09:25 – 10:48): both rows are current, the pill names the tap.
    await page.locator('[data-testid="timeline-row"]').filter({ hasText: 'Durmuhurtham' }).first().click();
    await expect(page.getByTestId('day-wheel-status')).toHaveText('Durmuhurtham');
    const current = page.locator('[data-testid="timeline-row"][data-current="true"]');
    await expect(current).toHaveCount(2);
    await expect(current.filter({ hasText: 'Gulika' })).toHaveCount(1);
    await expect(current.filter({ hasText: 'Durmuhurtham' })).toHaveCount(1);
  });

  test('timeline: marks are never tagged; Home at sunrise tags Yamagandam only', async ({ page }) => {
    await expect(page.getByTestId('day-wheel-clock')).toHaveText('13:50');
    await page.getByTestId('day-wheel').focus();
    await page.keyboard.press('Home');
    await expect(page.getByTestId('day-wheel-clock')).toHaveText('06:39');
    const current = page.locator('[data-testid="timeline-row"][data-current="true"]');
    await expect(current).toHaveCount(1);
    await expect(current).toContainText('Yamagandam');
  });

  test('dark theme: text on a day sky stays dark ink', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.reload();
    await wheelReady(page); // not the clock text: the pending wheel shows 13:50 before the panchangam exists
    await expect(page.getByTestId('day-wheel-clock')).toHaveText('13:50');
    await expect(page.getByTestId('sky')).toHaveAttribute('data-tone', 'light');
    for (const id of ['day-wheel-clock', 'day-wheel-label', 'day-wheel-sub']) await expect(page.getByTestId(id)).toHaveCSS('color', 'rgb(43, 29, 20)');
    await page.mouse.wheel(0, 600);
    await expect(page.getByTestId('mini-header')).toBeVisible();
    await expect(page.getByTestId('mini-header')).toHaveCSS('color', 'rgb(43, 29, 20)');
  });

  test('night: at 02:00 the sky is dark and Varjyam shows', async ({ page }) => {
    await page.clock.setFixedTime(at('02:00', '2026-12-18'));
    await page.reload();
    await wheelReady(page);
    await expect(page.getByTestId('day-wheel-clock')).toHaveText('02:00');
    await expect(page.getByTestId('day-wheel-status')).toHaveText('Varjyam');
    await expect(page.getByTestId('sky')).toHaveAttribute('data-tone', 'dark');
  });

  test('warm load: the clock and label stay on now through the intro while the sun sweeps up from sunrise', async ({ page }) => {
    await page.addInitScript(() => {
      const seen = { clock: [] as string[], label: [] as string[], bead: [] as string[] };
      (window as unknown as { __seen: typeof seen }).__seen = seen;
      const push = (list: string[], v: string | null | undefined) => { if (v && list[list.length - 1] !== v) list.push(v); };
      new MutationObserver(() => {
        push(seen.clock, document.querySelector('[data-testid="day-wheel-clock"]')?.textContent);
        push(seen.label, document.querySelector('[data-testid="day-wheel-label"]')?.textContent);
        push(seen.bead, document.querySelector('[data-testid="day-wheel"] svg g[transform^="translate"]')?.getAttribute('transform'));
      }).observe(document, { subtree: true, childList: true, characterData: true, attributes: true });
    });
    await page.reload();
    await wheelReady(page, { intro: true });
    const seen = await page.evaluate(() => (window as unknown as { __seen: { clock: string[]; label: string[]; bead: string[] } }).__seen);
    expect(seen.clock).toEqual(['13:50']);
    expect(seen.label).not.toContain('At');
    expect(seen.bead.length).toBeGreaterThan(5); // the sun still sweeps (not under Reduce Motion)
  });

  test('scroll shows the mini header after 330 px', async ({ page }) => {
    await expect(page.getByTestId('mini-header')).toBeHidden();
    await page.mouse.wheel(0, 600);
    await expect(page.getByTestId('mini-header')).toBeVisible();
    await expect(page.getByTestId('mini-header')).toContainText('13:50');
  });
});

test.describe('Reduce Motion', () => {
  test.use({ reducedMotion: 'reduce' });
  test('Today lands on now with nothing animating', async ({ page }) => {
    await page.clock.install({ time: at('13:50') });
    await english(page);
    await page.goto('./#/today');
    await wheelReady(page);
    await expect(page.getByTestId('day-wheel')).not.toHaveAttribute('data-intro', /.*/); // no intro at all
    await expect(page.getByTestId('day-wheel-clock')).toHaveText('13:50');
    const running = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length);
    expect(running).toBe(0);
  });
});

test.describe('People screens', () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.install({ time: at('13:50') });
    await english(page);
    await addPerson(page, 'Meghana', '1996-03-25', '05:42', ['Vijay', 'Vijayawada'], 'Me', 'Female');
    await addPerson(page, 'Kiran', '1993-08-16', '10:15', ['Hyder', 'Hyderabad'], 'Spouse', 'Male');
  });

  test('Reveal: four fact tiles for Meghana (Vrishabha, Rohini 3, Meena, Magha)', async ({ page }) => {
    await page.goto('./#/family');
    await page.getByRole('link', { name: /Meghana/ }).click();
    const tiles = page.getByTestId('fact-tile');
    await expect(tiles).toHaveCount(4, { timeout: 15_000 });
    await expect(page.locator('[data-testid="fact-tile"][data-fact="rasi"]')).toContainText('Vrishabha');
    await expect(page.locator('[data-testid="fact-tile"][data-fact="nakshatra"]')).toContainText(/Rohini.*3/);
    await expect(page.locator('[data-testid="fact-tile"][data-fact="lagna"]')).toContainText('Meena');
    await expect(page.locator('[data-testid="fact-tile"][data-fact="nama"]')).toContainText('Magha');
    expect(page.url()).not.toMatch(/1996|05:42|Vijayawada/);
  });

  test('Wishes: five living cards, the marriage card links to matching', async ({ page }) => {
    await page.goto('./#/wishes');
    await expect(page.getByTestId('wish-card')).toHaveCount(5);
    await page.locator('[data-testid="wish-card"][data-wish="marriage"]').click();
    await expect(page).toHaveURL(/#\/wishes\/marriage/);
  });

  test('Marriage: lotus of 8 petals totals 26; tapping Nadi selects it; tapping again clears', async ({ page }) => {
    await page.goto('./#/wishes');
    await page.getByRole('link', { name: /Marriage matching/ }).click();
    await page.getByRole('button', { name: 'See the match' }).click();
    await expect(page.getByTestId('guna-score')).toHaveText('26', { timeout: 15_000 });
    const petals = page.getByTestId('koota-petal');
    await expect(petals).toHaveCount(8);
    const pts = await petals.evaluateAll((els) => els.map((e) => Number(e.getAttribute('data-points'))));
    expect(pts.reduce((a, b) => a + b, 0)).toBe(26);
    const nadi = page.locator('[data-testid="koota-petal"][data-koota="nadi"]');
    await nadi.click();
    await expect(nadi).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('match-detail')).toContainText('8/8');
    await nadi.click();
    await expect(nadi).toHaveAttribute('aria-pressed', 'false');
    await expect(page.getByTestId('match-detail')).toContainText('26/36');
    await expect(page.getByTestId('dosha')).toHaveCount(3);
    await expect(page.getByText(/does not promise outcomes/)).toBeVisible();
  });

  test.describe('Marriage under Reduce Motion', () => {
    test.use({ reducedMotion: 'reduce' });
    test('the lotus lands on 26 at once, nothing animates and no petals fall', async ({ page }) => {
      await page.goto('./#/wishes/marriage');
      await page.getByRole('button', { name: 'See the match' }).click();
      await expect(page.getByTestId('guna-score')).toHaveText('26', { timeout: 15_000 });
      const running = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length);
      expect(running).toBe(0);
    });
  });

  test('Muhurtham: diya calendar, Dhanurmasam hatch, 11 Feb 12:08-12:53, Add to calendar', async ({ page }) => {
    await page.goto('./#/wishes');
    await page.getByRole('link', { name: /Muhurtham/ }).click();
    await page.getByRole('button', { name: 'Find dates' }).click();
    await expect(page.getByTestId('mh-day').first()).toBeVisible({ timeout: 15_000 });
    // Best badge sits on the top-ranked date.
    const top = await page.getByTestId('mh-ranked-row').first().getAttribute('data-date');
    await expect(page.locator(`[data-testid="mh-day"][data-best="true"]`)).toHaveAttribute('data-date', top!);
    // Move to February 2027 and pick 11 Feb.
    while (!(await page.locator('[data-testid="mh-day"][data-date="2027-02-11"]').count())) await page.getByRole('button', { name: 'Next month' }).click();
    const feb11 = page.locator('[data-testid="mh-day"][data-date="2027-02-11"]');
    await expect(feb11).toHaveAttribute('data-lit', 'true');
    await feb11.click();
    await expect(page.getByTestId('mh-detail')).toContainText('12:08');
    await expect(page.getByTestId('mh-detail')).toContainText('12:53');
    const [dl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('add-to-calendar').click()]);
    const ics = await readFile((await dl.path())!, 'utf8');
    expect(ics).toContain('BEGIN:VEVENT');
    expect(ics).not.toMatch(/Meghana|Kiran|1996|1993|05:42|10:15|Vijayawada/);
    await expect(page.getByTestId('add-to-calendar')).toHaveText(/Added to calendar/);
    // Dhanurmasam: 1-13 Jan 2027 hatched as a whole-period exclusion.
    while (!(await page.locator('[data-testid="mh-day"][data-date="2027-01-05"]').count())) await page.getByRole('button', { name: 'Previous month' }).click();
    await expect(page.locator('[data-testid="mh-day"][data-date="2027-01-05"]')).toHaveAttribute('data-excluded', 'mh.x.kharmas');
    // A window after midnight stays on its panchangam day (Thu 14 Jan) but names the date it falls on (Fri 15 Jan),
    // in the cell's label, the ranked row and the card; the .ics starts on 15 Jan 02:13 IST.
    const jan14 = page.locator('[data-testid="mh-day"][data-date="2027-01-14"]');
    await expect(jan14).toHaveAttribute('aria-label', /before dawn, Fri 15 Jan/);
    await expect(page.locator('[data-testid="mh-ranked-row"][data-date="2027-01-14"]')).toContainText('02:13 – 06:49 · before dawn, Fri 15 Jan');
    await jan14.click();
    await expect(page.getByTestId('mh-detail')).toContainText('before dawn, Fri 15 Jan');
    const [dl2] = await Promise.all([page.waitForEvent('download'), page.getByTestId('add-to-calendar').click()]);
    expect(await readFile((await dl2.path())!, 'utf8')).toContain('DTSTART:20270114T204300Z');
  });
});

test.describe('Welcome', () => {
  test('first run shows the muggu and two language buttons; choosing one opens Today and is remembered', async ({ page }) => {
    await page.clock.install({ time: at('13:50') });
    await page.goto('./');
    await expect(page.getByTestId('welcome')).toBeVisible();
    await page.getByRole('button', { name: 'English' }).click();
    await expect(page.getByTestId('day-wheel')).toBeVisible({ timeout: 15_000 });
    await page.reload();
    await expect(page.getByTestId('welcome')).toHaveCount(0);
  });
});

test.describe('Layout at 360 px', () => {
  test.use({ viewport: { width: 360, height: 780 } });
  for (const lang of ['English', 'తెలుగు']) {
    test(`Today has no horizontal overflow (${lang})`, async ({ page }) => {
      await page.clock.install({ time: at('13:50') });
      await page.goto('./');
      const welcome = page.getByTestId('welcome');
      await expect(welcome.or(page.getByRole('radio', { name: lang }))).toBeVisible(); // the app mounts once settings are read
      if (await welcome.isVisible()) await page.getByRole('button', { name: lang }).click();
      await page.goto('./#/today');
      await expect(page.getByTestId('day-wheel')).toBeVisible({ timeout: 15_000 });
      await noHorizontalOverflow(page);
    });
  }
});
