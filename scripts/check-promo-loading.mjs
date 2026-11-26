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
  for (const [width, contrast, size] of [[320, true, 'extra'], [390, false, 'normal'], [390, true, 'normal'], [1280, false, 'normal']]) {
    const context = await browser.newContext({ viewport: { width, height: 844 }, ignoreHTTPSErrors: Boolean(proxy) });
    try {
      await context.addInitScript(settings => {
        localStorage.setItem('scu-atlas-access-v1', JSON.stringify(settings));
      }, { contrast, size });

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

      const strip = page.getByRole('region', { name: '宣傳看板輪播' });
      const close = page.getByRole('button', { name: '關閉宣傳輪播' });
      const tools = page.locator('#collapse-tools');
      const showBillboard = () => page.locator('.promo-entry').evaluate(button => button.click());
      const positions = () => page.evaluate(() => Object.fromEntries(
        ['.map-header', '.map-context-bar', '.map-hud-left', '.map-header-actions', '#promo-strip']
          .map(selector => [selector, document.querySelector(selector).getBoundingClientRect().toJSON()])
      ));
      const belowCarousel = async () => {
        const rect = await positions();
        assert.ok(rect['.map-context-bar'].top >= rect['#promo-strip'].bottom);
      };
      const atTop = async () => {
        const rect = await positions();
        const bar = rect['.map-context-bar'];
        assert.equal(bar.top, rect['.map-header'].top);
        assert.ok(bar.left >= rect['.map-hud-left'].right);
        assert.ok(bar.right <= rect['.map-header-actions'].left);
      };
      await showBillboard();
      await belowCarousel();
      await close.press('Enter');
      await strip.waitFor({ state: 'hidden' });
      await atTop();
      assert.ok(await tools.evaluate(element => document.activeElement === element));
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.locator('#promo-strip[hidden]').waitFor({ state: 'attached' });
      assert.equal(await thumb.getAttribute('src'), null);
      await showBillboard();
      await atTop();
      await tools.press('Enter');
      await atTop();
      await page.getByRole('button', { name: '顯示宣傳輪播' }).press('Enter');
      await loaded('甲');
      await belowCarousel();
      assert.ok(await close.evaluate(element => document.activeElement === element));

      await context.route('**/api/promo', route => route.fulfill({ status: 503, json: {} }));
      await page.reload({ waitUntil: 'domcontentloaded' });
      await loaded('東吳人權學程');
      console.log(`${width}px, contrast=${contrast}, size=${size}: carousel layout and controls passed`);
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}
