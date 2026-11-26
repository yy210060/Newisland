import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';

const stage = process.argv[2] ?? '0';
const base = process.env.ATLAS_QA_URL ?? 'http://127.0.0.1:4173';
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE ?? '/usr/bin/chromium',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
});
await mkdir('artifacts/revision', { recursive: true });
const weather = { city: '台北', temp: 24, code: 0, cloud: 0, isDay: true, rain: 0, wind: 7, fetchedAt: Date.now() };
try {
  for (const [size, viewport] of [['desktop', { width: 1440, height: 960 }], ['mobile', { width: 390, height: 844 }]]) {
    const page = await browser.newPage({ viewport, isMobile: size === 'mobile', hasTouch: size === 'mobile', reducedMotion: 'reduce' });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/api/weather', route => route.fulfill({ json: weather }));
    await page.goto(base, { waitUntil: 'domcontentloaded' });
    await page.locator('#viewport canvas').waitFor({ timeout: 18_000 });
    await page.evaluate(() => document.fonts.ready);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    if (stage === '1') {
      await page.getByRole('button', { name: '島民與設施' }).click();
      await page.getByRole('button', { name: '等待認領', exact: true }).click();
      await page.locator('#directory-list .directory-row').first().click();
      await page.getByRole('button', { name: '認領這位居民' }).click();
      assert.equal(await page.locator('#claim-form [name="mobility"]').count(), 0);
      await page.getByLabel('雨天裝備').waitFor();
    } else if (stage === '2') {
      await page.getByRole('button', { name: '沿線列車' }).click();
      await page.getByText('沿線停靠站', { exact: true }).click();
      assert.equal(await page.locator('#dialog li').count(), 9);
      await page.getByRole('button', { name: '看看穿山隧道' }).click();
      await page.locator('#dialog').waitFor({ state: 'hidden' });
    } else if (stage === '3') {
      await page.getByRole('button', { name: '想法廣場', exact: true }).click();
      await page.getByRole('heading', { name: '想法廣場', exact: true }).waitFor();
      await page.getByRole('button', { name: '前往廣場外島' }).click();
      await page.locator('#dialog').waitFor({ state: 'hidden' });
    } else if (stage === '4') {
      await page.getByRole('button', { name: '島民與設施' }).click();
      await page.getByRole('button', { name: '公共設施', exact: true }).click();
      for (const name of ['人權海灘', '海灣漁港島', '晨光住宅大樓', '海風住宅大樓', '海灣共創辦公樓']) {
        await page.locator('#directory-list').getByRole('button', { name: new RegExp(name) }).waitFor();
      }
      await page.locator('#directory-list').getByRole('button', { name: /人權海灘/ }).click();
      await page.getByRole('heading', { name: '人權海灘', exact: true }).waitFor();
      await page.getByRole('button', { name: '去現場看看', exact: true }).click();
    } else if (stage === '5') {
      await page.getByRole('button', { name: '宣傳看板', exact: true }).click();
      await page.locator('#promo-panel').waitFor();
    }
    await page.screenshot({ path: `artifacts/revision/${stage}-${size}.png`, timeout: 25_000 });
    assert.deepEqual(errors, []);
    console.log(`Stage ${stage} ${size}: passed`);
    await page.close();
  }
} finally { await browser.close(); }
