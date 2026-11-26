import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { resolve, sep } from 'node:path';
import { chromium } from 'playwright';
import { residentPhase } from '../src/life-data.js';
import { residents } from '../src/citizens.js';

const stage = process.argv[2] ?? '1';
const base = process.env.ATLAS_QA_URL ?? 'http://atlas.test';
const assets = resolve(process.env.ATLAS_QA_ASSETS ?? 'dist');
const directory = resolve(process.env.ATLAS_QA_OUTPUT ?? 'artifacts/island-renewal');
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
    page.on('console', message => {
      if (message.type() === 'error' && /THREE|WebGL|shader/i.test(message.text())) errors.push(message.text());
    });
    const now = Date.now();
    let phase = 0;
    const travelEnabled = Number(stage) >= 4;
    let daylight = true;

    if (!process.env.ATLAS_QA_URL) await page.route(`${base}/**`, async route => {
      const pathname = new URL(route.request().url()).pathname;
      if (pathname === '/api/life') {
        const epoch = now - phase;
        const travelEpoch = travelEnabled ? epoch : undefined;
        const id = new URL(route.request().url()).searchParams.get('resident');
        const states = residents.map((resident, index) => ({
          ...residentPhase(resident, index, epoch, now, travelEpoch),
          income: 0, activities: 0, expenses: index === 0 && phase >= 235_000 ? 14 : 0,
          balance: index === 0 && phase >= 235_000 ? 106 : 120,
          souvenirs: index === 0 && phase >= 472_000 ? [{ item: 'wind-lion', copies: 1 }] : []
        })).filter(state => !id || state.id === id);
        const entries = id === 'resident-01' && phase >= 235_000 ? [{ amount: -14, label: '潮港紀念品 · 風獅爺', occurred: epoch + 235_000 }] : [];
        await route.fulfill({ json: { now, epoch, travelEpoch, states, entries } });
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
      const list = page.locator('#directory-list');
      const row = name === '人權海灘' ? list.locator('[data-value=beach]') : list.getByRole('button', { name: new RegExp(name) });
      const description = await row.innerText();
      await row.click();
      await page.getByRole('button', { name: interior ? '觀看室內' : '去現場看看', exact: true }).click();
      await page.waitForFunction(() => Number.parseInt(document.querySelector('#zoom-level').textContent) > 200);
      await page.locator('#map').scrollIntoViewIfNeeded();
      return description;
    }

    await load();
    await shot(`${stage}-overview`);
    if (stage === '0' || stage === '2') {
      await visit('東吳校園');
      await shot(`${stage}-campus`);
      await visit('台北 101 商場');
      await shot(`${stage}-tower`);
      await visit('社區消防局', true);
      await shot(`${stage}-fire-interior`);
    } else if (stage === '1') {
      assert.equal(await page.locator('.map-labels .island-pin:visible').count(), 11);
      await page.getByRole('button', { name: '縮小地圖', exact: true }).click();
      await page.getByRole('button', { name: '縮小地圖', exact: true }).click();
      assert.equal(await page.locator('.map-labels .island-pin:visible').count(), 11);
      await visit('人權海灘');
      await shot('1-beach');
    } else if (stage === '3') {
      await page.locator('#issue-list').getByRole('button', { name: /性別平等島/ }).click();
      await page.getByRole('button', { name: /台灣同性婚姻法施行/ }).click();
      const event = page.locator('#issue-detail .archive-detail');
      assert.equal(await event.locator('li').count(), 3);
      assert.equal(await event.getByRole('link').count(), 1);
      await shot('3-event');
      await page.getByRole('button', { name: '關閉議題', exact: true }).click();
      await page.getByRole('button', { name: '島民與設施', exact: true }).click();
      await page.locator('#directory-list').getByRole('button', { name: /金斯伯格/ }).click();
      assert.equal(await page.locator('#dialog .archive-timeline li').count(), 3);
      await shot('3-person');
      await page.keyboard.press('Escape');
      await visit('倫敦塔橋');
      await shot('3-bridge');
      await page.getByRole('button', { name: '島民與設施', exact: true }).click();
      await page.getByRole('button', { name: '公共設施', exact: true }).click();
      await page.locator('#directory-list').getByRole('button', { name: /遷徙共融候機室/ }).click();
      await page.getByRole('button', { name: '潮港海外島', exact: true }).click();
      await page.locator('#map').scrollIntoViewIfNeeded();
      await shot('3-okinawa');
    } else if (stage === '4') {
      phase = 0;
      await load();
      await page.getByRole('button', { name: '想法廣場', exact: true }).click();
      await page.getByRole('button', { name: '黃色小鴨船', exact: true }).click();
      await page.getByRole('button', { name: '跟隨交通工具', exact: true }).click();
      await page.locator('#map').scrollIntoViewIfNeeded();
      await shot('4-duck');
      phase = 115_000;
      await load();
      await page.getByRole('button', { name: '島民與設施', exact: true }).click();
      await page.getByRole('button', { name: '等待認領', exact: true }).click();
      await page.locator('#directory-list').getByRole('button', { name: /小滿/ }).click();
      await page.getByText('搭機前往潮港', { exact: true }).waitFor();
      await page.getByRole('button', { name: '跟著走', exact: true }).click();
      await page.locator('#map').scrollIntoViewIfNeeded();
      await shot('4-flight');
      phase = 226_000;
      await load();
      await visit('海陶工坊', true);
      await shot('4-shop');
      phase = 472_000;
      await load();
      await page.getByRole('button', { name: '島民與設施', exact: true }).click();
      await page.getByRole('button', { name: '等待認領', exact: true }).click();
      await page.locator('#directory-list').getByRole('button', { name: /小滿/ }).click();
      await page.getByRole('button', { name: '島幣帳本', exact: true }).click();
      await page.getByText('潮港紀念品 · 風獅爺', { exact: true }).waitFor();
      await page.getByText('房間陳列　風獅爺 × 1').waitFor();
      await shot('4-ledger');
      await page.getByRole('button', { name: '查看房間', exact: true }).click();
      await page.locator('#map').scrollIntoViewIfNeeded();
      await shot('4-room');
    } else if (stage === '5') {
      const toggle = page.getByRole('button', { name: /日夜/ });
      await visit('台北 101 商場');
      await shot('5-tower-day');
      await toggle.click();
      assert.equal(await toggle.getAttribute('aria-pressed'), 'true');
      await shot('5-tower-night');
      await visit('社區消防局', true);
      await shot('5-fire-night');
      await toggle.click();
      assert.equal(await toggle.getAttribute('aria-pressed'), 'false');
      await shot('5-fire-day');
      await page.evaluate(() => localStorage.setItem('scu-atlas-weather-sync', 'true'));
      daylight = false;
      await load();
      await page.waitForFunction(() => document.querySelector('[data-action="night"]').getAttribute('aria-pressed') === 'true');
      await shot('5-overview-night');
    }
    assert.deepEqual(errors, []);
    console.log(`District stage ${stage} ${device}: passed`);
    await page.close();
  }
} finally {
  await browser.close();
}
