// Accessibility sweep (Phase 8): axe on every main screen, in Telugu and English, light and dark.
// Fails on serious or critical violations (missing names/labels, contrast, ARIA misuse).
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { addPerson, askInput, chooseLanguage, openApp, storedLang } from './support/start';

async function seed(page: Page) {
  await openApp(page);
  await addPerson(page, { name: 'Sravani', date: '1995-08-14', time: '05:40', city: ['Vijay', 'Vijayawada'], relation: 'Me', gender: 'Female' });
}

const SCREENS: [string, string][] = [
  ['today', './'], ['wishes', './#/wishes'], ['family', './#/family'], ['settings', './#/more'],
  ['method', './#/more/method'], ['privacy', './#/more/privacy'], ['match', './#/wishes/marriage'],
  ['muhurtham', './#/wishes/muhurtham'], ['house', './#/wishes/house'], ['job', './#/wishes/job'], ['income', './#/wishes/income'], ['future', './#/future'],
];

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21aa'];

/** Serious and critical axe issues on the screen as it stands, one line each. */
async function issues(page: Page, where: string): Promise<string[]> {
  const r = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  return r.violations.filter((x) => x.impact === 'serious' || x.impact === 'critical')
    .map((v) => `${where}: ${v.id} (${v.impact}) — ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`);
}

/** The screens' own language toggle; settings reach IndexedDB a moment after the tap, so wait until it is stored. */
async function inLanguage(page: Page, lang: 'te' | 'en') {
  await page.goto('./#/wishes');
  await page.getByRole('radio', { name: lang === 'te' ? 'తెలుగు' : 'English' }).click();
  await expect.poll(() => storedLang(page)).toBe(lang);
}

for (const scheme of ['light', 'dark'] as const) for (const lang of ['te', 'en'] as const) {
  test(`axe: no serious or critical issues on any screen (${lang}, ${scheme})`, async ({ browser }) => {
    test.setTimeout(150_000);
    const ctx = await browser.newContext({ colorScheme: scheme, viewport: { width: 390, height: 800 } });
    const page = await ctx.newPage();
    await page.clock.install({ time: new Date('2026-11-22T10:00:00+05:30') });
    await seed(page);
    const problems: string[] = [];
    await inLanguage(page, lang);
    for (const [name, url] of SCREENS) {
      await page.goto(url);
      // Today plays a 2 s intro (wheel sweep, sheet and tiles rising), and the Wishes cards rise in one after another
      // once the tab's code has arrived; axe reads contrast once they have landed.
      await page.waitForTimeout(['job', 'income', 'house', 'future', 'today', 'wishes'].includes(name) ? 2500 : 900);
      problems.push(...await issues(page, `${scheme} ${lang} ${name}`));
    }
    // Muhurtham results (Design 2.0 diya calendar, dark detail card, ranked list).
    await page.goto('./#/wishes/muhurtham');
    const change = page.locator('button[aria-controls="mh-form"]');
    if (await change.isVisible()) await change.click();
    await page.locator('main').getByRole('button', { name: lang === 'te' ? 'తేదీలు వెతకండి' : 'Find dates' }).click();
    await expect(page.getByTestId('mh-day').first()).toBeVisible({ timeout: 15_000 });
    await page.waitForTimeout(1500); // the Best badge pops in at 900 ms
    problems.push(...await issues(page, `${scheme} ${lang} muhurtham results`));
    // Marriage result (Design 2.0 lotus), from a names-only match: the pair is kept in memory, not in the URL.
    await page.goto('./#/wishes/marriage');
    await page.getByRole('radio', { name: lang === 'te' ? 'పేర్లతో మాత్రమే' : 'Names only' }).click();
    await page.getByLabel(lang === 'te' ? 'అమ్మాయి' : 'Bride').fill('Lavanya');
    await page.getByLabel(lang === 'te' ? 'అబ్బాయి' : 'Groom').fill('Ravi');
    await page.getByRole('button', { name: lang === 'te' ? 'పొంతన చూడండి' : 'See the match' }).click();
    await expect(page.getByTestId('koota-petal')).toHaveCount(8, { timeout: 15_000 });
    await page.waitForTimeout(3000); // the lotus blooms and the band pill lands at 2.2 s
    problems.push(...await issues(page, `${scheme} ${lang} match result`));
    await ctx.close();
    expect(problems, problems.join('\n')).toEqual([]);
  });
}

for (const scheme of ['light', 'dark'] as const) for (const lang of ['te', 'en'] as const) {
  test(`axe: answers, their long view, sheets and kept dates (${lang}, ${scheme})`, async ({ browser }) => {
    test.setTimeout(120_000);
    const ctx = await browser.newContext({ colorScheme: scheme, viewport: { width: 390, height: 800 } });
    const page = await ctx.newPage();
    await page.clock.install({ time: new Date('2026-11-22T10:00:00+05:30') });
    await openApp(page);
    // Meena rasi, in Elinati Shani; the time is not known, so the approximate marks show as well.
    await addPerson(page, { name: 'Sravani', date: '1968-11-02', city: ['Guntu', 'Guntur'], relation: 'Me', gender: 'Female' });
    const problems: string[] = [];
    const look = async (name: string, wait = 1200) => { await page.waitForTimeout(wait); problems.push(...await issues(page, `${scheme} ${lang} ${name}`)); };
    await inLanguage(page, lang);

    await page.getByTestId('mood-switch').getByRole('link').nth(1).click();
    await expect(page.getByTestId('mind-card').first()).toBeVisible();
    await look('on your mind');
    for (const kind of ['guru-balam', 'shani']) {
      await page.goto(`./#/wishes/${kind}`);
      await expect(page.getByTestId('worry-answer')).toBeVisible({ timeout: 15_000 });
      for (const f of await page.getByTestId('fold').all()) await f.click();
      await look(kind, 2500);
    }
    await page.getByTestId('keep-switch').click();
    await page.getByTestId('why').click();
    await look('why sheet');
    await page.goto('./#/wishes/shani/road');
    await expect(page.getByTestId('road-readout')).toBeVisible({ timeout: 15_000 });
    await look('long view');
    await page.goto('./#/today');
    await expect(page.getByTestId('kept-card')).toBeVisible();
    await look('today with a kept date', 2500);

    await page.goto('./#/future');
    const chapter = page.getByTestId('future-period').first();
    const person = (await chapter.getAttribute('href'))?.split('/')[2] ?? '';
    await chapter.click();
    await expect(page.getByTestId('future-detail')).toBeVisible({ timeout: 15_000 });
    await look('a chapter');
    await page.goto(`./#/future/${person}/2027-05-01/2027-05-31`);
    await expect(page.getByTestId('month-grid')).toBeVisible({ timeout: 15_000 });
    await look('a month');

    for (const id of ['job', 'income', 'house']) {
      await page.goto(`./#/wishes/${id}`);
      await expect(page.getByTestId('outlook-answer')).toBeVisible({ timeout: 15_000 });
      await page.waitForTimeout(600);
      for (const f of await page.getByTestId('fold').all()) await f.click();
      await look(`${id}, everything open`);
    }
    await page.getByTestId('mh-ranked-row').first().click();
    await expect(page.getByTestId('door-note').or(page.getByTestId('person-strength')).first()).toBeVisible({ timeout: 15_000 });
    await look('a date of one\'s own');

    await page.goto('./#/more');
    await page.getByTestId('delete-all').click();
    await look('delete sheet');
    await ctx.close();
    expect(problems, problems.join('\n')).toEqual([]);
  });
}

test('axe: Welcome (first run) has no serious or critical issues', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto('./');
  await expect(page.getByTestId('welcome')).toBeVisible();
  await page.waitForTimeout(5000); // the privacy line, last to land, has faded in by 4.7 s; axe reads contrast after that
  const problems = await issues(page, 'welcome');
  expect(problems, problems.join('\n')).toEqual([]);
});

// Design 3.0: the town, the five questions, Reveal, quick add and Change details.
for (const scheme of ['light', 'dark'] as const) {
  test(`axe: asking about a person, from the town to Change details (${scheme})`, async ({ browser }) => {
    test.setTimeout(90_000);
    const ctx = await browser.newContext({ colorScheme: scheme, viewport: { width: 390, height: 800 } });
    const page = await ctx.newPage();
    await page.clock.install({ time: new Date('2026-12-24T13:13:00+05:30') });
    const problems: string[] = [];
    // Things rise into place for up to a second; axe reads contrast once they have landed.
    const check = async (where: string, wait = 1200) => { await page.waitForTimeout(wait); problems.push(...await issues(page, `${scheme} ${where}`)); };
    const next = () => page.getByTestId('ask-next').click();
    await chooseLanguage(page);
    await check('town');
    await page.getByTestId('town-option').filter({ hasText: 'Hyderabad' }).click();
    await check('town chosen');
    await page.getByTestId('town-go').click();
    await expect(page.getByTestId('day-wheel')).toBeVisible({ timeout: 15_000 });
    await check('Today with the invitation', 2500);
    await page.getByTestId('invite-go').click();
    await check('who');
    await page.getByRole('button', { name: 'Me', exact: true }).click();
    await page.getByRole('button', { name: 'Female', exact: true }).click();
    await check('who answered');
    await next();
    await askInput(page).fill('Meghana');
    await check('name');
    await next();
    await page.getByLabel('Day', { exact: true }).fill('31'); await page.getByLabel('Month', { exact: true }).fill('02'); await page.getByLabel('Year', { exact: true }).fill('1996');
    await check('a date that cannot be');
    await page.getByLabel('Day', { exact: true }).fill('25'); await page.getByLabel('Month', { exact: true }).fill('03');
    await check('date');
    await next();
    await page.getByLabel('Hour', { exact: true }).fill('05'); await page.getByLabel('Minute', { exact: true }).fill('42');
    await check('time');
    await page.getByTestId('ask-elder').click();
    await check('note to an elder');
    await page.keyboard.press('Escape');
    await next();
    await askInput(page).fill('Vijay');
    await check('place results');
    await page.getByRole('option', { name: /Vijayawada/ }).first().click();
    await check('place');
    await page.getByTestId('ask-finish').click();
    await expect(page.getByTestId('reveal-exit')).toBeVisible({ timeout: 15_000 });
    await check('Reveal', 2000);
    await page.getByRole('link', { name: 'Change details' }).click();
    await check('Change details');
    for (const row of [/Relation/, /Birth date/, /Birth time/, /Birthplace/]) { await page.getByRole('button', { name: row }).click(); await check(`Change details, ${row.source}`, 600); }
    await page.goto('./#/wishes/marriage');
    await check('Marriage, one chosen');
    await page.getByTestId('orb-groom').getByRole('button').click();
    await check('quick add');
    await page.getByTestId('quick-name').fill('Kiran');
    await page.getByLabel('Day', { exact: true }).fill('16'); await page.getByLabel('Month', { exact: true }).fill('08'); await page.getByLabel('Year', { exact: true }).fill('1993');
    await check('quick add filled');
    await page.getByTestId('quick-add').click();
    await check('quick add done');
    await ctx.close();
    expect(problems, problems.join('\n')).toEqual([]);
  });
}
