import { expect, test } from '@playwright/test';
import { openApp } from './support/start';

test('bottom nav switches tabs via the hash', async ({ page }) => {
  await openApp(page, 'తెలుగు');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^నేడు/); // Design 3.0: the date is the page's title
  await page.getByRole('link', { name: 'కోరికలు' }).click();
  await expect(page).toHaveURL(/#\/wishes$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('మీ కోరికలు');
  await page.getByRole('link', { name: 'మరిన్ని' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('సెట్టింగ్స్');
});

test('a returning reader with saved people but no saved settings opens Today, not Welcome', async ({ page }) => {
  // Settings are saved only when one is changed, so someone who used the app in Telugu and added people has none.
  await page.goto('./#/more');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('సెట్టింగ్స్');
  await page.evaluate(() => new Promise<void>((resolve, reject) => {
    const open = indexedDB.open('keyval-store');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const tx = open.result.transaction('keyval', 'readwrite');
      tx.objectStore('keyval').put([{ id: 'p1', name: 'Meghana', relation: 'self', gender: 'f', createdAt: 1 }], 'profiles');
      tx.oncomplete = () => { open.result.close(); resolve(); };
      tx.onerror = () => reject(tx.error);
    };
  }));
  await page.goto('about:blank');
  await page.goto('./');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^నేడు/);
  await expect(page.getByTestId('welcome')).toHaveCount(0);
});

test('language toggle switches te ↔ en and persists across reloads', async ({ page }) => {
  await page.goto('./#/family');
  await expect(page.locator('html')).toHaveAttribute('lang', 'te');
  await page.getByRole('radio', { name: 'English' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Family');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByRole('link', { name: 'Ask', exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Family');
  await page.getByRole('radio', { name: 'తెలుగు' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('కుటుంబం');
});

test('installs a service worker and opens offline', async ({ page, context }) => {
  await page.goto('./');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  // Wait until the worker controls the page, so precache is complete.
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);

  await context.setOffline(true);
  await page.goto('./#/wishes');
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('మీ కోరికలు');
  await expect(page.getByTestId('offline-banner')).toBeVisible();
  // Fonts come from the precache too.
  const fontsOk = await page.evaluate(async () => {
    await document.fonts.ready;
    return document.fonts.check('16px "Noto Sans Telugu"', 'తె');
  });
  expect(fontsOk).toBe(true);
});
