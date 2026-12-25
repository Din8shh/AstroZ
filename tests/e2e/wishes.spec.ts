// The Ask tab's cards (Design 3.0; they were Design 2.0's five wish cards): no card text is clipped, in either language,
// at 360 px with larger text; the English titles two to a row never break inside a word at 360 px.
import { expect, test, type Page } from '@playwright/test';
import { storedSettings } from './support/start';

const CARDS = '[data-testid="plan-card"], [data-testid="mind-card"]';

async function askTab(page: Page, lang: 'en' | 'te', larger: boolean) {
  await page.setViewportSize({ width: 360, height: 640 }); // the shortest phone the app is drawn for
  await page.goto('./#/more');
  await page.getByRole('radio', { name: lang === 'te' ? 'తెలుగు' : 'English' }).first().click();
  if (larger) {
    await page.getByRole('switch', { name: lang === 'te' ? 'పెద్ద అక్షరాలు' : 'Larger text' }).click();
    await expect(page.locator('.az-elder').first()).toBeAttached();
  }
  await expect.poll(async () => { const s = await storedSettings(page); return [s?.lang, s?.elderText ?? false]; }).toEqual([lang, larger]);
  await page.goto('./#/wishes');
  await page.evaluate(() => document.fonts.ready);
}
/** Both sets of cards, one after the other. */
const MOODS = [['plan-card', 3], ['mind-card', 4]] as const;
async function mood(page: Page, i: 0 | 1) {
  await page.getByTestId('mood-switch').getByRole('link').nth(i).click();
  await expect(page.getByTestId(MOODS[i][0])).toHaveCount(MOODS[i][1]);
  await page.waitForTimeout(1500); // cards rise in by about 1 s
}

for (const lang of ['en', 'te'] as const) {
  test(`ask cards: nothing clipped at 360 px with larger text (${lang})`, async ({ page }) => {
    await askTab(page, lang, true);
    for (const i of [0, 1] as const) {
      await mood(page, i);
      const clipped = await page.locator(CARDS).evaluateAll((cards) => cards.flatMap((card) => {
        const box = card.getBoundingClientRect();
        return [...card.querySelectorAll('span, b')]
          .filter((el) => el.childElementCount === 0 && el.textContent!.trim())
          .filter((el) => { const r = el.getBoundingClientRect(); return el.scrollWidth > el.clientWidth + 1 || r.right > box.right + 0.5 || r.bottom > box.bottom + 0.5; })
          .map((el) => `${card.getAttribute('data-wish') ?? card.getAttribute('data-worry')}: ${el.textContent}`);
      }));
      expect(clipped).toEqual([]);
    }
  });
}

for (const larger of [false, true]) {
  test(`ask cards: English two-up titles keep each word on one line at 360 px (${larger ? 'larger' : 'normal'} text)`, async ({ page }) => {
    await askTab(page, 'en', larger);
    for (const i of [0, 1] as const) {
      await mood(page, i);
      // A word split over two lines has client rects on two different lines.
      const broken = await page.locator(CARDS).and(page.locator(':not([data-wish="marriage"])')).evaluateAll((cards) => cards.flatMap((card) => {
        // The title is the text element followed by the subtitle.
        const title = [...card.querySelectorAll('span, b')].find((el) => el.childElementCount === 0 && el.textContent!.trim() && el.nextElementSibling)!;
        const node = title.firstChild!;
        const text = node.textContent!;
        const out: string[] = [];
        for (const m of text.matchAll(/\S+/g)) {
          const r = document.createRange();
          r.setStart(node, m.index!); r.setEnd(node, m.index! + m[0].length);
          const tops = new Set([...r.getClientRects()].map((q) => Math.round(q.top)));
          if (tops.size > 1) out.push(`${card.getAttribute('data-wish') ?? card.getAttribute('data-worry')}: ${m[0]}`);
        }
        return out;
      }));
      expect(broken).toEqual([]);
    }
  });
}
