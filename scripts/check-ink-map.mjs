import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
import { tour } from '../src/content.js';
import { mainMapIslands } from '../src/islands.js';

const base = new URL(process.env.ATLAS_QA_URL ?? 'http://127.0.0.1:4196');
const proxy = base.protocol === 'https:' && process.env.HTTPS_PROXY
  ? { server: new URL(process.env.HTTPS_PROXY).origin } : undefined;
const test3D = process.env.ATLAS_QA_3D === '1';
const shots = process.env.ATLAS_QA_SCREENSHOTS;
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE ?? '/usr/bin/chromium', proxy,
  args: ['--no-sandbox', ...(test3D ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--disable-webgl'])]
});
const button = (page, name) => page.getByRole('button', { name, exact: true });

async function tools(page) {
  const toggle = page.locator('#collapse-tools');
  if (await toggle.getAttribute('aria-expanded') === 'false') await toggle.press('Enter');
  return page.getByRole('combobox', { name: '地圖樣式', exact: true });
}

async function check(width, height, reduced) {
  const mobile = width < 500;
  const context = await browser.newContext({ viewport: { width, height }, isMobile: mobile, hasTouch: mobile,
    ignoreHTTPSErrors: Boolean(proxy), reducedMotion: reduced ? 'reduce' : 'no-preference' });
  try {
    await context.addInitScript(({ mobile }) => {
      const styleKey = 'scu-atlas-map-style-v1';
      if (!localStorage.getItem(styleKey)) localStorage.setItem(styleKey, JSON.stringify('ink'));
      if (mobile) localStorage.setItem('scu-atlas-access-v1', JSON.stringify({ size: 'extra', contrast: true }));
    }, { mobile });
    await context.route('**/api/**', route => {
      const now = Date.now();
      const path = new URL(route.request().url()).pathname;
      return route.fulfill({ json: {
        '/api/residents': { records: [] }, '/api/animals': { records: [] },
        '/api/life': { states: [], now, epoch: now, travelEpoch: now },
        '/api/promo': { items: [], screenItems: [] },
        '/api/plaza': { entries: [{ id: 1, nickname: '訪客', island: 'gender', message: '測試留言', created: now, replies: 0 }] },
        '/api/weather': { city: '台北', temp: 24, code: 2, isDay: true, cloud: 25, rain: 0, wind: 8, fetchedAt: now }
      }[path] ?? {} });
    });
    const page = await context.newPage();
    page.setDefaultTimeout(test3D ? 60000 : 12000);
    const errors = [], worldLoads = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('request', request => { if (/\/assets\/world-[^/]+\.js/.test(request.url())) worldLoads.push(request.url()); });
    const map = page.locator('#map');
    const railButton = button(map, '沿線列車');
    const return3D = button(map, '回到 3D');
    const view = page.getByRole('region', { name: '山水長卷', exact: true });
    const scroll = () => view.evaluate(element => element.scrollLeft);
    const pin = id => view.locator(`[data-ink-island="${id}"]`);
    const animated = expected => page.waitForFunction(expected =>
      document.querySelector('#ink-view').hasAttribute('data-ink-animated') === expected, expected);
    const heading = name => page.getByRole('heading', { name, exact: true });
    await page.goto(base.href, { waitUntil: 'domcontentloaded' });
    await view.waitFor();
    await view.locator('.ink-status').waitFor({ state: 'hidden' });
    assert.deepEqual(await view.locator('.ink-panels img').evaluateAll(images => images.map(image => image.naturalWidth)), [724, 724, 724]);
    assert.deepEqual(await view.getByRole('button').allTextContents(), [...mainMapIslands.map(island => island.name.replace(/島$/, '篇')), '萬國人權館']);
    assert.deepEqual(worldLoads, []);
    assert.equal(await map.locator('#viewport').isVisible(), false);

    const shortcut = page.locator('.intro-buttons [data-action="switch-map-style"]');
    assert.equal(await shortcut.textContent(), '回到 3D');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    assert.equal(await railButton.isVisible(), false);
    await return3D.waitFor();
    await page.locator('.study-routes').getByRole('button', { name: '十一篇導覽' }).waitFor();
    await button(map, '篇章索引').press('Enter');
    const list = map.locator('#issue-list');
    await map.getByRole('heading', { name: '篇章索引' }).waitFor();
    const search = map.locator('#search');
    for (const name of ['性別平等篇', '性別平等島']) {
      await search.fill(name);
      assert.deepEqual(await list.locator('strong').allTextContents(), ['性別平等篇']);
    }
    await search.fill('');
    await button(map, '關閉議題索引').press('Enter');

    if (mobile) {
      assert.deepEqual(await pin('soochow').evaluate(element => {
        const css = getComputedStyle(element);
        return [css.color, css.backgroundColor, css.fontSize];
      }), ['rgb(11, 23, 44)', 'rgb(255, 255, 255)', '18px']);
      await animated(false);
      const picker = await tools(page);
      assert.equal(await picker.inputValue(), 'ink');
      assert.ok(await button(map, '已減少行人動態').isDisabled());
      await button(map, '收合地圖工具').press('Enter');
    } else {
      await animated(true);
      const desktopWalker = view.locator('.ink-walker').first();
      const initial = await desktopWalker.evaluate(element => element.style.left);
      await page.waitForFunction(initial => document.querySelector('.ink-walker').style.left !== initial, initial);
      await tools(page);
      await button(map, '暫停畫中行人').press('Enter');
      await animated(false);
      const paused = await desktopWalker.evaluate(element => element.style.left);
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      assert.equal(await desktopWalker.evaluate(element => element.style.left), paused);
      await button(map, '播放畫中行人').press('Enter');
      await animated(true);
      await button(map, '收合地圖工具').press('Enter');
    }
    if (shots) {
      await mkdir(shots, { recursive: true });
      await map.screenshot({ path: `${shots}/ink-${width}.png` });
    }

    await view.press('Home');
    const campus = await scroll();
    await view.press('ArrowRight');
    assert.ok(await scroll() > campus, 'ArrowRight moves the scroll');
    await view.press('Home');
    assert.equal(await scroll(), campus);
    if (mobile) {
      const area = await view.boundingBox();
      const cdp = await context.newCDPSession(page);
      const y = area.y + area.height * .57;
      const touch = (type, x) => cdp.send('Input.dispatchTouchEvent',
        { type, touchPoints: x === undefined ? [] : [{ x, y }] });
      await touch('touchStart', area.x + area.width * .80);
      for (const step of [.68, .53, .36, .20]) await touch('touchMove', area.x + area.width * step);
      await touch('touchEnd');
      await page.waitForFunction(campus => document.querySelector('#ink-view').scrollLeft > campus + 20, campus);
    } else {
      const area = await view.boundingBox();
      const y = area.y + area.height * .61;
      await page.mouse.move(area.x + area.width * .67, y);
      await page.mouse.down();
      await page.mouse.move(area.x + area.width * .53, y, { steps: 6 });
      await page.mouse.up();
      assert.ok(await scroll() > campus + 20, 'pointer drag moves the scroll');
    }
    await view.press('Home');
    if (mobile) await pin('soochow').tap();
    else await pin('soochow').click();
    await heading('東吳人權學程').waitFor();
    assert.equal(await pin('soochow').getAttribute('aria-current'), 'true');
    await map.getByRole('button', { name: /從課堂走進篇章/ }).press('Enter');
    await button(map.locator('#issue-detail'), '司法正義篇').waitFor();
    await button(map, '回到篇章').press('Enter');
    await button(page, '關閉議題').press('Enter');
    await pin('plaza').press('Enter');
    const plaza = page.getByRole('dialog', { name: '想法廣場', exact: true });
    await plaza.locator('#plaza-form').waitFor();
    assert.equal(await plaza.locator('#plaza-filter option[value="gender"]').textContent(), '性別平等篇');
    await plaza.locator('#plaza-feed header').getByText('性別平等篇', { exact: true }).waitFor();
    await animated(false);
    await button(plaza, '關閉').press('Enter');
    if (!reduced) await animated(true);

    await map.locator('.map-full-toggle').press('Enter');
    await page.locator('#map.is-full-map[data-map-style="ink"]').waitFor();
    assert.equal(await (await tools(page)).inputValue(), 'ink');
    await button(map, '收合地圖工具').press('Enter');
    await button(map, '開始十一篇導覽').press('Enter');
    for (const id of tour) {
      const island = mainMapIslands.find(item => item.id === id);
      await heading(island.name.replace(/島$/, '篇')).waitFor();
      assert.match(await map.locator('#tour-progress').textContent(), /^十一篇導覽/);
      assert.equal(await pin(id).getAttribute('aria-current'), 'true');
      const next = map.locator('[data-action="tour-next"]');
      if (id === 'transitional-justice') {
        assert.match(await next.textContent(), /略過本展/);
        await animated(false);
      }
      await next.press('Enter');
    }
    await map.locator('#issue-detail').waitFor({ state: 'hidden' });
    await map.locator('.map-full-toggle').press('Enter');
    await page.locator('#map:not(.is-full-map)').waitFor();
    await page.goto(new URL('#housing', base).href, { waitUntil: 'domcontentloaded' });
    await heading('居住權利篇').waitFor();
    await page.reload({ waitUntil: 'domcontentloaded' });
    await heading('居住權利篇').waitFor();
    assert.equal(await pin('housing').getAttribute('aria-current'), 'true');
    await page.goto(new URL('#text', base).href, { waitUntil: 'domcontentloaded' });
    await page.locator('#text-content').waitFor();
    await button(page, '回到地圖').press('Enter');
    await view.waitFor();
    assert.deepEqual(worldLoads, []);

    if (test3D && !mobile) {
      await page.goto(new URL('#gender', base).href, { waitUntil: 'domcontentloaded' });
      await button(page, '以 3D 查看模型').press('Enter');
      await map.locator('#model-picker').waitFor();
      await heading('性別平等島').waitFor();
      await map.locator('#viewport canvas').waitFor({ timeout: 40_000 });
      await map.locator('#world-status').waitFor({ state: 'hidden', timeout: 60_000 });
      assert.equal(await map.locator('#model-picker').inputValue(), 'gender');
      assert.equal(await view.isVisible(), false);
      assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('scu-atlas-map-style-v1'))), 'ink');
      await (await tools(page)).selectOption('ink');
      await view.waitFor();
      assert.equal(await map.locator('#viewport').isVisible(), false);
      assert.equal(await pin('gender').getAttribute('aria-current'), 'true');
      assert.equal(worldLoads.length, 1);
      await return3D.press('Enter');
      await railButton.press('Enter');
      const rail = page.getByRole('dialog', { name: '人權海岸線', exact: true });
      await button(rail, '跟隨小火車').press('Enter');
      await page.locator('#map[data-map-style="3d"] canvas').waitFor();
      await shortcut.press('Enter');
      await view.waitFor();
      assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('scu-atlas-map-style-v1'))), 'ink');
      await page.locator('.main-nav').getByRole('button', { name: '居民與設施', exact: true }).press('Enter');
      await button(page, '公共設施').press('Enter');
      await page.locator('[data-community="place"][data-value="tower"]').press('Enter');
      await button(page, '以 3D 觀看室內').press('Enter');
      await map.locator('#floor-picker').waitFor();
      assert.equal(await view.isVisible(), false);
    }

    if (await map.getAttribute('data-map-style') === '3d') await shortcut.press('Enter');
    await view.waitFor();
    assert.equal(await shortcut.textContent(), '回到 3D');
    if (mobile) await shortcut.tap();
    else await shortcut.click();
    await page.locator('#map[data-map-style="3d"]').waitFor();
    assert.equal(await shortcut.textContent(), '山水長卷');
    if(!test3D){
      // This fixture explicitly disables WebGL. The toolbar stays inert
      // during failure, and the fallback must work from the keyboard.
      const fallback=map.locator('#world-status button:focus');
      await fallback.waitFor();
      await fallback.press('Enter');
      await view.waitFor();
      assert.equal(await shortcut.textContent(),'回到 3D');
      assert.equal(await map.locator('.map-overview').evaluate(el=>el===document.activeElement),true);
      assert.deepEqual(errors,[]);
      console.log(width,'ink map, keyboard reading and WebGL failure recovery passed');
      return;
    }
    assert.ok(await page.evaluate(()=>document.activeElement.matches('#world-status,.map-overview')));
    await map.locator('#world-status').waitFor({state:'hidden',timeout:60000});
    assert.equal(await map.locator('.map-overview').evaluate(element => element === document.activeElement), true);
    await shortcut.press('Enter');
    await view.waitFor();
    assert.equal(await shortcut.textContent(), '回到 3D');
    await map.locator('.map-full-toggle').press('Enter');
    await page.locator('#map.is-full-map[data-map-style="ink"]').waitFor();
    assert.equal(await railButton.isVisible(), false);
    if (mobile) await return3D.tap();
    else await return3D.click();
    await page.locator('#map.is-full-map[data-map-style="3d"]').waitFor();
    await railButton.waitFor();
    await button(map, '開始十一島導覽').waitFor();
    await button(map.locator('.map-footer'), '議題索引').waitFor();
    assert.equal(await return3D.isVisible(), false);
    assert.equal(await map.locator('.map-overview').evaluate(element => element === document.activeElement), true);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.locator('#map[data-map-style="3d"]').waitFor();
    await railButton.waitFor({timeout:60000});
    assert.equal(await shortcut.textContent(), '山水長卷');
    assert.deepEqual(errors, []);
    console.log(`${width}×${height}: long scroll, movement, access, discussion, twelve tour stops and persisted state passed`);
  } finally { await context.close(); }
}

try {
  await check(1440, 960, false);
  await check(320, 720, true);
} finally { await browser.close(); }
