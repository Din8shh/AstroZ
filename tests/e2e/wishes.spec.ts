// Wishes (Design 2.0): no card text is clipped, in either language, at 360 px with larger text; English two-up titles
// never break inside a word at 360 px.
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

for (const larger of [false, true]) {
  test(`wish cards: English two-up titles keep each word on one line at 360 px (${larger ? 'larger' : 'normal'} text)`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 780 });
    await page.goto('./#/wishes');
    await page.getByRole('radio', { name: 'English' }).click();
    if (larger) {
      await page.getByRole('button', { name: 'Larger text' }).click();
      await expect(page.locator('.az-elder').first()).toBeAttached();
    }
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(1500); // cards rise in by about 1 s
    // A word split over two lines has client rects on two different lines.
    const broken = await page.locator('[data-testid="wish-card"]:not([data-wish="marriage"])').evaluateAll((cards) => cards.flatMap((card) => {
      // The title is the text span followed by the subtitle.
      const title = [...card.querySelectorAll('span')].find((el) => el.childElementCount === 0 && el.textContent!.trim() && el.nextElementSibling)!;
      const node = title.firstChild!;
      const text = node.textContent!;
      const out: string[] = [];
      for (const m of text.matchAll(/\S+/g)) {
        const r = document.createRange();
        r.setStart(node, m.index!); r.setEnd(node, m.index! + m[0].length);
        const tops = new Set([...r.getClientRects()].map((q) => Math.round(q.top)));
        if (tops.size > 1) out.push(`${card.getAttribute('data-wish')}: ${m[0]}`);
      }
      return out;
    }));
    expect(broken).toEqual([]);
  });
}
