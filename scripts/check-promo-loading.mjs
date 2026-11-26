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
  for (const [width, contrast, size, height = 844, hasTouch = false] of [
    [320, true, 'extra'], [390, false, 'normal'], [390, true, 'normal'],
    [844, false, 'normal', 390, true], [768, true, 'extra', 540], [1280, false, 'normal']
  ]) {
    const context = await browser.newContext({ viewport: { width, height }, hasTouch, ignoreHTTPSErrors: Boolean(proxy) });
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
        await route.fulfill({ json: { items: cards,
          screenItems: [{ id: 'youtube-fixture', kind: 'video', youtubeId: 'M7lc1UVf-VE' }] } });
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
      await page.waitForFunction(() => getComputedStyle(document.querySelector('.promo-cover')).backgroundColor === 'rgb(0, 0, 0)');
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
      const desktop = width > 650 && !hasTouch;
      const positions = () => page.evaluate(() => Object.fromEntries(
        ['.map-header', '.map-context-bar', '.map-hud-left', '.map-overview', '.map-header-actions', '#promo-strip']
          .map(selector => [selector, document.querySelector(selector).getBoundingClientRect().toJSON()])
      ));
      const checkContext = async (carouselOpen, toolsOpen = false) => {
        const rect = await positions();
        const bar = rect['.map-context-bar'];
        if (carouselOpen && !desktop) {
          assert.ok(bar.top >= rect['#promo-strip'].bottom);
          return;
        }
        assert.equal(bar.top, rect['.map-header'].top);
        assert.ok(bar.left >= rect['.map-hud-left'].right);
        assert.ok(bar.right <= rect['.map-header-actions'].left);
        if (desktop && !toolsOpen) assert.ok(bar.left - rect['.map-overview'].right <= 12);
        if (carouselOpen) assert.ok(bar.right <= rect['#promo-strip'].left);
      };
      await showBillboard();
      await checkContext(true);
      await close.press('Enter');
      await strip.waitFor({ state: 'hidden' });
      await checkContext(false);
      assert.ok(await tools.evaluate(element => document.activeElement === element));
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.locator('#promo-strip[hidden]').waitFor({ state: 'attached' });
      assert.equal(await thumb.getAttribute('src'), null);
      await showBillboard();
      await checkContext(false);
      await tools.press('Enter');
      await checkContext(false, true);
      await page.getByRole('button', { name: '顯示宣傳輪播' }).press('Enter');
      await loaded('甲');
      await checkContext(true, true);
      assert.ok(await close.evaluate(element => document.activeElement === element));

      await context.route('**/api/promo', route => route.fulfill({ status: 503, json: {} }));
      await page.reload({ waitUntil: 'domcontentloaded' });
      await loaded('東吳人權學程');
      console.log(`${width}×${height}, touch=${hasTouch}, contrast=${contrast}, size=${size}: carousel layout and controls passed`);
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}
