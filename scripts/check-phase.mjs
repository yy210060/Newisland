import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const phase = Number(process.argv[2] ?? '0');
const base = process.env.ATLAS_QA_URL ?? 'http://127.0.0.1:4173';
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE ?? '/usr/bin/chromium',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
});
await mkdir('artifacts', { recursive: true });

try {
  await Promise.all([
    ['desktop', { width: 1440, height: 960 }, false],
    ['mobile', { width: 390, height: 844 }, true]
  ].map(async ([name, viewport, isMobile]) => {
    const page = await browser.newPage({ viewport, isMobile, hasTouch: isMobile, deviceScaleFactor: 1, reducedMotion: 'reduce' });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    try {
      await page.goto(base, { waitUntil: 'domcontentloaded' });
      await page.locator('#viewport canvas').waitFor({ timeout: 18000 });
      const expected = phase === 0 ? 2 : 11;
      assert.equal(await page.locator('canvas').count(), 1);
      assert.equal(await page.locator('.island-pin:visible').count(), 0);
      assert.equal(await page.locator('.issue-row').count(), expected);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
      await page.screenshot({ path: `artifacts/${phase}-${name}.png`, timeout: 22000 });
      await page.getByRole('button', { name: '放大地圖', exact: true }).click();
      await page.getByRole('button', { name: '群島全景', exact: true }).click();
      await page.getByRole('button', { name: '放大地圖', exact: true }).click();
      await page.getByRole('button', { name: '放大地圖', exact: true }).click();
      await page.locator('.island-pin.hub-pin').click();
      if (phase < 3) await page.getByRole('dialog').waitFor();
      else await page.getByRole('heading', { name: '東吳人權學程', exact: true }).waitFor();
      assert.deepEqual(errors, []);
      console.log(`Phase ${phase} ${name}: ${expected} islands, map controls, selection and layout passed`);
    } finally { await page.close(); }
  }));
} finally { await browser.close(); }
