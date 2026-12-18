// Wishes (Design 2.0): no card text is clipped, in either language, at 360 px with larger text.
import { expect, test } from '@playwright/test';

for (const lang of ['en', 'te'] as const) {
  test(`wish cards: nothing clipped at 360 px with larger text (${lang})`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 780 });
    await page.goto('./#/wishes');
    await page.getByRole('radio', { name: lang === 'te' ? 'తెలుగు' : 'English' }).click();
    await page.getByRole('button', { name: lang === 'te' ? 'పెద్ద అక్షరాలు' : 'Larger text' }).click();
    await expect(page.locator('.az-elder').first()).toBeAttached();
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(1500); // cards rise in by about 1 s
    const clipped = await page.getByTestId('wish-card').evaluateAll((cards) => cards.flatMap((card) => {
      const box = card.getBoundingClientRect();
      return [...card.querySelectorAll('span')]
        .filter((el) => el.childElementCount === 0 && el.textContent!.trim())
        .filter((el) => { const r = el.getBoundingClientRect(); return el.scrollWidth > el.clientWidth + 1 || r.right > box.right + 0.5 || r.bottom > box.bottom + 0.5; })
        .map((el) => `${card.getAttribute('data-wish')}: ${el.textContent}`);
    }));
    expect(clipped).toEqual([]);
  });
}
