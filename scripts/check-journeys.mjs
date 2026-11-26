import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { chromium } from 'playwright';
import { islands } from '../src/islands.js';

const require = createRequire(import.meta.url);
const axeSource = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const base = process.env.ATLAS_QA_URL ?? 'http://127.0.0.1:4173';
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE ?? '/usr/bin/chromium',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
});
const weather = { city: '台北', temp: 24, code: 2, isDay: true, cloud: 25, rain: 0, wind: 8, modelTime: '2026-11-24T13:00', fetchedAt: Date.now() };
const cases = [
  ['desktop', { width: 1440, height: 960 }, false],
  ['mobile', { width: 390, height: 844 }, true]
];

async function audit(page, name) {
  await page.evaluate(axeSource);
  const violations = await page.evaluate(async () => {
    const result = await globalThis.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa'] } });
    return result.violations.map(({ id, nodes }) => ({ id, nodes: nodes.map(node => node.target) }));
  });
  assert.deepEqual(violations, [], name);
}

async function journey(name, viewport, isMobile) {
  const context = await browser.newContext({ viewport, isMobile, hasTouch: isMobile, reducedMotion: 'reduce', deviceScaleFactor: 1 });
  await context.route('**/api/weather', route => route.fulfill({ json: weather }));
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  try {
    await page.goto(base, { waitUntil: 'domcontentloaded' });
    await page.locator('#viewport canvas').waitFor({ timeout: 18_000 });
    await page.evaluate(() => document.fonts.ready);
    await audit(page, name + ' map');
    await page.screenshot({ path: `artifacts/final-${name}.png` });
    await page.locator('#search').fill('同性婚姻');
    assert.equal(await page.locator('.issue-row').count(), 1);
    await page.locator('.issue-row').first().click();
    await page.getByRole('heading', { name: '性別平等島', exact: true }).waitFor();
    await page.getByRole('button', { name: '收藏島嶼' }).click();
    await page.getByRole('button', { name: '展開島嶼模型' }).click();
    await page.waitForURL('**/#model-gender');
    await page.locator('.satellite-pin').first().waitFor({ state: 'attached' });
    assert.equal(await page.locator('.satellite-pin').count(), 4);
    await page.locator('#issue-detail [data-node="0"]').click();
    await page.getByRole('heading', { name: '台灣同性婚姻法施行' }).waitFor();
    await page.getByRole('link', { name: /司法院釋字第七四八號解釋施行法/ }).waitFor();
    await page.keyboard.press('Escape');
    await page.locator('#model-picker').selectOption('children');
    await page.getByRole('heading', { name: '兒童權利島', exact: true }).waitFor();
    await page.screenshot({ path: `artifacts/model-${name}.png` });
    await page.getByRole('button', { name: '返回全景', exact: true }).click();
    await page.locator('[data-filter="saved"]').click();
    assert.equal(await page.locator('.issue-row').count(), 1);
    await page.getByRole('button', { name: '清除', exact: true }).click();
    assert.equal(await page.locator('#progress-count').textContent(), '0 / 11');
    await page.getByRole('button', { name: '復原', exact: true }).click();
    assert.equal(await page.locator('#progress-count').textContent(), '2 / 11');
    await page.locator('[data-filter="all"]').click();
    await page.locator('#search').fill('');

    await page.getByRole('button', { name: '開始十一島導覽' }).click();
    await page.getByText('十一島導覽 出發點', { exact: true }).waitFor();
    for (let index = 1; index <= 11; index++) {
      await page.locator('[data-action="tour-next"]').click();
      await page.getByText(`第 ${index} / 11 站`, { exact: false }).waitFor();
    }
    await page.getByRole('button', { name: '結束導覽' }).click();
    assert.equal(await page.locator('#issue-detail').isVisible(), false);

    await page.locator('#collapse-tools').click();
    await page.getByRole('button', { name: '繼續活動' }).click();
    await page.getByRole('button', { name: '暫停活動' }).click();
    await page.getByRole('button', { name: '島名', exact: true }).click();
    assert.equal(await page.locator('.hub-pin').isVisible(), false);
    await page.getByRole('button', { name: '島名', exact: true }).click();
    const [heading, tools] = await Promise.all([page.locator('.map-overview').boundingBox(), page.locator('#tool-dock').boundingBox()]);
    assert.ok(tools.y >= heading.y + heading.height && Math.abs(tools.x - heading.x) < 2);
    await page.getByRole('button', { name: '收合地圖工具', exact: true }).click();
    assert.equal(await page.locator('#tool-panel').isVisible(), false);

    await page.getByRole('button', { name: '無障礙', exact: true }).click();
    await page.getByLabel('高對比配色').check();
    await page.getByLabel('閱讀字級').selectOption('extra');
    await page.getByLabel('開啟純文字探索').check();
    await page.getByRole('button', { name: '套用設定' }).click();
    await page.locator('#text-view:not([hidden])').waitFor();
    assert.equal(await page.locator('#text-content .text-node').count(), 44);
    assert.equal(await page.locator('#text-content #text-people h3').count(), 26);
    assert.equal(await page.locator('body.high-contrast').count(), 1);
    await audit(page, name + ' enlarged text');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.locator('#text-view:not([hidden])').waitFor();
    assert.equal(await page.locator('canvas').count(), 0);
    await page.getByRole('button', { name: '回到地圖' }).click();
    await page.locator('canvas').waitFor({ timeout: 18_000 });
    if (name === 'desktop') for (const island of islands) {
      const response = await page.goto(base + '/#' + island.id, { waitUntil: 'domcontentloaded' });
      if (response) assert.ok(response.ok());
      await page.getByRole('heading', { name: island.name, exact: true }).waitFor();
      assert.equal(await page.locator('#issue-detail [data-node]').count(), 4);
    }
    assert.deepEqual(errors, []);
    console.log(`${name}: search, bookmarking, tracking, model, tour, controls, a11y and text startup passed.`);
  } finally { await context.close(); }
}

try {
  for (const info of cases) await journey(...info);
  const noGPU = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  await noGPU.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return /webgl/i.test(type) ? null : getContext.call(this, type, ...args);
    };
  });
  const noGPUPage = await noGPU.newPage();
  await noGPUPage.goto(base);
  await noGPUPage.getByRole('button', { name: '開啟純文字探索' }).click();
  assert.equal(await noGPUPage.locator('#text-content .text-node').count(), 44);
  await noGPU.close();
  const noJS = await browser.newContext({ javaScriptEnabled: false });
  const staticPage = await noJS.newPage();
  const response = await staticPage.goto(base + '/text.html#text-migration');
  assert.ok(response.ok());
  assert.equal(await staticPage.locator('.text-node').count(), 44);
  await staticPage.getByRole('heading', { name: '遷徙共融島', exact: true }).waitFor();
  console.log('WebGL fallback and independently rendered, JavaScript-free text atlas passed.');
  await noJS.close();
} finally { await browser.close(); }
