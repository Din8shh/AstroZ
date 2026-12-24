// Opening the app in a fresh browser and adding people, the way a reader does. A first run at the start page shows
// Welcome, where the reader picks a language (Design 2.0), then asks for their town (Design 3.0). Settings reach
// IndexedDB a moment after the tap, so wait for them before the test loads another page.
import { expect, type Page } from '@playwright/test';

export type LangName = 'English' | 'తెలుగు';

/** The settings saved in IndexedDB (idb-keyval's default store), or undefined before anything is saved. */
export function storedSettings(page: Page): Promise<{ lang?: string; homePlaceId?: string; elderText?: boolean; theme?: string } | undefined> {
  return page.evaluate(() => new Promise<{ lang?: string } | undefined>((resolve) => {
    const open = indexedDB.open('keyval-store');
    open.onerror = () => resolve(undefined);
    open.onsuccess = () => {
      const db = open.result;
      if (!db.objectStoreNames.contains('keyval')) { db.close(); resolve(undefined); return; }
      const req = db.transaction('keyval').objectStore('keyval').get('settings');
      req.onsuccess = () => { db.close(); resolve(req.result as { lang?: string } | undefined); };
      req.onerror = () => { db.close(); resolve(undefined); };
    };
  }));
}

/** The language saved in settings, or undefined before anything is saved. */
export async function storedLang(page: Page): Promise<string | undefined> {
  return (await storedSettings(page))?.lang;
}

/** First run: open the start page (or `url`) and choose the language on Welcome. The town question comes next. */
export async function chooseLanguage(page: Page, lang: LangName = 'English', url = './'): Promise<void> {
  await page.goto(url);
  const welcome = page.getByTestId('welcome');
  await expect(welcome).toBeVisible();
  await welcome.getByRole('button', { name: lang, exact: true }).click();
  await expect(welcome).toHaveCount(0);
  await expect.poll(() => storedLang(page)).toBe(lang === 'English' ? 'en' : 'te');
}

/** GeoNames id of Hyderabad in public/data/cities.json. */
export const HYDERABAD = '1269843';

/** First run up to Today: the language, then Hyderabad as the town, both saved. */
export async function openApp(page: Page, lang: LangName = 'English', url = './'): Promise<void> {
  await chooseLanguage(page, lang, url);
  // In India the town is one tap away; abroad it is searched for.
  const chip = page.getByTestId('town-option').filter({ hasText: lang === 'English' ? 'Hyderabad' : 'హైదరాబాద్' });
  const search = page.getByTestId('town-screen').getByRole('combobox');
  await expect(chip.or(search).first()).toBeVisible();
  if (await chip.count()) await chip.click();
  else {
    await search.fill('Hyderabad');
    await page.getByRole('option', { name: /Hyderabad.*Telangana/ }).first().click();
  }
  await page.getByTestId('town-go').click();
  await expect(page.getByTestId('town-screen')).toHaveCount(0);
  await expect.poll(async () => (await storedSettings(page))?.homePlaceId).toBe(HYDERABAD);
}

export type NewPerson = {
  name: string;
  /** YYYY-MM-DD; without it only the name is saved. */
  date?: string;
  /** HH:mm; without it the time is not known. */
  time?: string;
  /** What to type and the town to pick; without it the birthplace is skipped. */
  city?: [string, string];
  relation?: 'Me' | 'Spouse' | 'Son' | 'Daughter' | 'Mother' | 'Father' | 'Other';
  gender?: 'Female' | 'Male';
};

/** The field of the name and place steps. The other steps give the same test id to a group, which is not an input. */
export const askInput = (page: Page) => page.locator('input[data-testid="ask-field"]');

/** Answer the five questions (in English) and wait for the birth star screen. */
export async function addPerson(page: Page, { name, date, time, city, relation = 'Me', gender }: NewPerson): Promise<void> {
  await page.goto('./#/family/new');
  await page.getByRole('button', { name: relation, exact: true }).first().click();
  if (gender) await page.getByRole('button', { name: gender, exact: true }).click();
  await page.getByTestId('ask-next').click();
  await askInput(page).fill(name);
  if (!date) await page.getByTestId('ask-save-name').click();
  else {
    await page.getByTestId('ask-next').click();
    const [y, m, d] = date.split('-') as [string, string, string];
    await page.getByLabel('Day', { exact: true }).fill(d);
    await page.getByLabel('Month', { exact: true }).fill(m);
    await page.getByLabel('Year', { exact: true }).fill(y);
    await page.getByTestId('ask-next').click();
    if (time) {
      await page.getByLabel('Hour', { exact: true }).fill(time.slice(0, 2));
      await page.getByLabel('Minute', { exact: true }).fill(time.slice(3));
    } else await page.getByTestId('ask-time-unknown').click();
    await page.getByTestId('ask-next').click();
    if (city) {
      await askInput(page).fill(city[0]);
      await page.getByRole('option', { name: new RegExp(city[1]) }).first().click();
      await page.getByTestId('ask-finish').click();
    } else await page.getByTestId('ask-skip').click();
  }
  await expect(page.getByTestId('reveal-exit')).toBeVisible({ timeout: 15_000 });
}
