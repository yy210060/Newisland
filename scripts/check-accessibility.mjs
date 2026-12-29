import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { chromium } from 'playwright';
import { tour } from '../src/content.js';
import { islandById } from '../src/islands.js';

const require = createRequire(import.meta.url);
const base = process.env.ATLAS_QA_URL ?? 'http://127.0.0.1:4173';
const proxy = new URL(base).protocol === 'https:' && process.env.HTTPS_PROXY
  ? { server: new URL(process.env.HTTPS_PROXY).origin }
  : undefined;
const screenshots = process.env.ATLAS_QA_SCREENSHOTS;
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE ?? '/usr/bin/chromium',
  proxy,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
});

const promo = {
  items: [
    { id: 'campus', title: '校園海報', src: '/guide/campus.webp', kind: 'image', seconds: 1 },
    { id: 'plaza', title: '廣場海報', src: '/guide/plaza.webp', kind: 'image', seconds: 1 }
  ],
  screenItems: [{ id: 'video', title: '宣傳影片', src: '/qa/fixture.mp4', kind: 'video' }]
};
const weather = { city: '台北', temp: 24, code: 2, isDay: true, cloud: 25, rain: 0, wind: 8, fetchedAt: Date.now() };

async function open({ width, height, mobile = false }) {
  const context = await browser.newContext({ viewport: { width, height }, isMobile: mobile, hasTouch: mobile,
    reducedMotion: 'reduce', ignoreHTTPSErrors: Boolean(proxy) });
  await context.route('**/qa/fixture.mp4', route => route.abort());
  await context.route('**/api/**', route => {
    if (route.request().method() !== 'GET') return route.abort();
    const path = new URL(route.request().url()).pathname;
    return route.fulfill({ json: {
      '/api/promo': promo, '/api/weather': weather, '/api/plaza': { entries: [] },
      '/api/residents': { records: [] }, '/api/animals': { records: [] },
      '/api/life': { states: [], now: Date.now(), epoch: Date.now(), travelEpoch: Date.now() }
    }[path] ?? {} });
  });
  return context;
}

async function focused(page, selector) {
  await page.locator(selector + ':focus').waitFor({ timeout: 8_000 });
}

async function save(page, name) {
  if (!screenshots) return;
  await mkdir(screenshots, { recursive: true });
  await page.screenshot({ path: screenshots + '/' + name + '.png' });
}

async function audit(page) {
  await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
  const issues = await page.evaluate(async () => {
    const result = await globalThis.axe.run({ runOnly: { type: 'tag', values: [
      'wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'
    ] } });
    return result.violations.map(({ id, nodes }) => [id, nodes.map(node => node.target)]);
  });
  assert.deepEqual(issues, []);
}

async function mobileHotline(page) {
  const link = page.locator('#issue-detail .content-notice:visible, #text-transitional-justice .content-notice:visible')
    .getByRole('link', { name: '1925', exact: true });
  assert.equal(await link.getAttribute('href'), 'tel:1925');
  const session = await page.context().newCDPSession(page);
  await session.send('Page.enable');
  let timeout;
  try {
    const requested = new Promise((resolve, reject) => {
      timeout = setTimeout(() => reject(new Error('The tap did not request a telephone URL')), 5000);
      session.on('Page.frameRequestedNavigation', event => {
        if (event.reason === 'anchorClick' && event.url.startsWith('tel:')) resolve(event.url);
      });
    });
    const [url] = await Promise.all([requested, link.tap()]);
    assert.equal(url, 'tel:1925');
  } finally {
    clearTimeout(timeout);
    await session.detach();
  }
}

async function guidedTour(page) {
  const frame = page.viewportSize().width < 600 ? 'mobile' : 'desktop';
  const start = page.locator('#map.is-full-map [data-action="tour"]');
  const progress = page.locator('#tour-progress');
  const previous = page.getByRole('button', { name: '上一站', exact: true });
  const next = page.locator('[data-action="tour-next"]');
  await start.press('Enter');
  assert.match(await progress.textContent(), /出發點/);
  assert.equal(await page.locator('#issue-title').textContent(), '東吳人權學程');
  assert.equal(await previous.isDisabled(), true);
  await next.press('Enter');
  await previous.press('Enter');
  assert.match(await progress.textContent(), /出發點/);
  for (const [index, id] of tour.slice(1).entries()) {
    await next.press('Enter');
    assert.match(await progress.textContent(), new RegExp(`第 ${index + 1} / 11 站`));
    assert.equal(await page.locator('#issue-title').textContent(), islandById.get(id).name);
    if (id === 'transitional-justice') {
      await focused(page, '#issue-title');
      await page.locator('#viewport[data-memorial-view]').waitFor();
      assert.match(await page.locator('.content-notice:visible').textContent(), /國家暴力、政治迫害與喪親/);
      assert.match(await next.textContent(), /略過本展/);
      const tracked = await page.evaluate(() => JSON.parse(localStorage.getItem('scu-atlas-progress-v1')));
      assert.ok(!tracked.visited.includes(id) && !tracked.saved.includes(id));
      await next.press('Enter');
      await focused(page, '#issue-title');
      assert.equal(await page.locator('#issue-title').textContent(), '言論自由島');
      assert.equal(await page.locator('#viewport[data-memorial-view]').count(), 0);
      const footprint = await page.locator('#progress-count').textContent();
      await previous.press('Enter');
      await focused(page, '#issue-title');
      await page.locator('#viewport[data-memorial-view]').waitFor();
      await page.locator('#promo-strip').waitFor({ state: 'hidden' });
      assert.equal(await page.locator('#progress-count').textContent(), footprint);
      await save(page, `${frame}-memorial-entrance`);
      await page.getByRole('button', { name: '閱讀展覽' }).press('Enter');
      await audit(page);
      await page.getByRole('button', { name: '檔案閱覽館 · 雷震' }).press('Enter');
      const dialog = page.getByRole('dialog');
      await dialog.getByRole('heading', { name: '雷震' }).waitFor();
      assert.match(await dialog.textContent(), /2019\.05\.30/);
      assert.equal(await dialog.getByRole('button', { name: '跟著走' }).count(), 0);
      await page.keyboard.press('Escape');
      await save(page, `${frame}-memorial-reading`);
    }
  }
  await page.getByRole('button', { name: '結束導覽' }).press('Enter');
  await progress.waitFor({ state: 'hidden' });
  assert.equal(await page.locator('#issue-detail').isVisible(), false);
  await focused(page, '#map.is-full-map [data-action="tour"]');
}

async function fullscreenPlaza(page) {
  const map = page.locator('#map.is-full-map');
  const plaza = map.locator('.map-footer [data-action="plaza"]');
  await plaza.press('Enter');
  const dialog = map.getByRole('dialog', { name: '想法廣場' });
  await dialog.locator('#plaza-form').waitFor();
  await focused(page, '#dialog-title');
  await dialog.getByRole('button', { name: '關閉', exact: true }).press('Enter');
  await dialog.waitFor({ state: 'hidden' });
  await focused(page, '#map [data-action="plaza"]');
}

async function fullscreenReadingSize(page) {
  const map = page.locator('#map.is-full-map');
  const tools = map.locator('#collapse-tools');
  const open = await tools.getAttribute('aria-expanded') === 'true';
  if (!open) await tools.press('Enter');
  const size = map.getByRole('combobox', { name: '文字大小' });
  const previous = await size.inputValue();
  await size.selectOption('extra');
  await page.locator('html[data-enlarged-text]').waitFor();
  assert.equal(await size.evaluate(() => document.documentElement.style.getPropertyValue('--reading-scale')), '1.5');
  assert.equal(await size.evaluate(() => JSON.parse(localStorage.getItem('scu-atlas-access-v1')).size), 'extra');
  await size.selectOption('max');
  assert.equal(await size.evaluate(() => document.documentElement.style.getPropertyValue('--reading-scale')), '2');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
  await map.locator('[data-action="map-access"]').press('Enter');
  await focused(page, '#dialog-title');
  const form = page.locator('#access-form');
  assert.equal(await form.locator('[name="size"]').inputValue(), 'max');
  await form.locator('.scene-reading summary').press('Enter');
  assert.equal(await form.locator('.scene-reading[open] h3').count(), 27);
  await page.keyboard.press('Escape');
  await focused(page, '[data-action="map-access"]');
  await size.selectOption(previous);
  if (!open) await tools.press('Enter');
}

async function memorialTextSkip(page) {
  const memorial = page.locator('#text-transitional-justice');
  await memorial.waitFor();
  await memorial.getByRole('link', { name: '略過本展，前往言論自由島' }).press('Enter');
  await focused(page, '#text-expression');
  await page.getByRole('link', { name: '略過，前往下一節' }).press('Enter');
  await focused(page, '#text-figure-23');
}

async function textSelection(page) {
  const field = page.getByRole('textbox', { name: '純文字正文' });
  const section = page.locator('#text-gender');
  await section.locator('h2').focus();
  await page.keyboard.press('Tab');
  await focused(page, '#text-gender > p:first-of-type');
  await page.getByText('用鍵盤選取正文', { exact: true }).focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  await focused(page, '#selectable-text');
  await field.press('Control+Home');
  await field.press('Shift+ArrowRight');
  const selected = await field.evaluate(element => element.value.slice(element.selectionStart, element.selectionEnd));
  assert.ok(selected.length > 0);
  const original = await field.inputValue();
  await page.keyboard.type('X');
  assert.equal(await field.inputValue(), original);
  assert.ok((await field.inputValue()).includes('台灣同性婚姻法施行'));
  assert.ok((await field.inputValue()).includes(await section.locator('p').first().textContent()));
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  assert.equal(await field.evaluate(element => element.selectionEnd - element.selectionStart), (await field.inputValue()).length);
}

async function portraitPlayback(page) {
  const portraits = page.locator('#text-people .portrait-listen');
  assert.equal(await portraits.count(), 26);
  const first = portraits.first();
  const player = first.locator('audio');
  assert.equal(await player.isVisible(), false);
  await first.locator('summary').press('Enter');
  assert.equal(await player.evaluate(element => element.paused), true);
  await page.keyboard.press('Tab');
  await focused(page, '#text-people .portrait-listen audio');
  await page.keyboard.press('Space');
  const audio = await player.elementHandle();
  await page.waitForFunction(element => !element.paused && element.currentTime > 0, audio);
  await first.locator('summary').press('Enter');
  await page.waitForFunction(element => element.paused, audio);
}

try {
  const desktop = await open({ width: 1440, height: 960 });
  const page = await desktop.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(base, { waitUntil: 'domcontentloaded' });
  await page.locator('#viewport canvas').waitFor({ timeout: 30_000 });
  await page.keyboard.press('Tab');
  await focused(page, '#skip-main');
  await page.keyboard.press('Tab');
  await focused(page, '#skip-index');
  await page.keyboard.press('Enter');
  await focused(page, '#search');
  await page.keyboard.type('同性婚姻');
  assert.equal(await page.locator('#island-count').textContent(), '1 座島嶼');
  for (const target of ['[data-filter="all"]', '[data-filter="saved"]', '[data-filter="unread"]', '.filters [data-action="lesson"]', '.filters [data-action="field-book"]']) {
    await page.keyboard.press('Tab');
    await focused(page, target);
  }
  await page.keyboard.press('Tab');
  await focused(page, '.issue-row[data-island="gender"]');
  await page.keyboard.press('Enter');
  await focused(page, '#issue-title');
  await page.getByRole('button', { name: '展開島嶼模型' }).press('Enter');
  await focused(page, '#model-picker');
  assert.equal(await page.locator('#promo-strip').isVisible(), false);
  assert.equal(await page.locator('#promo-reopen').isVisible(), false);
  const picker = await page.locator('#model-picker').elementHandle();
  await page.keyboard.press('End');
  await focused(page, '#model-picker');
  assert.equal(await picker.evaluate(element => element === document.activeElement), true);
  console.log('Desktop skip links, index and model focus passed.');
  await page.locator('#world-status').waitFor({ state: 'hidden', timeout: 50_000 });
  await save(page, 'desktop-keyboard-model');
  await audit(page);
  await page.locator('#issue-detail [data-node="0"]').press('Enter');
  await focused(page, '#issue-title');
  await page.keyboard.press('Escape');
  await focused(page, '#issue-detail [data-node="0"]');
  await page.keyboard.press('Escape');
  await focused(page, '.index-jump');
  const canvas = page.locator('#viewport canvas');
  await canvas.press('Home');
  await page.waitForFunction(() => location.hash === '' && document.querySelector('.map-context-bar').hidden);
  await page.locator('#promo-strip').waitFor();
  const zoom = page.locator('#zoom-level');
  await page.locator('#collapse-tools').press('Enter');
  await page.waitForFunction(() => parseInt(document.querySelector('#zoom-level').textContent, 10) < 100);
  const originalZoom = parseInt(await zoom.textContent(), 10);
  await canvas.press('Shift+Equal');
  await page.waitForFunction(previous => parseInt(document.querySelector('#zoom-level').textContent, 10) > previous, originalZoom);
  await page.keyboard.press('Tab');
  assert.equal(await canvas.evaluate(element => element === document.activeElement), false);

  await page.getByRole('button', { name: '全螢幕地圖' }).press('Enter');
  await fullscreenReadingSize(page);
  await fullscreenPlaza(page);
  await guidedTour(page);
  await page.getByRole('button', { name: '離開全螢幕地圖' }).press('Enter');
  await page.locator('#map:not(.is-full-map)').waitFor();

  const access = page.getByRole('button', { name: '無障礙', exact: true });
  await access.press('Enter');
  await focused(page, '#dialog-title');
  await page.keyboard.press('Escape');
  await focused(page, '[data-action="access"]');
  await access.press('Enter');
  await focused(page, '#dialog-title');
  const motion = page.getByLabel('動態效果', { exact: true });
  assert.equal(await motion.inputValue(), 'system');
  await audit(page);
  const pause = page.locator('.map-header-actions [data-action="pause"]');
  assert.equal(await pause.isDisabled(), true);
  assert.equal(await page.locator('[data-action="orbit"]').first().isDisabled(), true);
  await page.getByLabel('允許宣傳素材自動播放').uncheck();
  await page.getByRole('button', { name: '套用設定' }).press('Enter');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.waitForFunction(() => !document.body.classList.contains('reduce-motion'));
  assert.equal(await pause.isDisabled(), false);
  await pause.press('Enter');
  assert.equal(await pause.getAttribute('aria-label'), '繼續活動');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForFunction(() => document.body.classList.contains('reduce-motion'));
  assert.equal(await pause.isDisabled(), true);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.waitForFunction(() => !document.body.classList.contains('reduce-motion'));
  assert.equal(await pause.getAttribute('aria-label'), '繼續活動');
  await pause.press('Enter');
  assert.equal(await pause.getAttribute('aria-label'), '暫停活動');
  const title = await page.locator('#promo-thumb').getAttribute('alt');
  await page.waitForTimeout(1300);
  assert.equal(await page.locator('#promo-thumb').getAttribute('alt'), title);
  await page.getByRole('button', { name: '下一張', exact: true }).press('ArrowRight');
  assert.notEqual(await page.locator('#promo-thumb').getAttribute('alt'), title);
  assert.match(await page.locator('#announcement').textContent(), /宣傳輪播/);
  await access.press('Enter');
  await focused(page, '#dialog-title');
  assert.equal(await page.getByRole('button', { name: '查看宣傳素材', exact: true }).count(), 0);
  await page.keyboard.press('Escape');
  await focused(page, '[data-action="access"]');
  await page.getByRole('button', { name: '宣傳看板', exact: true }).press('Enter');
  const contextBar = page.locator('.map-context-bar');
  await contextBar.getByRole('button', { name: '返回全景' }).waitFor();
  assert.equal(await contextBar.getByRole('button', { name: '查看宣傳素材', exact: true }).count(), 0);
  console.log('Desktop map shortcuts, motion, carousel and billboard controls passed.');

  await page.goto(new URL('/#text', base).href, { waitUntil: 'domcontentloaded' });
  await textSelection(page);
  await memorialTextSkip(page);
  await audit(page);
  assert.deepEqual(errors, []);
  await desktop.close();

  const mobile = await open({ width: 390, height: 844, mobile: true });
  const phone = await mobile.newPage();
  await phone.goto(base, { waitUntil: 'domcontentloaded' });
  await phone.locator('#viewport canvas').waitFor({ timeout: 30_000 });
  await phone.getByRole('button', { name: '全螢幕地圖' }).press('Enter');
  assert.equal(await phone.locator('.site-header').evaluate(element => element.inert), true);
  await phone.getByRole('button', { name: '議題索引', exact: true }).press('Enter');
  await focused(phone, '.index-header');
  await phone.locator('#world-status').waitFor({ state: 'hidden', timeout: 50_000 });
  await phone.locator('.hub-pin').waitFor({ state: 'attached' });
  assert.equal(await phone.locator('.map-labels button[tabindex="0"]').count(), 0);
  await save(phone, 'mobile-keyboard-fullscreen-index');
  await phone.keyboard.press('Escape');
  await focused(phone, '.index-jump');
  await fullscreenReadingSize(phone);
  await fullscreenPlaza(phone);
  await guidedTour(phone);
  await phone.keyboard.press('Escape');
  await focused(phone, '.map-full-toggle');
  assert.equal(await phone.locator('.site-header').evaluate(element => element.inert), false);
  console.log('Mobile fullscreen keyboard path passed.');
  await phone.goto(new URL('/text.html', base).href, { waitUntil: 'domcontentloaded' });
  await textSelection(phone);
  await memorialTextSkip(phone);
  await portraitPlayback(phone);
  await audit(phone);
  await save(phone, 'mobile-selectable-text');
  for (const path of ['/#transitional-justice', '/text.html#text-transitional-justice']) {
    const hotline = await mobile.newPage();
    try {
      await hotline.goto(new URL(path, base).href, { waitUntil: 'domcontentloaded' });
      await mobileHotline(hotline);
    } finally {
      await hotline.close();
    }
  }
  await mobile.close();
  console.log('In-app and standalone text keyboard selection, axe checks and mobile hotline taps passed.');
} finally {
  await browser.close();
}
