import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
import * as THREE from 'three';
import { residents, representatives } from '../src/citizens.js';
import { walkLoop, walkPosition } from '../src/routes.js';
import { residentPhase } from '../src/life-data.js';
import { mapOffset, mapTarget, overviewHalfSize } from '../src/map-view.js';
const stage = process.argv[2] ?? '0';
const base = process.env.ATLAS_QA_URL ?? 'http://127.0.0.1:4173';
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE ?? '/usr/bin/chromium',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
});
await mkdir('artifacts/rebuild', { recursive: true });
try {
  for (const [size, viewport] of [['desktop', { width: 1440, height: 960 }], ['mobile', { width: 390, height: 844 }]]) {
    const page = await browser.newPage({ viewport, isMobile: size === 'mobile', hasTouch: size === 'mobile', reducedMotion: 'reduce' });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/api/weather', route => route.fulfill({ json: { city: '台北', temp: 24, code: 0, cloud: 0, isDay: true, rain: 0, wind: 7, fetchedAt: Date.now() } }));
    let fixtureTime = 352_500;
    if (stage === '4') {
      const now = Date.now();
      await page.clock.setFixedTime(now);
      await page.route('**/api/life', route => {
        const epoch = now - fixtureTime;
        return route.fulfill({ json: {
          epoch, now, states: residents.map((resident, index) => residentPhase(resident, index, epoch, now)), entries: []
        } });
      });
    }
    if (stage === '3') {
      for (const resource of ['life', 'residents', 'animals', 'promo']) {
        await page.route(`**/api/${resource}`, route => route.fulfill({ json: resource === 'life'
          ? { states: [], entries: [], epoch: 0, now: Date.now() } : { entries: [], records: [], items: [] } }));
      }
    }
    await page.goto(base, { waitUntil: 'domcontentloaded' });
    await page.locator('#viewport canvas').waitFor({ timeout: 18_000 });
    await page.evaluate(() => document.fonts.ready);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    if (stage === '1') {
      await page.getByRole('button', { name: '沿線列車' }).click();
      await page.getByText('沿線停靠站', { exact: true }).click();
      assert.equal(await page.locator('#dialog li').count(), 9);
      await page.getByRole('button', { name: '關閉', exact: true }).click();
      await page.getByRole('button', { name: '島民與設施' }).click();
      await page.getByRole('button', { name: '公共設施', exact: true }).click();
      await page.locator('#directory-list').getByRole('button', { name: /人權海灘/ }).click();
      await page.getByRole('button', { name: '去現場看看' }).click();
    }
    if (stage === '2') {
      const openMall = async () => {
        await page.getByRole('button', { name: '島民與設施' }).click();
        await page.getByRole('button', { name: '公共設施', exact: true }).click();
        await page.locator('#directory-list').getByRole('button', { name: /台北 101 商場/ }).click();
        await page.getByRole('link', { name: '台北 101 與台北 101 購物中心', exact: true }).waitFor();
      };
      await openMall();
      await page.getByRole('button', { name: '去現場看看' }).click();
      await page.waitForFunction(() => Number.parseInt(document.querySelector('#zoom-level').textContent) >= 340);
      await page.screenshot({ path: `artifacts/rebuild/2-tower-${size}.png` });
      await page.getByRole('button', { name: '返回全景', exact: true }).click();
      await openMall();
      await page.getByRole('button', { name: '觀看室內' }).click();
      await page.waitForFunction(() => Number.parseInt(document.querySelector('#zoom-level').textContent) >= 440);
    }
    if (stage === '4') {
      const contextCases = [
        ['tower', '台北 101 商場', '結帳', '觀看室內', 352_500],
        ['fire', '社區消防局', '消防車出庫前往演練區', '去現場看看', 13_000],
        ['police', '社區警察局', '確認特徵並協助領回物品', '去現場看看', 39_000]
      ];
      for (const [id, name, status, visit, time] of contextCases) {
        fixtureTime = time;
        if (id !== 'tower') await page.reload({ waitUntil: 'domcontentloaded' });
        await page.locator('#viewport canvas').waitFor();
        await page.getByRole('button', { name: '島民與設施' }).click();
        await page.getByRole('button', { name: '公共設施', exact: true }).click();
        await page.locator('#directory-list').getByRole('button', { name: new RegExp(name) }).click();
        await page.locator('#dialog [data-live-service]').filter({ hasText: status }).waitFor({ timeout: 8000 });
        await page.getByRole('button', { name: visit, exact: true }).click();
        await page.locator('#model-controls [data-live-service]').filter({ hasText: status }).waitFor();
        await page.waitForFunction(level => Number.parseInt(document.querySelector('#zoom-level').textContent) >= level, visit === '觀看室內' ? 440 : 340);
        await page.screenshot({ path: `artifacts/rebuild/4-${id}-${size}.png` });
      }
    }
    if (stage === '3') {
      const zoom = page.locator('#zoom-level');
      assert.equal(await zoom.textContent(), '100%');
      assert.equal(await page.locator('.map-labels .island-pin:visible').count(), 11);
      assert.equal(await page.locator('.map-labels .place-pin:visible').count(), 0);
      await page.locator('#viewport canvas').scrollIntoViewIfNeeded();
      const rect = await page.locator('#viewport canvas').boundingBox();
      const half = overviewHalfSize(rect.width / rect.height);
      const aspect = rect.width / rect.height;
      const camera = new THREE.OrthographicCamera(-half * aspect, half * aspect, half, -half, .1, 950);
      camera.position.copy(mapTarget).add(mapOffset);
      camera.lookAt(mapTarget);
      camera.updateMatrixWorld();
      let clicked = false;
      for (const [i, person] of residents.entries()) {
        const position = walkPosition(walkLoop(person.island), ((representatives.length + i) * .22) % 1);
        position.y += person.usesWheelchair ? .73 : .87;
        position.project(camera);
        const x = rect.x + (position.x + 1) * rect.width / 2 + (size === 'mobile' ? 12 : 4);
        const y = rect.y + (1 - position.y) * rect.height / 2;
        if (!await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.nodeName === 'CANVAS', [x, y])) continue;
        if (size === 'mobile') await page.touchscreen.tap(x, y);
        else await page.mouse.click(x, y);
        if (await page.getByText('目前行程', { exact: true }).isVisible()) { clicked = true; break; }
        if (await page.locator('#dialog[open]').count()) await page.getByRole('button', { name: '關閉', exact: true }).click();
        const closeIsland = page.getByRole('button', { name: '關閉議題' });
        if (await closeIsland.isVisible()) {
          await closeIsland.click();
          await page.locator('#map-controls [data-action=reset]').click();
        }
      }
      assert.ok(clicked, 'A resident must be selectable in the full overview');
      assert.equal(await zoom.textContent(), '100%');
      await page.screenshot({ path: `artifacts/rebuild/3-resident-${size}.png` });
      await page.getByRole('button', { name: '關閉', exact: true }).click();
      const enlarge = page.getByRole('button', { name: '放大地圖' });
      await enlarge.click();
      await enlarge.click();
      await page.locator('.hub-pin').waitFor({ timeout: 8000 });
      assert.ok(await page.locator('.map-labels button:visible').count() < 20);
    }
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await page.screenshot({ path: `artifacts/rebuild/${stage}-${size}.png`, timeout: 25_000 });
    assert.deepEqual(errors, []);
    console.log(`Stage ${stage} ${size}: passed`);
    await page.close();
  }
} finally { await browser.close(); }
