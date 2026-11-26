import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const base = new URL(process.env.ATLAS_QA_URL ?? 'http://127.0.0.1:4173');
const proxy = base.protocol === 'https:' && process.env.HTTPS_PROXY
  ? { server: new URL(process.env.HTTPS_PROXY).origin }
  : undefined;
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE ?? '/usr/bin/chromium',
  proxy, args: ['--no-sandbox', '--disable-webgl']
});

try {
  for (const contrast of [false, true]) {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, ignoreHTTPSErrors: Boolean(proxy) });
    try {
      await context.addInitScript(value => {
        localStorage.setItem('scu-atlas-access-v1', JSON.stringify({ contrast: value }));
      }, contrast);

      const listing = Promise.withResolvers();
      const first = Promise.withResolvers();
      const second = Promise.withResolvers();
      const cards = [
        { id: 'first', src: '/qa/promo-first.webp', title: '甲', seconds: 1 },
        { id: 'second', src: '/qa/promo-second.webp', title: '乙', seconds: 1 },
        { id: 'broken', src: '/qa/promo-broken.webp', title: '丙', seconds: 1 }
      ];
      await context.route('**/api/promo', async route => {
        await listing.promise;
        await route.fulfill({ json: { items: cards, screenItems: [] } });
      });
      await context.route(/\/api\/(?!promo)/, route => {
        const path = new URL(route.request().url()).pathname;
        const now = Date.now();
        return route.fulfill({ json: {
          '/api/residents': {records: []}, '/api/animals': {records: []},
          '/api/life': {states: [], now, epoch: now, travelEpoch: now}, '/api/plaza': {entries: []}
        }[path] ?? {} });
      });
      for (const [card, gate, filename] of [[cards[0], first, 'campus'], [cards[1], second, 'plaza']]) {
        await context.route('**' + card.src, async route => {
          await gate.promise;
          await route.fulfill({ path: fileURLToPath(new URL(`../public/guide/${filename}.webp`, import.meta.url)) });
        });
      }
      await context.route('**' + cards[2].src, route => route.fulfill({ status: 404, body: '' }));

      const page = await context.newPage();
      const cover = page.locator('.promo-cover');
      const thumb = page.locator('#promo-thumb');
      const next = page.getByRole('button', { name: '下一張', exact: true });
      const previous = page.getByRole('button', { name: '上一張', exact: true });
      const black = async () => {
        assert.equal(await thumb.isVisible(), false);
        assert.equal(await cover.evaluate(element => getComputedStyle(element).backgroundColor), 'rgb(0, 0, 0)');
      };
      const loaded = title => cover.locator(`img[alt="${title}"]:not([hidden])`).waitFor();
      await page.goto(base.href, { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(value => document.documentElement.classList.contains('high-contrast') === value, contrast);
      await black();
      assert.equal(await thumb.getAttribute('src'), null);

      listing.resolve();
      await cover.locator('img[alt="甲"][hidden]').waitFor({ state: 'attached' });
      await black();
      await page.waitForTimeout(1200);
      assert.equal(await thumb.getAttribute('alt'), '甲');
      first.resolve();
      await loaded('甲');

      await next.press('Enter');
      await cover.locator('img[alt="乙"][hidden]').waitFor({ state: 'attached' });
      await black();
      await previous.press('Enter');
      await loaded('甲');
      second.resolve();
      await next.press('Enter');
      await loaded('乙');

      await next.press('Enter');
      await loaded('甲');

      await context.route('**/api/promo', route => route.fulfill({ status: 503, json: {} }));
      await page.reload({ waitUntil: 'domcontentloaded' });
      await loaded('東吳人權學程');
      console.log(`contrast=${contrast}: initial black, delayed images, navigation, and fallbacks passed`);
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}
