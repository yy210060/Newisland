import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { resolve, sep } from 'node:path';
import { chromium } from 'playwright';
import { residents } from '../src/citizens.js';
import { residentPhase } from '../src/life-data.js';

const stage = Number(process.argv[2] ?? 3);
const folder = resolve('artifacts/atlas-v7', stage === 3 ? '03-interface' : stage === 4 ? '04-motion' : '05-final');
const assets = resolve('dist');
const base = 'http://atlas.test';
const fixtures = [
  ['desktop', { width: 1440, height: 960 }],
  ['mobile', { width: 390, height: 844 }]
];
if (stage === 5) fixtures.push(['small', { width: 320, height: 568 }], ['large', { width: 430, height: 932 }]);
await mkdir(folder, { recursive: true });

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE ?? '/usr/bin/chromium',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  for (const [device, viewport] of fixtures) {
    const mobile = device !== 'desktop';
    const page = await browser.newPage({ viewport, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: mobile && stage === 5 ? 2 : 1,
      reducedMotion: stage === 4 ? 'no-preference' : 'reduce' });
    const bad = [];
    page.on('pageerror', e => bad.push(e.message));
    page.on('console', line => { if (/THREE|WebGL|shader/i.test(line.text()) && line.type() === 'error') bad.push(line.text()); });
    const now = Date.parse('2026-11-25T04:30:00Z');
    const people = [{ id: 'resident-01', mine: true, nickname: '小滿', outfit: 'ocean' }];
    const apis = {
      '/api/weather': { cloud: 66, isDay: true, temp: 24, code: 2, rain: 0, wind: 12, windDirection: 242,
        sunrise: '2026-11-25T06:18', sunset: '2026-11-25T17:08', fetchedAt: now },
      '/api/life': { now, epoch: now, states: residents.map((item, index) => residentPhase(item, index, now, now)), entries: [] },
      '/api/promo': { items: [], canSignIn: false, canManage: false },
      '/api/animals': { records: [] }, '/api/residents': { records: people }, '/api/plaza': { entries: [] }
    };
    await page.clock.setFixedTime(now);
    await page.route(base + '/**', async route => {
      const url = new URL(route.request().url());
      if (url.pathname in apis) {
        if (url.pathname === '/api/residents' && route.request().method() === 'PUT') people[0].outfit = route.request().postDataJSON().outfit;
        await route.fulfill({ json: apis[url.pathname] });
        return;
      }
      const path = resolve(assets, url.pathname === '/' ? 'index.html' : '.' + decodeURIComponent(url.pathname));
      if (path.startsWith(assets + sep)) return route.fulfill({ path });
      return route.abort();
    });
    const button = name => page.getByRole('button', { name, exact: true });
    const screen = async key => {
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      await page.screenshot({ path: resolve(folder, `${key}-${device}.png`), timeout: 35_000 });
    };
    await page.goto(base);
    await page.locator('#viewport canvas').waitFor({ timeout: 18_000 });
    await page.evaluate(() => document.fonts.ready);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    if (stage === 3) {
      await page.locator('#promo-strip').scrollIntoViewIfNeeded();
      await button('下一張').click();
      assert.equal(await page.locator('#promo-thumb').getAttribute('alt'), '探索十座議題島');
      await button('下一張').click();
      assert.equal(await page.locator('#promo-thumb').getAttribute('alt'), '想法廣場');
      assert.ok(await page.locator('#promo-thumb').evaluate(image => image.complete && image.naturalWidth > 0));
      await screen('promotion');
      await button('島民與設施').click();
      await button('人權島嶼').click();
      assert.equal(await page.locator('#directory-list [data-community=island]').count(), 11);
      await screen('island-directory');
      await page.locator('#directory-search').fill('同性愛');
      assert.equal(await page.locator('#directory-list [data-community=island]').count(), 0);
      await page.locator('#directory-search').fill('無障礙');
      await page.locator('#directory-list [data-value=disability]').click();
      await page.locator('#issue-title').getByText('障礙平權島').waitFor();
      await button('關閉議題').click();
      await button('島民與設施').click();
      await button('代表人物').click();
      assert.equal(await page.locator('#directory-list img[src^="/portraits/"]').count(), 26);
      await page.locator('#directory-list [data-value=figure-1]').click();
      await page.locator('#dialog .figure-photo img').waitFor();
      await screen('portrait');
      await button('關閉').click();
      await button('島民與設施').click();
      await button('已認領居民').click();
      await page.locator('#directory-list [data-value=resident-01]').click();
      await button('編輯認領資料').click();
      await page.locator('[name=outfit]').selectOption('clay');
      assert.equal(await page.locator('#outfit-current').textContent(), '磚瓦紅');
      assert.equal(people[0].outfit, 'ocean');
      await screen('outfit');
      await button('返回').click();
      await button('編輯認領資料').click();
      assert.equal(await page.locator('[name=outfit]').inputValue(), 'ocean');
      await page.locator('[name=outfit]').selectOption('moss');
      await button('儲存更改').click();
      await button('編輯認領資料').waitFor();
      assert.equal(people[0].outfit, 'moss');
      await page.goto(base + '/text.html');
      const images = page.locator('#text-people .figure-photo img');
      assert.equal(await images.count(), 26);
      await images.evaluateAll(images => Promise.all(images.map(image => { image.loading = 'eager'; return image.decode(); })));
    } else if (stage === 4) {
      await page.locator('#map').scrollIntoViewIfNeeded();
      await screen('weather-early');
      await page.waitForTimeout(11_000);
      await screen('weather-later');
      await button('想法廣場').click();
      await button('前往想法廣場').click();
      await screen('plaza');
    } else {
      assert.equal(await page.locator('.map-labels .island-pin:visible').count(), 11);
      if (mobile) {
        const map = await page.locator('#map').boundingBox();
        assert.ok(map.width >= viewport.width - 4 && map.height >= viewport.height * .735);
        await button('展開地圖').click();
        await page.locator('#map.is-full-map').waitFor();
        await screen('expanded');
        await button('關閉全畫面地圖').click();
        await page.locator('#map:not(.is-full-map)').waitFor();
      }
      await page.locator('#map').scrollIntoViewIfNeeded();
      await screen('day');
      await button('切換日夜').click();
      assert.equal(await button('切換日夜').getAttribute('aria-pressed'), 'true');
      await screen('night');
    }
    assert.deepEqual(bad, []);
    console.log(`Stage ${stage} ${device}: passed`);
    await page.close();
  }
} finally { await browser.close(); }
