import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { resolve, sep } from 'node:path';
import { chromium } from 'playwright';
import { residentPhase } from '../src/life-data.js';
import { residents } from '../src/citizens.js';

const stage = process.argv[2] ?? '1';
const base = process.env.ATLAS_QA_URL ?? 'http://atlas.test';
const assets = resolve(process.env.ATLAS_QA_ASSETS ?? 'dist');
const directory = resolve('artifacts/districts');
await mkdir(directory, { recursive: true });

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE ?? '/usr/bin/chromium',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
});

try {
  for (const [device, viewport] of [['desktop', { width: 1440, height: 960 }], ['mobile', { width: 390, height: 844 }]]) {
    const mobile = device === 'mobile';
    const page = await browser.newPage({ viewport, isMobile: mobile, hasTouch: mobile, reducedMotion: 'reduce' });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const now = Date.now();
    let phase = 0;
    let daylight = true;

    if (!process.env.ATLAS_QA_URL) await page.route(`${base}/**`, async route => {
      const pathname = new URL(route.request().url()).pathname;
      if (pathname === '/api/life') {
        const epoch = now - phase;
        await route.fulfill({ json: { now, epoch, states: residents.map((resident, index) => residentPhase(resident, index, epoch, now)), entries: [] } });
      } else if (pathname === '/api/promo') {
        await route.fulfill({ json: { items: [], canManage: false } });
      } else if (pathname.startsWith('/api/')) {
        await route.fulfill({ json: { records: [], entries: [] } });
      } else {
        const path = resolve(assets, pathname === '/' ? 'index.html' : '.' + decodeURIComponent(pathname));
        if (!path.startsWith(assets + sep)) return route.abort();
        await route.fulfill({ path });
      }
    });
    await page.route('**/api/weather', route => route.fulfill({ json: {
      city: '台北', temp: 24, code: 0, cloud: 0, isDay: daylight, rain: 0, wind: 7, fetchedAt: now
    } }));
    await page.clock.setFixedTime(now);

    async function load() {
      await page.goto(base, { waitUntil: 'domcontentloaded' });
      await page.locator('#viewport canvas').waitFor({ timeout: 18_000 });
      await page.evaluate(() => document.fonts.ready);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    }

    async function shot(key) {
      await page.evaluate(() => new Promise(resolveFrame => requestAnimationFrame(() => requestAnimationFrame(resolveFrame))));
      await page.screenshot({ path: resolve(directory, `${key}-${device}.png`), timeout: 25_000 });
    }

    async function visit(name, interior = false) {
      await page.getByRole('button', { name: '島民與設施', exact: true }).click();
      await page.getByRole('button', { name: '公共設施', exact: true }).click();
      const row = page.locator('#directory-list').getByRole('button', { name: new RegExp(name) });
      const description = await row.innerText();
      await row.click();
      await page.getByRole('button', { name: interior ? '觀看室內' : '去現場看看', exact: true }).click();
      await page.waitForFunction(() => Number.parseInt(document.querySelector('#zoom-level').textContent) > 200);
      await page.locator('#map').scrollIntoViewIfNeeded();
      return description;
    }

    await load();
    if (stage === '1') {
      assert.equal(await page.locator('.map-labels .island-pin:visible').count(), 12);
      assert.equal(await page.locator('.map-labels .place-pin:visible').count(), 0);
      await shot('1-overview');
      assert.match(await visit('海灣共創辦公樓'), /101 商業與工作島/);
      await shot('1-commerce');
    } else if (stage === '2') {
      assert.match(await visit('遷徙共融候機室'), /遷徙共融候機島/);
      await shot('2-airport');
      phase = 79_000;
      await load();
      await page.getByRole('button', { name: '想法廣場', exact: true }).click();
      await page.getByRole('button', { name: '前往想法廣場', exact: true }).click();
      await page.waitForFunction(() => Number.parseInt(document.querySelector('#zoom-level').textContent) > 200);
      await shot('2-plaza');
      phase = 13_000;
      await load();
      await visit('社區消防局');
      await page.locator('#model-controls').getByText('消防車出庫前往演練區').waitFor();
      await shot('2-fire');
    } else if (stage === '3') {
      const toggle = page.getByRole('button', { name: /日夜/ });
      await visit('遷徙共融候機室');
      await shot('3-airport-day');
      await toggle.click();
      assert.equal(await toggle.getAttribute('aria-pressed'), 'true');
      await shot('3-airport-night');
      await visit('遷徙共融候機室', true);
      await shot('3-interior-night');
      await toggle.click();
      assert.equal(await toggle.getAttribute('aria-pressed'), 'false');
      await shot('3-interior-day');
      await page.evaluate(() => localStorage.setItem('scu-atlas-weather-sync', 'true'));
      daylight = false;
      await load();
      await page.waitForFunction(() => document.querySelector('[data-action="night"]').getAttribute('aria-pressed') === 'true');
      await shot('3-weather-night');
    }
    assert.deepEqual(errors, []);
    console.log(`District stage ${stage} ${device}: passed`);
    await page.close();
  }
} finally {
  await browser.close();
}
