import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { resolve, sep } from 'node:path';
import { chromium } from 'playwright';
import { districtDesigns } from '../src/district-designs.js';
import { islands } from '../src/islands.js';

const base = 'http://atlas-district.test';
const assets = resolve('dist');
const folder = resolve('artifacts/v9/03-verification/逐島近景');
await mkdir(folder, { recursive: true });
const placeIds = {
  'airport-island': 'airport', 'care-island': 'hospital', 'learning-island': 'court', 'leisure-island': 'garden',
  'civic-services-island': 'police', 'mall-island': 'tower', 'housing-services-island': 'villa',
  'harbor-island': 'harbor', 'beach-island': 'beach', okinawa: 'airport'
};
const humanRightsIslands = new Set(islands.map(item => item.id));
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE ?? '/usr/bin/chromium',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage({ viewport: { width: 1180, height: 850 }, reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', item => {
    if (item.type() === 'error' && /WebGL|THREE|shader/i.test(item.text())) errors.push(item.text());
  });
  const now = Date.parse('2026-11-25T04:30:00Z');
  const fixtures = {
    '/api/weather': { cloud: 24, isDay: true, temp: 24, code: 2, rain: 0, wind: 8, windDirection: 242,
      sunrise: '2026-11-25T06:18', sunset: '2026-11-25T17:08', fetchedAt: now },
    '/api/life': { now, epoch: now, states: [], entries: [] },
    '/api/promo': { items: [], canSignIn: false, canManage: false },
    '/api/animals': { records: [] }, '/api/residents': { records: [] }, '/api/plaza': { entries: [] }
  };
  await page.clock.setFixedTime(now);
  await page.route(base + '/**', route => {
    const url = new URL(route.request().url());
    if (url.pathname in fixtures) return route.fulfill({ json: fixtures[url.pathname] });
    const path = resolve(assets, url.pathname === '/' ? 'index.html' : '.' + decodeURIComponent(url.pathname));
    return path.startsWith(assets + sep) ? route.fulfill({ path }) : route.abort();
  });
  await page.goto(base);
  await page.locator('#viewport canvas').waitFor();
  const button = name => page.getByRole('button', { name, exact: true });
  const map = page.locator('#map');
  const shots = Object.keys(districtDesigns);
  for (const [index, id] of shots.entries()) {
    await button('探索地圖').click();
    if (humanRightsIslands.has(id)) {
      await page.locator(`#issue-list [data-island="${id}"]`).click();
      await button('放大地圖').click();
    } else if (id === 'promo-island') await button('宣傳看板').click();
    else if (id === 'plaza') {
      await page.locator('.main-nav').getByRole('button', { name: '想法廣場' }).click();
      await button('前往想法廣場').click();
    } else {
      await button('島民與設施').click();
      await button('公共設施').click();
      await page.locator(`#directory-list [data-value="${placeIds[id]}"]`).click();
      await button(id === 'okinawa' ? '潮港海外島' : '去現場看看').click();
    }
    await map.scrollIntoViewIfNeeded();
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await map.screenshot({ path: resolve(folder, `${String(index + 1).padStart(2, '0')}-${id}.png`) });
  }
  assert.equal(shots.length, 23);
  assert.deepEqual(errors, []);
  console.log(`Captured ${shots.length} districts through the public map controls`);
} finally {
  await browser.close();
}
