// Opening the app in a fresh browser (Design 2.0): a first run at the start page shows Welcome, where the
// reader picks a language. Settings reach IndexedDB a moment after the tap, so wait for them before the
// test loads another page.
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

/** First run: open the start page (or `url`), choose the language on Welcome, and wait until it is saved. */
export async function openApp(page: Page, lang: LangName = 'English', url = './'): Promise<void> {
  await page.goto(url);
  const welcome = page.getByTestId('welcome');
  await expect(welcome).toBeVisible();
  await welcome.getByRole('button', { name: lang, exact: true }).click();
  await expect(welcome).toHaveCount(0);
  await expect.poll(() => storedLang(page)).toBe(lang === 'English' ? 'en' : 'te');
}
