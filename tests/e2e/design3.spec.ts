// Design 3.0 acceptance tests, in the style of design2.spec.ts.
// The test ids are the contract in design/handoff-3/README.md; keep them stable.
// Values are engine output for Hyderabad on Thu 24 Dec 2026 and the three sample people of the boards.
import { expect, test, type Page } from '@playwright/test';
import { askInput, chooseLanguage, openApp, storedSettings } from './support/start';

/** These people in place of the household. */
async function keep(page: Page, people: object[]) {
  await page.evaluate((list) => new Promise<void>((resolve) => {
    const open = indexedDB.open('keyval-store');
    open.onsuccess = () => { const tx = open.result.transaction('keyval', 'readwrite'); tx.objectStore('keyval').put(list, 'profiles'); tx.oncomplete = () => { open.result.close(); resolve(); }; };
  }), people);
  await page.reload();
}

const at = (hhmm: string, date = '2026-12-24') => new Date(`${date}T${hhmm}:00+05:30`);
const MEGHANA = { name: 'Meghana', date: '25031996', time: '0542', town: 'Vijayaw', pick: /Vijayawada/ };
const PRIVATE = /Meghana|Kiran|1996|1993|05:42|0542|Vijayawada/i;

/** Everything that leaves the page: routes, requests and log lines. */
function watch(page: Page) {
  const seen: string[] = [];
  page.on('framenavigated', (f) => seen.push(f.url()));
  page.on('request', (r) => seen.push(r.url()));
  page.on('console', (m) => seen.push(m.text()));
  return seen;
}
/** The three sample people, put in IndexedDB as the app keeps them. Place ids: see public/data/cities.json. */
async function household(page: Page, only?: 'Amma') {
  await openApp(page, 'English');
  await page.evaluate((keep) => new Promise<void>((resolve, reject) => {
    const people = [
      { id: 'm', name: 'Meghana', relation: 'self', gender: 'f', birth: { date: '1996-03-25', time: '05:42', timeKnown: true, placeId: '1253184' }, derived: { rasi: 2, nakshatra: 4, pada: 3 }, createdAt: 1 },
      { id: 'k', name: 'Kiran', relation: 'spouse', gender: 'm', birth: { date: '1993-08-16', time: '10:15', timeKnown: true, placeId: '1269843' }, derived: { rasi: 4, nakshatra: 8, pada: 2 }, createdAt: 2 },
      { id: 'a', name: 'Amma', relation: 'parent', gender: 'f', birth: { date: '1968-11-02', timeKnown: false, placeId: '1270668' }, derived: { rasi: 12, nakshatra: 26 }, createdAt: 3 },
    ].filter((p) => !keep || p.name === keep);
    const open = indexedDB.open('keyval-store');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const tx = open.result.transaction('keyval', 'readwrite'); const st = tx.objectStore('keyval');
      st.put(people, 'profiles'); st.put(people[0]!.id, 'activeProfileId');
      tx.oncomplete = () => { open.result.close(); resolve(); };
      tx.onerror = () => reject(tx.error);
    };
  }), only);
  await page.goto('about:blank');
  await page.goto('./#/today');
  await expect(page.getByTestId('person-title')).toBeVisible({ timeout: 15_000 });
}
async function firstRun(page: Page, town = 'Hyderabad') {
  await chooseLanguage(page, 'English');
  await page.getByTestId('town-option').filter({ hasText: town }).click();
  await page.getByTestId('town-go').click();
  await expect(page.getByTestId('day-wheel')).toBeVisible({ timeout: 15_000 });
}
async function skySteps(page: Page, p = MEGHANA) {
  await page.getByRole('button', { name: 'Me', exact: true }).click();
  await page.getByRole('button', { name: 'Female', exact: true }).click();
  await page.getByTestId('ask-next').click();
  await askInput(page).fill(p.name);
  await page.getByTestId('ask-next').click();
  await expect(page.getByLabel('Day', { exact: true })).toBeFocused(); // ready to type, with no tap
  await page.keyboard.type(p.date);
  await page.getByTestId('ask-next').click();
  await expect(page.getByLabel('Hour', { exact: true })).toBeFocused();
  await page.keyboard.type(p.time);
  await page.getByTestId('ask-next').click();
  await askInput(page).fill(p.town);
  await page.getByRole('option', { name: p.pick }).first().click();
  await page.getByTestId('ask-finish').click();
  await expect(page.getByTestId('reveal-exit')).toBeVisible({ timeout: 15_000 });
}

test.describe('Wave A · first run', () => {
  test('Today for the reader’s own town, two taps after Welcome', async ({ page }) => {
    await page.clock.install({ time: at('13:13') });
    await chooseLanguage(page, 'English');
    await expect(page.getByTestId('town-chips')).toBeVisible();
    expect((await storedSettings(page))?.homePlaceId).toBeFalsy(); // nothing is saved until a town is tapped
    await page.getByTestId('town-option').filter({ hasText: 'Vijayawada' }).click();
    await expect(page.getByTestId('sky-reply')).toContainText('06:32');
    await page.getByTestId('town-go').click();
    await expect(page.getByTestId('town-chip')).toContainText('Vijayawada');
  });
  test.describe('abroad', () => {
    test.use({ timezoneId: 'America/Chicago' });
    test('the guess is not Hyderabad, and says it is a guess', async ({ page }) => {
      await chooseLanguage(page, 'English');
      await expect(page.getByTestId('town-guess')).toContainText('Chicago');
      await expect(page.getByTestId('town-guess')).not.toContainText('Hyderabad');
    });
  });
  test('no location permission is asked for', async ({ page }) => {
    await page.addInitScript(() => { const g = navigator.geolocation; (window as unknown as { asked: number }).asked = 0; for (const k of ['getCurrentPosition', 'watchPosition'] as const) g[k] = (() => { (window as unknown as { asked: number }).asked++; }) as never; });
    await firstRun(page);
    expect(await page.evaluate(() => (window as unknown as { asked: number }).asked)).toBe(0);
  });
});

test.describe('Wave A · the sky asks', () => {
  test.beforeEach(async ({ page }) => { await page.clock.install({ time: at('13:13') }); await firstRun(page); await page.getByTestId('invite-go').click(); });

  test('one question a step; skip on every step; no birthplace filled in', async ({ page }) => {
    // In their order, each waiting for its own field: a step change is asynchronous.
    const typed = async (label: string, keys: string) => { await expect(page.getByLabel(label, { exact: true })).toBeFocused(); await page.keyboard.type(keys); };
    for (const answer of [
      () => page.getByRole('button', { name: 'Me', exact: true }).click(),
      () => askInput(page).fill('Meghana'),
      () => typed('Day', MEGHANA.date),
      () => typed('Hour', MEGHANA.time),
    ]) {
      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
      await expect(page.getByTestId('ask-skip')).toBeVisible();
      await answer();
      await page.getByTestId('ask-next').click();
    }
    await expect(askInput(page)).toHaveValue('');
    await expect(page.getByTestId('ask-skip')).toBeVisible();
  });
  test('the next button is live from the first frame, while the face is still being drawn', async ({ page }) => {
    await page.getByRole('button', { name: 'Mother', exact: true }).click();
    await page.getByTestId('ask-next').click({ timeout: 300 });
    await expect(askInput(page)).toBeVisible();
  });
  test('the name star, the moon and the sunrise answer within 700 ms', async ({ page }) => {
    await page.getByRole('button', { name: 'Me', exact: true }).click(); await page.getByTestId('ask-next').click();
    await askInput(page).fill('M');
    await expect(page.getByTestId('sky-reply')).toContainText('Magha', { timeout: 700 });
    await page.getByTestId('ask-next').click();
    await expect(page.getByLabel('Day')).toBeFocused();
    await page.keyboard.type(MEGHANA.date);
    await expect(page.getByTestId('sky-reply')).toContainText('Monday', { timeout: 700 });
    await expect(page.getByTestId('sky-reply')).toContainText('Shashthi');
  });
  test('2 November 1968 is eight key presses; a pasted date works; an error leaves by itself', async ({ page }) => {
    await page.getByRole('button', { name: 'Mother' }).click(); await page.getByTestId('ask-next').click();
    await askInput(page).fill('Amma'); await page.getByTestId('ask-next').click();
    await expect(page.getByLabel('Day')).toBeFocused();
    for (const k of '02111968') await page.keyboard.press(k);
    await expect(page.getByLabel('Year')).toHaveValue('1968');
    await expect(page.getByTestId('ask-next')).toBeEnabled();
    await page.getByLabel('Day').fill('31'); // 31 November
    await expect(page.getByTestId('ask-fix')).toBeVisible();
    await page.getByTestId('ask-fix').click();
    await expect(page.getByTestId('ask-fix')).toHaveCount(0);
    await page.getByLabel('Day').evaluate((el) => { const d = new DataTransfer(); d.setData('text', '2 Nov 1968'); el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })); });
    await expect(page.getByLabel('Month')).toHaveValue('11');
  });
  test('field and main button stay in the top 55% at 360 by 640 with larger text, on every step', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await page.goto('./#/today');
    await page.getByRole('button', { name: 'Larger text' }).click();
    await page.getByTestId('invite-go').click();
    const next = page.getByTestId('ask-next');
    const above = async (step: string) => { for (const id of ['ask-field', 'ask-next']) { const b = (await page.getByTestId(id).boundingBox())!; expect(Math.round(b.y + b.height), `${step}: ${id}`).toBeLessThanOrEqual(352); } };
    await page.getByRole('button', { name: 'Mother', exact: true }).click(); await above('who'); await next.click();
    await askInput(page).fill('Amma'); await above('name'); await next.click();
    await expect(page.getByLabel('Day')).toBeFocused(); await page.keyboard.type('02111968'); await above('date'); await next.click();
    await expect(page.getByLabel('Hour')).toBeFocused(); await page.keyboard.type('0415'); await above('time'); await next.click();
    await expect(askInput(page)).toBeFocused();
    const b = (await page.getByTestId('ask-field').boundingBox())!; expect(b.y + b.height).toBeLessThanOrEqual(352); // the towns open where the button was
  });
  test('five answers reach Reveal, whose main way out goes to that person’s day', async ({ page }) => {
    const seen = watch(page);
    // Chromium offers installing on its own terms; the app only listens for the offer.
    await page.evaluate(() => { const e = new Event('beforeinstallprompt', { cancelable: true }); Object.assign(e, { prompt: async () => undefined, userChoice: Promise.resolve({ outcome: 'dismissed' }) }); window.dispatchEvent(e); });
    await skySteps(page);
    await expect(page.getByTestId('sky-star')).toContainText('Rohini');
    await expect(page.getByTestId('install-offer')).toBeVisible();
    await page.getByTestId('reveal-exit').click();
    await expect(page.getByTestId('person-title')).toContainText('Meghana');
    expect(seen.filter((s) => PRIVATE.test(s))).toEqual([]);
  });
  test('saved with just the name, then used in a names-only match', async ({ page }) => {
    await page.getByRole('button', { name: 'Me', exact: true }).click(); await page.getByTestId('ask-next').click();
    await askInput(page).fill('Meghana'); await page.getByTestId('ask-save-name').click();
    await expect(page.getByTestId('add-birth')).toBeVisible();
    await page.getByTestId('exit-match').click();
    await expect(page.getByTestId('orb-bride')).toContainText('Meghana');
  });
  test('the question to an elder carries no name, date or place', async ({ page }) => {
    await page.addInitScript(() => { navigator.share = async (d) => { (window as unknown as { sent: string }).sent = JSON.stringify(d); }; });
    await page.reload(); // so the stub is in place; answers are kept in memory only, so the steps start again
    await page.goto('./#/family/new');
    await page.getByRole('button', { name: 'Mother', exact: true }).click(); await page.getByTestId('ask-next').click();
    await askInput(page).fill('Meghana'); await page.getByTestId('ask-next').click();
    await expect(page.getByLabel('Day', { exact: true })).toBeFocused();
    await page.keyboard.type(MEGHANA.date); await page.getByTestId('ask-next').click();
    await page.getByTestId('ask-elder').click(); await page.getByTestId('elder-send').click();
    await expect.poll(() => page.evaluate(() => (window as unknown as { sent?: string }).sent)).toBeTruthy();
    expect(await page.evaluate(() => (window as unknown as { sent: string }).sent)).not.toMatch(PRIVATE);
  });
});

test.describe('Wave A · back to the task', () => {
  test.beforeEach(async ({ page }) => { await page.clock.install({ time: at('13:13') }); await firstRun(page); await page.getByTestId('invite-go').click(); await skySteps(page); });
  const quick = async (page: Page) => {
    await page.getByTestId('quick-name').fill('Kiran');
    await page.getByLabel('Day', { exact: true }).fill('16'); await page.getByLabel('Month', { exact: true }).fill('08'); await page.getByLabel('Year', { exact: true }).fill('1993');
    await page.getByTestId('quick-add').click();
  };
  test('a person added from marriage returns there, filled in', async ({ page }) => {
    const seen = watch(page);
    await page.goto('./#/wishes/marriage');
    await expect(page.getByTestId('orb-bride')).toContainText('Meghana');
    await page.getByTestId('orb-groom').getByRole('button').click();
    await expect(page.getByTestId('quick-name')).toBeFocused();
    await quick(page);
    await expect(page.getByTestId('orb-groom')).toContainText('Punarvasu / Pushya'); // no time: both stars of that day
    await expect(page.getByTestId('orb-bride')).toContainText('Rohini · 3'); // the task stays in sight
    // The time is one tap away, on the same person.
    await page.getByTestId('quick-add-time').click();
    await expect(page.getByLabel('Hour', { exact: true })).toBeFocused();
    await page.keyboard.type('1015');
    await page.getByTestId('quick-add').click();
    await expect(page.getByTestId('orb-groom')).toContainText('Pushya · 2');
    await page.getByTestId('quick-back').click();
    await expect(page).toHaveURL(/wishes\/marriage$/);
    await page.getByTestId('match-cta').click();
    await expect(page.getByTestId('guna-score')).toHaveText('26', { timeout: 15_000 });
    expect(seen.filter((x) => PRIVATE.test(x))).toEqual([]);
    await page.goto('./#/family');
    await expect(page.getByTestId('person-row')).toHaveCount(2);
  });
  test('a person added from Today returns there', async ({ page }) => {
    await page.goto('./#/today');
    await page.getByTestId('family-dots').getByRole('link', { name: 'Add a person' }).click();
    await page.getByRole('button', { name: 'Spouse', exact: true }).click(); await page.getByTestId('ask-next').click();
    await askInput(page).fill('Kiran'); await page.getByTestId('ask-save-name').click();
    await page.getByTestId('reveal-exit').click();
    await expect(page.getByTestId('person-title')).toContainText('Kiran');
  });
  test('a person added from muhurtham returns there, filled in', async ({ page }) => {
    await page.goto('./#/wishes/muhurtham');
    await page.getByTestId('mh-add').click();
    await quick(page); await page.getByTestId('quick-back').click();
    await expect(page.getByTestId('mh-people')).toContainText('Kiran');
  });
});

test.describe('Everywhere', () => {
  test.use({ reducedMotion: 'reduce' });
  test('Reduce Motion: every asking step lands with nothing running', async ({ page }) => {
    await page.clock.install({ time: at('13:13') }); await firstRun(page); await page.getByTestId('invite-go').click();
    await page.getByRole('button', { name: 'Me', exact: true }).click();
    expect(await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length)).toBe(0);
  });
});

test.describe('Wave B · Home', () => {
  test('the first view: title, family dots and good time sit above the nav; one status before why', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.clock.setFixedTime(at('13:13'));
    await household(page);
    const nav = (await page.getByRole('navigation').boundingBox())!.y;
    for (const id of ['person-title', 'family-dots', 'best-window']) {
      const box = (await page.getByTestId(id).boundingBox())!;
      expect(box.y + box.height).toBeLessThan(nav);
    }
    await expect(page.getByTestId('best-window')).toContainText('17:04');
    await expect(page.getByTestId('best-window')).toContainText('Hyderabad');
    await expect(page.locator('main').getByTestId('verdict-stamp')).toHaveCount(1);
    await expect(page.getByTestId('your-day').getByTestId('verdict-stamp')).toHaveCount(0);
  });

  test('bands keep their order', async ({ page }) => {
    await household(page);
    const ids = ['your-day', 'panchangam', 'day-timeline', 'on-your-mind', 'today-footer'];
    const tops = await Promise.all(ids.map(async (id) => (await page.getByTestId(id).boundingBox())!.y));
    expect(tops).toEqual([...tops].sort((a, b) => a - b));
  });

  // Before sunrise the page still shows Thursday, but by the clock Friday has begun, so it is "next" with its date.
  for (const [time, date, when, text] of [['17:20', '2026-12-24', 'now', '17:04'], ['22:15', '2026-12-24', 'tomorrow', 'Friday, 25 December'], ['04:20', '2026-12-25', 'next', 'Friday, 25 December']] as const) {
    test(`good time at ${time} is ${when}, and the page is still Thursday 24`, async ({ page }) => {
      await page.clock.setFixedTime(at(time, date));
      await household(page);
      await expect(page.getByTestId('best-window')).toHaveAttribute('data-when', when);
      await expect(page.getByTestId('best-window')).toContainText(text);
      await expect(page.getByTestId('date-block')).toContainText('24');
    });
  }

  test('one tap switches the person; the good time does not change', async ({ page }) => {
    await household(page);
    const before = await page.getByTestId('best-window').innerText();
    await page.getByTestId('family-dots').getByRole('link', { name: /Kiran/ }).click();
    await expect(page.getByTestId('person-title')).toContainText('Kiran');
    expect(await page.getByTestId('best-window').innerText()).toBe(before);
  });

  test('marks tell the truth and why holds only the person', async ({ page }) => {
    await page.clock.setFixedTime(at('13:13'));
    await household(page);
    const dots = page.getByTestId('family-dots');
    await expect(dots.getByRole('link', { name: 'Meghana, Go gently' })).toBeVisible();
    await expect(dots.getByRole('link', { name: 'Kiran, Mixed' })).toBeVisible();
    await page.getByTestId('why').click();
    await expect(page.getByTestId('why-lines')).not.toContainText(/Avoid|Rahu/);
    await expect(page.getByTestId('why-lines')).toContainText('01:47 night');
  });

  test('nothing kept, no band; a muhurtham kept by hand counts the days and can be taken off', async ({ page }) => {
    await page.clock.setFixedTime(at('13:13'));
    await household(page);
    await expect(page.getByTestId('kept')).toHaveCount(0);
    await page.goto('./#/wishes/muhurtham?date=2027-02-11');
    await page.getByTestId('keep-switch').click();
    await page.getByRole('link', { name: 'Today' }).click();
    await expect(page.getByTestId('kept-card')).toContainText('49');
    await page.getByTestId('kept-card').click();
    await expect(page).toHaveURL(/muhurtham\/2027-02-11/);
    await page.getByTestId('keep-switch').click();
    await page.getByRole('link', { name: 'Today' }).click();
    await expect(page.getByTestId('kept')).toHaveCount(0);
  });

  test('three kept: two cards, all in a sheet over the nav, one taken off and brought back, still there after a reload', async ({ page }) => {
    await page.clock.setFixedTime(at('13:13'));
    await household(page);
    await page.evaluate(() => new Promise<void>((resolve, reject) => {
      const kept = [
        { kind: 'shani', id: 'shani|a', personId: 'a', rasi: 12, date: '2030-04-17', seen: true },
        { kind: 'guru-balam', id: 'guru-balam|m', personId: 'm', rasi: 2, date: '2027-11-26', seen: true },
        { kind: 'muhurtham', id: 'x', base: 'muhurtham', event: 'vivaham', date: '2027-02-11', start: { date: '2027-02-11', time: '12:08:00' }, end: { date: '2027-02-11', time: '12:53:00' }, placeId: '1269843', peopleIds: ['m', 'k'], seen: true },
      ];
      const open = indexedDB.open('keyval-store');
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const tx = open.result.transaction('keyval', 'readwrite');
        tx.objectStore('keyval').put(kept, 'kept');
        tx.oncomplete = () => { open.result.close(); resolve(); };
      };
    }));
    await page.reload();
    await expect(page.getByTestId('kept-card')).toHaveCount(2);
    await expect(page.getByTestId('kept')).not.toContainText('Shani'); // soonest first; Elinati Shani last and never counted
    await page.getByTestId('kept-all').click();
    const sheet = page.getByTestId('kept-sheet'), rows = sheet.getByTestId('kept-row');
    await expect(rows).toHaveCount(3);
    await expect(rows.last()).toContainText('Elinati Shani');
    await expect(rows.last()).not.toContainText('days');
    // The sheet lies over the bottom nav, so its last row can be reached.
    await expect.poll(() => page.evaluate(() => {
      const n = document.querySelector('nav')!.getBoundingClientRect();
      return !!document.elementFromPoint(n.x + n.width / 2, n.y + n.height / 2)?.closest('[data-testid="kept-sheet"]');
    })).toBe(true); // once it has risen
    await rows.nth(1).getByTestId('unkeep').click();
    await expect(rows).toHaveCount(2);
    await page.getByTestId('kept-undo').getByRole('button').click();
    await expect(rows).toHaveCount(3);
    await rows.last().getByTestId('unkeep').click();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('kept-all')).toHaveCount(0);
    await page.reload();
    await expect(page.getByTestId('kept-card')).toHaveCount(2);
  });

  test('the town changes in a sheet on Today, and the last towns are offered first', async ({ page }) => {
    await page.clock.setFixedTime(at('13:13'));
    await household(page);
    const chip = page.getByTestId('town-chip');
    await chip.click();
    await page.getByTestId('town-sheet').getByRole('button', { name: /Vijayawada/ }).click();
    await expect(page.getByTestId('town-sheet')).toHaveCount(0);
    await expect(chip).toHaveText('Vijayawada');
    await expect(page.getByTestId('best-window')).toContainText('Vijayawada');
    await chip.click();
    await expect(page.getByTestId('town-sheet').getByRole('button', { name: /Hyderabad/ })).toBeVisible();
    await expect(page).not.toHaveURL(/Vijayawada|Hyderabad/i);
  });

  test('offline says so beside the town and takes nothing away', async ({ page, context }) => {
    await page.clock.setFixedTime(at('13:13'));
    await household(page);
    await expect(page.getByTestId('calm-line')).toBeVisible();
    await expect(page.getByTestId('offline-note')).toHaveCount(0);
    await context.setOffline(true);
    await expect(page.getByTestId('offline-note')).toBeVisible();
    await expect(page.getByTestId('best-window')).toContainText('17:04');
  });

  test('Elinati Shani is nowhere on Today for a person who is in it', async ({ page }) => {
    await household(page, 'Amma');
    await expect(page.locator('main')).not.toContainText(/Elinati|Sade ?sati|Shani/i);
  });
});

// These tests check the shape of an answer. The dates are checked against published ones in tests/unit/engine/worry.test.ts;
// no person has confirmed them yet (docs/pending-inputs.md).
test.describe('Wave C · the Ask tab', () => {
  for (const mood of ['Planning', 'On your mind'] as const) {
    test(`${mood} fits 360 × 740 with no scroll`, async ({ page }) => {
      await page.setViewportSize({ width: 360, height: 740 });
      await household(page);
      await page.goto('./#/wishes');
      await page.getByTestId('mood-switch').getByRole('link', { name: mood }).click();
      const nav = (await page.getByRole('navigation').last().boundingBox())!.y;
      const last = (await page.getByTestId(mood === 'Planning' ? 'plan-card' : 'mind-card').last().boundingBox())!;
      expect(last.y + last.height).toBeLessThan(nav);
      expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBeLessThanOrEqual(0);
    });
  }

  test('a worry card asks and never answers, for whoever is chosen', async ({ page }) => {
    await household(page);
    await page.goto('./#/wishes');
    await page.getByTestId('mood-switch').getByRole('link', { name: 'On your mind' }).click();
    await expect(page.getByTestId('mind-card')).toHaveCount(4);
    for (const who of ['Meghana', 'Kiran', 'Amma']) {
      await page.getByTestId('ask-people').getByText(who, { exact: true }).click();
      await expect(page.getByTestId('mind-card').first()).toContainText(who);
      const words = (await page.getByTestId('mind-cards').innerText()).replaceAll('next 90 days', ''); // the span the Job card asks about
      expect(words).not.toMatch(/\d|Good|Mixed|Avoid/);
      await expect(page.getByTestId('mind-cards').locator('[data-status]')).toHaveCount(0);
    }
  });

  test('the dot shows once and never again', async ({ page }) => {
    await household(page);
    await page.goto('./#/wishes');
    await expect(page.getByTestId('mind-dot')).toBeVisible();
    await page.getByTestId('mood-switch').getByRole('link', { name: 'On your mind' }).click();
    await page.goto('about:blank');
    await page.goto('./#/wishes');
    await expect(page.getByTestId('mood-switch')).toBeVisible();
    await expect(page.getByTestId('mind-dot')).toHaveCount(0);
  });

  for (const [route, id] of [['wishes/marriage', 'orb-bride'], ['wishes/muhurtham', 'mh-find'], ['wishes/house', 'h1'], ['wishes/job', 'h1'], ['wishes/income', 'h1'], ['wishes/guru-balam', 'worry-title'], ['wishes/shani', 'worry-title']] as const) {
    test(`#/${route} opens its screen`, async ({ page }) => {
      await household(page);
      await page.goto(`./#/${route}`);
      await expect(id === 'h1' ? page.getByRole('heading', { level: 1 }) : page.getByTestId(id)).toBeVisible({ timeout: 15_000 });
    });
  }
});

test.describe('Wave C · an answer', () => {
  test('the name and the rasi of the person stand whole beside the title, also with larger text', async ({ page }) => {
    await page.clock.setFixedTime(at('13:13'));
    await household(page);
    await page.setViewportSize({ width: 360, height: 780 });
    /** The words on the person's button that reach past the box they are drawn in, and whether the title kept one line. */
    const header = () => page.getByTestId('worry-person').evaluate((chip) => {
      const cut = [...chip.querySelectorAll('span span')].filter((e) => {
        const box = e.parentElement!.getBoundingClientRect(), me = e.getBoundingClientRect();
        return getComputedStyle(e).position !== 'absolute' && (e.scrollWidth > e.clientWidth + 1 || me.right > box.right + 1 || me.bottom > chip.getBoundingClientRect().bottom + 1);
      }).map((e) => e.textContent);
      const title = chip.previousElementSibling!;
      return { cut, words: chip.textContent!.replace(/^.*?: /, ''), lines: Math.round(title.getBoundingClientRect().height / parseFloat(getComputedStyle(title).lineHeight)) };
    });
    for (const larger of [false, true]) {
      await page.goto('./#/wishes');
      if (larger) await page.getByRole('button', { name: 'Larger text' }).click();
      for (const route of ['guru-balam', 'shani']) {
        await page.goto(`./#/wishes/${route}`);
        await expect(page.getByTestId('worry-date').or(page.getByTestId('worry-answer')).first()).toBeVisible({ timeout: 15_000 });
        expect(await header(), `${route}, larger ${larger}`).toEqual({ cut: [], words: 'Meghana · Vrishabha', lines: 1 });
      }
    }
  });
  const REST = ['worry-family', 'why', 'worry-calendar', 'disclaimer'];
  for (const [route, who, BLOCKS] of [
    ['guru-balam', 'Kiran', ['worry-answer', 'road', 'ledger', 'worry-todos', 'care-line', ...REST]],
    ['shani', 'Amma', ['worry-answer', 'road', 'care-line', 'ledger', 'worry-todos', ...REST]],
  ] as const) {
    test(`${route}: seven blocks in order, one current row, the date is the largest text`, async ({ page }) => {
      await page.clock.setFixedTime(at('13:13'));
      await household(page);
      await page.goto(`./#/wishes/${route}`);
      await page.getByTestId('worry-person').click();
      await page.getByRole('option', { name: who }).click();
      await expect(page.getByTestId('worry-date')).toBeVisible({ timeout: 15_000 });
      const tops = await Promise.all(BLOCKS.map(async (id) => (await page.getByTestId(id).boundingBox())!.y));
      expect(tops).toEqual([...tops].sort((a, b) => a - b));
      await expect(page.getByTestId('ledger').locator('[aria-current="true"]')).toHaveCount(1);
      const [date, largest] = await page.evaluate(() => {
        const px = (e: Element) => parseFloat(getComputedStyle(e).fontSize);
        const all = [...document.querySelectorAll('main *')].filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim()));
        return [px(document.querySelector('[data-testid="worry-date"]')!), Math.max(...all.map(px))];
      });
      expect(date).toBe(largest);
      await expect(page).not.toHaveURL(PRIVATE);
      expect(page.url()).not.toMatch(/amma/i);
    });
  }

  test('stamps: good or mixed only, and none for a person who is not in Elinati Shani', async ({ page }) => {
    await page.clock.setFixedTime(at('13:13'));
    await household(page);
    await page.goto('./#/wishes/shani');
    for (const [who, status] of [['Amma', 'mixed'], ['Kiran', null]] as const) {
      await page.getByTestId('worry-person').click();
      await page.getByRole('option', { name: who }).click();
      await expect(page.getByTestId('worry-title')).toContainText(who);
      if (status) await expect(page.getByTestId('verdict-stamp')).toHaveAttribute('data-status', status);
      else await expect(page.getByTestId('verdict-stamp')).toHaveCount(0);
    }
  });

  test('the care line is there without opening anything, and nothing says avoid', async ({ page }) => {
    await household(page, 'Amma');
    await page.goto('./#/wishes/shani');
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.getByTestId('care-line')).toBeVisible({ timeout: 15_000 });
    const care = (await page.getByTestId('care-line').boundingBox())!;
    expect(care.y + care.height).toBeLessThan((await page.locator('nav').boundingBox())!.y);
    await expect(page.locator('main')).not.toContainText(/avoid|danger|harm|bad/i);
  });

  test('nobody saved: a name alone answers in place', async ({ page }) => {
    await firstRun(page);
    await page.goto('./#/wishes/guru-balam');
    await page.getByTestId('worry-name').fill('Shiva');
    await page.getByTestId('worry-go').click();
    await expect(page.getByTestId('worry-date')).toBeVisible();
    await expect(page.getByTestId('approx')).toBeVisible();
    expect(page.url()).not.toMatch(/shiva/i);
  });

  test('a birth time that cannot change the rasi does not make a worry approximate', async ({ page }) => {
    await household(page, 'Amma');
    for (const route of ['guru-balam', 'shani']) {
      await page.goto(`./#/wishes/${route}`);
      await expect(page.getByTestId('worry-answer')).toBeVisible({ timeout: 15_000 });
      await expect(page.getByTestId('approx')).toHaveCount(0);
    }
  });

  test('Elinati Shani: every "until" is the last exit, and the family rows carry no mark', async ({ page }) => {
    await page.clock.setFixedTime(at('13:13'));
    await household(page);
    await page.goto('./#/wishes/shani');
    await page.getByTestId('worry-person').click();
    await page.getByRole('option', { name: 'Amma' }).click();
    const last = await page.getByTestId('ledger').getByRole('listitem').last().innerText();
    const date = (await page.getByTestId('worry-date').innerText()).trim();
    expect(last.trim()).toContain(date);
    await expect(page.getByTestId('worry-family').locator('[data-status]')).toHaveCount(0);
  });

  test('the main button names a wedding only when the reader came from Marriage or Muhurtham', async ({ page }) => {
    await page.clock.setFixedTime(at('13:13'));
    await household(page);
    await page.goto('./#/wishes/guru-balam');
    await page.getByTestId('worry-person').click();
    await page.getByRole('option', { name: 'Kiran' }).click();
    await expect(page.getByTestId('worry-muhurtham')).toHaveText('Find a good date');
    await page.goto('./#/wishes/marriage/result');
    await page.getByTestId('door-guru').last().click();
    await expect(page.getByTestId('worry-muhurtham')).toHaveText('Find a wedding muhurtham');
  });

  test('a birthplace that was skipped makes the answer approximate, and one tap adds it', async ({ page }) => {
    await household(page);
    await keep(page, [{ id: 'm', name: 'Meghana', relation: 'self', birth: { date: '1996-03-25', time: '05:42', timeKnown: true, placeId: '1269843', placeKnown: false }, derived: { rasi: 2, nakshatra: 4, pada: 3 }, createdAt: 1 }]);
    await page.goto('./#/wishes/guru-balam');
    await expect(page.getByTestId('worry-date')).toBeVisible({ timeout: 15_000 });
    await expect(page.getByTestId('approx')).toHaveText('Approximate');
    await expect(page.getByTestId('rasi-switch')).toHaveCount(0);
    await page.getByTestId('worry-place').click();
    await expect(page).toHaveURL(/#\/family\/m\/edit/);
  });

  test('keeping an answer is off until the person turns it on', async ({ page }) => {
    await household(page, 'Amma');
    await page.goto('./#/wishes/shani');
    await expect(page.getByTestId('keep-switch')).toHaveAttribute('aria-checked', 'false');
    await page.getByTestId('keep-switch').click();
    await page.getByRole('link', { name: 'Today' }).click();
    await expect(page.getByTestId('kept-card')).not.toContainText(/days|months|years/);
  });
});

test.describe('Wave C · the long view, the family and the doors', () => {
  test('the road slides by keyboard and comes back to now', async ({ page }) => {
    await household(page, 'Amma');
    await page.goto('./#/wishes/shani');
    await page.getByTestId('road-more').click();
    const handle = page.getByTestId('road-handle');
    const now = await handle.getAttribute('aria-valuetext');
    await expect(page.getByTestId('road-now')).toHaveCount(0);
    await handle.focus();
    for (let i = 0; i < 3; i += 1) await page.keyboard.press('PageDown');
    expect(await handle.getAttribute('aria-valuetext')).not.toBe(now);
    await page.getByTestId('road-now').click();
    expect(await handle.getAttribute('aria-valuetext')).toBe(now);
  });

  test('doors ask about Guru balam and never name Elinati Shani', async ({ page }) => {
    await household(page);
    await page.goto('./#/wishes/marriage/result');
    await expect(page.getByTestId('door-guru')).toHaveCount(2);
    await expect(page.locator('main')).not.toContainText(/Elinati|Sade ?sati/i);
  });

  test('a person added from Muhurtham comes back to the same form, chosen', async ({ page }) => {
    await household(page, 'Amma');
    await page.goto('./#/wishes/muhurtham');
    await page.getByTestId('mh-add').click();
    await page.getByTestId('quick-name').fill('Kiran');
    await page.getByTestId('quick-add').click();
    await expect(page.getByTestId('mh-new')).toContainText('Kiran');
    await expect(page.getByTestId('mh-added-note')).toBeVisible();
    await expect(page.getByTestId('mh-find')).toBeVisible();
  });
});

test.describe('Wave D · Job, Money and Future', () => {
  const SCREENS = [['wishes/job', 'outlook-date'], ['wishes/income', 'inc-numbers'], ['future', 'outlook-date']] as const;
  for (const [route, answer] of SCREENS) {
    test(`#/${route}: the answer is above the fold and the folded page is at most 1,700 px`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.clock.setFixedTime(at('13:13'));
      await household(page);
      await page.goto(`./#/${route}`);
      await expect(page.getByTestId(answer)).toBeVisible({ timeout: 15_000 });
      const box = (await page.getByTestId(answer).boundingBox())!;
      expect(box.y + box.height).toBeLessThan((await page.locator('nav').boundingBox())!.y);
      for (const fold of await page.getByTestId('fold').all()) await expect(fold).toHaveAttribute('aria-expanded', 'false');
      expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(1700);
    });

    test(`#/${route}: Sade sati is not named, with every fold open`, async ({ page }) => {
      await household(page);
      await page.goto(`./#/${route}`);
      await expect(page.getByTestId(answer)).toBeVisible({ timeout: 15_000 });
      for (const fold of await page.getByTestId('fold').all()) await fold.click();
      await expect(page.locator('main')).not.toContainText(/Elinati|Sade ?sati/i);
    });
  }

  test('Job: the days on the sample date, and a worry door that asks and does not answer', async ({ page }) => {
    await page.clock.setFixedTime(at('13:13'));
    await household(page);
    await page.goto('./#/wishes/job');
    await expect(page.getByTestId('outlook-date')).toHaveText('27 December', { timeout: 15_000 });
    await expect(page.getByTestId('outlook-answer')).not.toContainText(/good day/i);
    await expect(page.getByTestId('none-good')).toBeVisible();
    await expect(page.getByTestId('job-joining')).toContainText('11 February');
    await page.locator('[data-fold="transits"]').click();
    await expect(page.getByTestId('door-worry')).toHaveCount(2);
  });

  test('Job: leads with the soonest Good window, and the stamp is that date’s own mark', async ({ page }) => {
    await page.clock.setFixedTime(at('13:13'));
    await household(page, 'Amma');
    await page.goto('./#/wishes/job');
    await expect(page.getByTestId('outlook-date')).toHaveText('8 – 11 February', { timeout: 15_000 });
    await expect(page.getByTestId('verdict-stamp')).toHaveAttribute('data-status', 'good');
    await expect(page.getByTestId('outlook-answer')).toHaveAttribute('data-status', 'mixed');
    await expect(page.getByTestId('none-good')).toHaveCount(0);
    await expect(page.getByTestId('job-windows').getByRole('listitem').first()).toContainText('29 – 30 January');
  });

  test('Future: a good stretch gives the count and does not claim support', async ({ page }) => {
    await page.clock.setFixedTime(at('13:13'));
    await household(page);
    await page.goto('./#/future');
    const good = page.getByTestId('future-chapters').locator('[data-kind="good"]');
    await expect(good).toHaveCount(2, { timeout: 15_000 });
    for (const row of await good.all()) await expect(row).toContainText('2 of 3 transits good');
  });

  test('approximate: said on Job and Future without a birth time, not on Money', async ({ page }) => {
    await household(page, 'Amma');
    for (const [route, n] of [['wishes/job', 1], ['future', 1], ['wishes/income', 0]] as const) {
      await page.goto(`./#/${route}`);
      await expect(page.getByTestId('outlook-answer')).toBeVisible({ timeout: 15_000 });
      await expect(page.getByTestId('approx')).toHaveCount(n);
    }
  });

  test('Money: a year without its table still shows the months and says what is missing', async ({ page }) => {
    await page.clock.setFixedTime(at('10:00', '2027-04-10'));
    await household(page);
    await page.goto('./#/wishes/income');
    await expect(page.getByTestId('outlook-answer')).toContainText('Plavanga', { timeout: 15_000 });
    await expect(page.getByTestId('inc-numbers')).toHaveCount(0);
    await expect(page.getByTestId('month').first()).toBeVisible();
  });

  test('Future: three scales, one row for now, a new mahadasha has its own row', async ({ page }) => {
    await page.clock.setFixedTime(at('13:13'));
    await household(page);
    await page.goto('./#/future');
    const scale = page.getByTestId('future-scale'); const rows = page.getByTestId('future-chapters');
    await expect(scale.getByRole('radio', { name: '10 years' })).toBeChecked({ timeout: 15_000 });
    await expect(rows.locator('[aria-current="true"]')).toHaveCount(1);
    await scale.getByRole('radio', { name: 'Whole life' }).click();
    await expect(rows.locator('[data-kind]')).toHaveCount(9);
    await page.getByRole('button', { name: /Meghana/ }).click();
    await page.getByRole('option', { name: 'Kiran' }).click();
    await scale.getByRole('radio', { name: '10 years' }).click();
    await expect(rows.locator('[data-kind="turn"]')).toHaveCount(1);
  });

  test('Job: with no window in the 90 days it says so and offers Today', async ({ page }) => {
    // None of 102 births tried gives this, so the engine's answer is emptied on its way to the screen.
    await page.addInitScript(() => {
      const add = Worker.prototype.addEventListener;
      Worker.prototype.addEventListener = function (this: Worker, type: string, fn: EventListenerOrEventListenerObject, options?: boolean | AddEventListenerOptions) {
        add.call(this, type, type !== 'message' ? fn : (e: Event) => {
          const value = (e as MessageEvent).data?.value;
          if (value?.windows && value.holdOff) Object.assign(value, { windows: [], joining: [], holdOff: [] });
          (fn as EventListener)(e);
        }, options);
      } as typeof add;
    });
    await page.clock.setFixedTime(at('13:13'));
    await household(page);
    await page.goto('./#/wishes/job');
    await expect(page.getByTestId('outlook-answer')).toContainText('No clear stretch in these days', { timeout: 15_000 });
    await expect(page.getByTestId('outlook-date')).toHaveCount(0);
    await expect(page.getByTestId('job-windows')).toHaveCount(0);
    await expect(page.getByTestId('outlook-calendar')).toHaveCount(0);
    await expect(page.getByTestId('outlook-todos')).not.toContainText(/résumé|joining day/);
    await page.getByTestId('none-today').click();
    await expect(page).toHaveURL(/#\/today$/);
  });

  test('Future: going back returns to the same scale, folds and place on the page', async ({ page }) => {
    await page.clock.setFixedTime(at('13:13'));
    await household(page);
    await page.goto('./#/future');
    await page.getByTestId('future-scale').getByRole('radio', { name: '3 years' }).check({ force: true });
    await page.locator('[data-fold="months"]').click();
    const may = page.getByTestId('future-month').filter({ hasText: 'May' }).first();
    await may.scrollIntoViewIfNeeded();
    const top = (await may.boundingBox())!.y;
    await may.click();
    await expect(page.getByTestId('outlook-date')).toHaveText('May 2027', { timeout: 15_000 });
    // The number of good days is the number marked on the calendar and listed under it.
    const said = Number((await page.getByTestId('outlook-answer').innerText()).match(/(\d+) good days/)![1]);
    await expect(page.getByTestId('month-grid').locator('[data-good]')).toHaveCount(said);
    await expect(page.getByTestId('fd-gooddays').getByRole('listitem')).toHaveCount(said);
    await page.getByTestId('fd-next').click();
    await expect(page.getByTestId('outlook-date')).toHaveText('June 2027', { timeout: 15_000 });
    await page.getByRole('link', { name: 'Back' }).first().click();
    await expect(page).toHaveURL(/#\/future$/);
    await expect(page.getByTestId('future-scale').getByRole('radio', { name: '3 years' })).toBeChecked();
    await expect(page.locator('[data-fold="months"]')).toHaveAttribute('aria-expanded', 'true');
    await expect.poll(async () => Math.abs((await may.boundingBox())!.y - top)).toBeLessThan(3);
  });

  for (const route of ['wishes/job', 'wishes/income', 'future']) {
    test(`#/${route}: with nobody saved there is one question and one button`, async ({ page }) => {
      await firstRun(page);
      await page.goto(`./#/${route}`);
      await expect(page.getByTestId('need-add')).toHaveCount(1);
    });
  }
});

test.describe('Wave D · Family, More and New house', () => {
  test('the kolam gains a loop with a person, and every place in it can be tapped', async ({ page }) => {
    await household(page, 'Amma');
    await page.goto('./#/family');
    await expect(page.getByTestId('kolam')).toHaveAttribute('data-people', '1');
    await expect(page.getByTestId('ask-elder')).toBeVisible();
    for (const place of [page.getByTestId('kolam-person').first(), page.getByTestId('kolam-add')]) {
      const box = (await place.boundingBox())!;
      expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
    }
    await page.getByTestId('kolam-add').click();
    await expect(page).toHaveURL(/#\/family\/new/);
  });

  test('from eleven people the kolam shows nine and a count, and the list shows everyone', async ({ page }) => {
    await household(page);
    await keep(page, Array.from({ length: 11 }, (_, i) => ({ id: `p${i}`, name: `Person ${i + 1}`, relation: 'other', derived: { rasi: 1 + i, nakshatra: 1 + i }, birth: { date: '1990-01-01', timeKnown: i > 0, ...(i && { time: '06:00' }), placeId: '1269843' }, createdAt: i })));
    await page.goto('./#/family');
    await expect(page.getByTestId('kolam')).toHaveAttribute('data-people', '11');
    await expect(page.getByTestId('kolam-person')).toHaveCount(9);
    await expect(page.getByTestId('kolam-rest')).toContainText('+2');
    await expect(page.getByTestId('kolam-line')).toBeVisible();
    await page.getByTestId('kolam-rest').click();
    await expect(page.getByTestId('person-row').nth(9)).toBeFocused();
    await expect(page.getByTestId('person-row')).toHaveCount(11);
  });

  test('someone known by name alone can be given a birth date from the list', async ({ page }) => {
    await household(page);
    await keep(page, [{ id: 'k', name: 'Kiran', relation: 'spouse', derived: { namaNakshatra: [5] }, createdAt: 1 }]);
    await page.goto('./#/family');
    await expect(page.getByTestId('person-row')).toContainText('Name only');
    await expect(page.getByTestId('ask-elder')).toHaveCount(0);
    await page.getByTestId('add-birth').click();
    await expect(page).toHaveURL(/#\/family\/k\/edit/);
  });

  test('deleting everything asks in a sheet, and only the red button deletes', async ({ page }) => {
    await household(page, 'Amma');
    await page.goto('./#/more');
    await page.getByTestId('delete-all').click();
    await expect(page.getByTestId('delete-export')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('delete-sheet')).toHaveCount(0);
    await page.goto('./#/family');
    await expect(page.getByTestId('person-row')).toHaveCount(1);
    await page.goto('./#/more');
    await page.getByTestId('delete-all').click();
    await page.getByTestId('delete-confirm').click();
    await page.goto('./#/family');
    await expect(page.getByTestId('person-row')).toHaveCount(0);
  });

  test('the compass is four radio buttons, and the best day follows the door', async ({ page }) => {
    await page.clock.setFixedTime(at('13:13'));
    await household(page);
    await page.goto('./#/wishes/house');
    const compass = page.getByTestId('compass');
    await expect(compass.getByRole('radio')).toHaveCount(4);
    await expect(page.getByTestId('outlook-date')).toHaveText('11 February', { timeout: 30_000 });
    await expect(page.getByTestId('mh-summary')).toContainText('Meghana, Kiran');
    await expect(page.getByTestId('verdict-stamp')).toHaveAttribute('data-status', 'mixed');
    await expect(page.getByTestId('person-reason')).toHaveText('Low chandrabalam · Kiran');
    await compass.getByRole('radio', { name: 'South' }).click();
    await expect(compass).toHaveAttribute('data-door', 'south');
    await expect(page.getByTestId('outlook-date')).not.toHaveText('11 February', { timeout: 30_000 });
    await expect(page.getByTestId('outlook-answer')).toContainText('for a south door');
    // The arrow keys move between the four, as in any group of radio buttons.
    await page.keyboard.press('ArrowLeft');
    await expect(compass).toHaveAttribute('data-door', 'east');
    await expect(page.getByTestId('outlook-date')).toHaveText('11 February', { timeout: 30_000 });
  });

  test('the house turns the shorter way', async ({ page }) => {
    await household(page);
    await page.goto('./#/wishes/house');
    const house = page.getByTestId('compass').locator('g');
    await expect(house).toHaveCSS('transform', /matrix/);
    const turned = () => house.evaluate((g) => (g as SVGGElement).style.transform);
    expect(await turned()).toBe('rotate(90deg)');
    await page.getByRole('radio', { name: 'North' }).click();
    expect(await turned()).toBe('rotate(0deg)');
    await page.getByRole('radio', { name: 'West' }).click();
    expect(await turned()).toBe('rotate(-90deg)');
    await page.getByRole('radio', { name: 'South' }).click();
    expect(await turned()).toBe('rotate(-180deg)');
  });

  test('new house: the dates open their own page, and the screen is as it was on the way back', async ({ page }) => {
    await page.clock.setFixedTime(at('13:13'));
    await household(page);
    await page.goto('./#/wishes/house');
    await expect(page.getByTestId('mh-ranked-row').first()).toContainText('11 February, Thursday', { timeout: 30_000 });
    await expect(page.locator('[data-testid="mh-day"][data-best="true"]')).toHaveAttribute('href', '#/wishes/house/2027-02-11');
    await page.locator('[data-fold="checklist"]').click();
    await page.getByRole('button', { name: 'Next month' }).click();
    await expect(page.locator('[data-testid="mh-day"][data-lit="true"]')).toHaveAttribute('data-date', '2027-03-17');
    // The place on the page at the tap itself: reaching the day may move the page first.
    await page.evaluate(() => addEventListener('click', () => document.documentElement.setAttribute('data-y', String(scrollY)), { capture: true, once: true }));
    await page.locator('[data-testid="mh-day"][data-lit="true"]').click();
    await expect(page).toHaveURL(/#\/wishes\/house\/2027-03-17$/);
    await expect(page.getByTestId('keep-switch')).toBeVisible();
    await page.goBack();
    await expect(page.locator('[data-fold="checklist"]')).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('[data-testid="mh-day"][data-lit="true"]')).toHaveAttribute('data-date', '2027-03-17');
    await expect.poll(() => page.evaluate(() => Math.abs(scrollY - Number(document.documentElement.getAttribute('data-y'))))).toBeLessThan(2);
  });

  test('new house: days that hold no date name the nearest one, and one tap looks further', async ({ page }) => {
    await page.clock.setFixedTime(at('13:13'));
    await household(page);
    await page.goto('./#/wishes/house');
    await expect(page.getByTestId('outlook-date')).toHaveText('11 February', { timeout: 30_000 });
    await page.getByTestId('mh-summary').click();
    const form = page.getByTestId('nh-form');
    await form.getByRole('radio', { name: 'Pick dates' }).click();
    await form.getByLabel('To', { exact: true }).fill('2027-01-06');
    await expect(page.getByTestId('nh-none')).toContainText('No good muhurtham for gruhapravesam in these dates', { timeout: 30_000 });
    await expect(page.getByTestId('outlook-answer')).toContainText('36 days after the dates you picked');
    await expect(page.getByTestId('mh-summary')).toContainText('24 December – 6 January');
    // Someone else, or nobody: the dates follow at once.
    await form.getByRole('button', { name: /Kiran/ }).click();
    await expect(page.getByTestId('person-reason')).toHaveCount(0, { timeout: 30_000 });
    await expect(page.getByTestId('verdict-stamp')).toHaveAttribute('data-status', 'good');
    await page.getByTestId('see-90').click();
    await expect(page.getByTestId('nh-results')).toContainText('Days with Purna tithis, for the east door', { timeout: 30_000 });
    await expect(page.getByTestId('mh-summary')).toBeFocused();
    await expect(page.getByTestId('mh-summary')).toContainText('Next 90 days');
  });
});
