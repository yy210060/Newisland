import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
import { contrastRatio } from './contrast-ratio.mjs';

const base = new URL(process.env.ATLAS_QA_URL ?? 'http://127.0.0.1:4173');
const proxy = base.protocol === 'https:' && process.env.HTTPS_PROXY
  ? { server: new URL(process.env.HTTPS_PROXY).origin } : undefined;
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE ?? '/usr/bin/chromium', proxy,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
});
const minima = new Map();

function record(group, samples) {
  assert.ok(samples.length, group);
  for (const { text, fg, bg } of samples) {
    assert.ok(fg && bg, `${group} has no measurable solid backing for ${text}`);
    const ratio = contrastRatio(fg, bg);
    assert.ok(ratio >= 4.5, `${group} ${text} has a ratio of ${ratio}`);
    minima.set(group, Math.min(minima.get(group) ?? Infinity, ratio));
  }
}

async function textContrast(scope, group) {
  const samples = await scope.evaluate(root => {
    function rgba(value) {
      const channels = value.match(/[\d.]+/g)?.map(Number);
      if (!channels) return null;
      return [...channels.slice(0, 3).map(channel => value.startsWith('color(srgb ') ? channel * 255 : channel), channels[3] ?? 1];
    }
    function over(top, bottom) {
      const alpha = top[3] + bottom[3] * (1 - top[3]);
      return [...top.slice(0, 3).map((c, i) => alpha ? (c * top[3] + bottom[i] * bottom[3] * (1 - top[3])) / alpha : 0), alpha];
    }
    const result = [];
    const colors = new Map();
    function sample(element, style, text) {
      let background = [0, 0, 0, 0];
      for (let ancestor = element; ancestor && background[3] < 1; ancestor = ancestor.parentElement) {
        const backing = getComputedStyle(ancestor);
        if (backing.backgroundImage !== 'none') break;
        background = over(background, rgba(backing.backgroundColor));
      }
      const fg = rgba(style.color);
      const bg = background[3] === 1 ? background : null;
      const key = JSON.stringify([fg, bg]);
      if (colors.has(key)) return;
      colors.set(key, true);
      result.push({ text: text.trim().slice(0, 48), fg: fg && bg && over(fg, bg), bg });
    }
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const bounds = document.createRange();
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const element = node.parentElement;
      if (!node.data.trim() || element.closest('.visually-hidden, script, style, option, textarea, .skip:not(:focus)')) continue;
      const style = getComputedStyle(element);
      if (style.visibility !== 'visible' || parseFloat(style.fontSize) === 0) continue;
      bounds.selectNodeContents(node);
      if ([...bounds.getClientRects()].some(rect => rect.width && rect.height)) sample(element, style, node.data);
    }
    for (const field of root.querySelectorAll('input, textarea, select')) {
      if (!field.checkVisibility({ visibilityProperty: true })) continue;
      if (!field.value && field.placeholder) sample(field, getComputedStyle(field, '::placeholder'), field.placeholder);
      else if (field.value && !['file', 'checkbox', 'radio', 'hidden'].includes(field.type)) sample(field, getComputedStyle(field), field.value);
    }
    return result;
  });
  record(group, samples);
}

async function headingOrder(scope, initialLevel) {
  const levels = await scope.getByRole('heading').evaluateAll(headings => headings.map(heading =>
    parseInt(heading.getAttribute('aria-level') ?? heading.localName.slice(1), 10)));
  assert.equal(levels[0], initialLevel, levels.join(','));
  assert.ok(levels.every((level, i) => i === 0 || level > initialLevel - 1 && level <= levels[i - 1] + 1), levels.join(','));
  if (initialLevel === 1) assert.equal(levels.filter(level => level === 1).length, 1);
}

function observeCanvas() {
  const original = CanvasRenderingContext2D.prototype.fillText;
  const seen = new Set();
  window.canvasContrast = [];
  CanvasRenderingContext2D.prototype.fillText = function (...args) {
    const [text, x, y] = args;
    const { width, height } = this.canvas;
    const group = width === 192 && height === 96 ? '路牌' :
      width === 1440 && height === 396 ? '跑馬燈' :
      width === 768 && height === 416 ? '看板預設畫面' : '';
    if (group && typeof this.fillStyle === 'string' && /^#[\da-f]{6}$/i.test(this.fillStyle)) {
      const part = `${group}:${this.fillStyle}:${y}:${text}`;
      if (!seen.has(part)) {
        seen.add(part);
        const left = group === '跑馬燈' ? Math.max(60, Math.min(1380, Math.round(x))) : 16;
        const pixel = this.getImageData(left, Math.max(0, y - 2), 1, 1).data;
        const fg = this.fillStyle.slice(1).match(/../g).map(channel => parseInt(channel, 16));
        window.canvasContrast.push({ group, text, fg, bg: pixel[3] === 255 ? [...pixel.slice(0, 3)] : null });
      }
    }
    return original.apply(this, args);
  };
}

async function textPages(page) {
  for (const path of ['/#text', '/text.html', '/art/character-attribution.html']) {
    await page.goto(new URL(path, base).href, { waitUntil: 'domcontentloaded' });
    const main = page.getByRole('main');
    await headingOrder(main, 1);
    if (path.includes('text')) {
      assert.ok(await main.getByRole('heading', { level: 4, name: '時間線', exact: true }).count());
      await main.locator('.historical-news').first().waitFor();
      record('純文字圖冊', [await main.locator('[data-text-block]').first().evaluate(element => {
        const style = getComputedStyle(element, '::selection');
        return { text: '選取文字', fg: style.color.match(/[\d.]+/g)?.map(Number), bg: style.backgroundColor.match(/[\d.]+/g)?.map(Number) };
      })]);
    }
    await textContrast(main, path.includes('text') ? '純文字圖冊' : '素材來源');
  }
}

async function check(width, height, size) {
  const context = await browser.newContext({ viewport: { width, height }, isMobile: width < 500, hasTouch: width < 500,
    ignoreHTTPSErrors: Boolean(proxy), reducedMotion: 'reduce' });
  try {
    await context.addInitScript(size => {
      localStorage.setItem('scu-atlas-access-v1', JSON.stringify({ contrast: true, size }));
    }, size);
    await context.addInitScript(observeCanvas);
    await context.route('**/api/**', route => {
      const now = Date.now();
      const path = new URL(route.request().url()).pathname;
      if (route.request().method() !== 'GET') {
        return route.fulfill({ status: 422, json: { error: '測試送出失敗，請重試。' } });
      }
      return route.fulfill({ json: {
        '/api/promo': { items: [{ id: 'test', kind: 'image', src: '/guide/campus.webp', title: '校園' }], canSignIn: true, canManage: true },
        '/api/promo/manage': { items: [] }, '/api/residents': { records: [] }, '/api/animals': { records: [] },
        '/api/life': { states: [], now, epoch: now, travelEpoch: now },
        '/api/plaza': { entries: [{ id: 1, nickname: '測試訪客', island: 'gender', message: '測試留言', created: now, replies: 0 }] },
        '/api/weather': { city: '台北', temp: 24, code: 2, isDay: true, cloud: 25, rain: 0, wind: 8, fetchedAt: now }
      }[path] ?? {} });
    });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(base.href, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => document.documentElement.classList.contains('high-contrast'));
    await page.locator('#viewport canvas').waitFor({ timeout: 40_000 });
    await page.locator('#world-status').waitFor({ state: 'hidden', timeout: 60_000 });
    await headingOrder(page, 1);
    for (const selector of ['.site-header', '.intro', '.site-footer']) await textContrast(page.locator(selector), '頁首、主題與頁尾');
    const map = page.locator('#map');
    await textContrast(map, '地圖工具與名牌');
    await map.getByRole('button', { name: '切換日夜' }).click();
    await textContrast(map, '地圖工具與名牌');
    const fullscreen = page.locator('[data-action="full-map"]');
    await fullscreen.press('Enter');
    await page.locator('.map.is-full-map').waitFor();
    await textContrast(map, '地圖工具與名牌');
    await fullscreen.press('Enter');
    await page.locator('.map:not(.is-full-map)').waitFor();

    await map.getByRole('button', { name: '更多地圖工具' }).press('Enter');
    await textContrast(map, '地圖工具與名牌');
    await map.getByRole('button', { name: '收合地圖工具' }).press('Enter');
    await map.getByRole('button', { name: '議題索引', exact: true }).click();
    const index = page.locator('#index');
    await index.getByRole('heading', { name: '議題索引', level: 2 }).waitFor();
    await textContrast(index, '議題索引與模型');
    await index.locator('[data-filter="all"]').hover();
    await textContrast(index, '議題索引與模型');
    await index.locator('[data-island="gender"]').click();
    await index.getByRole('heading', { name: '重大歷史新聞', level: 3 }).waitFor();
    await index.locator('.historical-news summary').press('Enter');
    await textContrast(index, '議題索引與模型');
    await headingOrder(page, 1);
    await index.getByRole('button', { name: '展開島嶼模型' }).click();
    await map.locator('#model-picker').waitFor();
    await textContrast(map, '議題索引與模型');
    await headingOrder(page, 1);
    if (process.env.ATLAS_QA_SCREENSHOTS) {
      await mkdir(process.env.ATLAS_QA_SCREENSHOTS, { recursive: true });
      await map.screenshot({ path: `${process.env.ATLAS_QA_SCREENSHOTS}/model-${width}.png` });
    }

    const dialog = page.locator('#dialog');
    await page.getByRole('navigation', { name: '主要選單' }).getByRole('button', { name: '想法廣場', exact: true }).click();
    await dialog.getByText('測試留言', { exact: true }).waitFor();
    await headingOrder(dialog, 2);
    await textContrast(dialog, '對話框及表單');
    await dialog.locator('[name="nickname"]').fill('測試');
    await dialog.locator('[name="message"]').fill('閱讀測試');
    await dialog.locator('[name="consent"]').check();
    await dialog.getByRole('button', { name: '發布想法' }).click();
    await dialog.getByText('測試送出失敗，請重試。').waitFor();
    await textContrast(dialog, '對話框及表單');
    await page.keyboard.press('Escape');

    if (width === 1440) {
      for (const kind of ['路牌', '跑馬燈', '看板預設畫面']) {
        record(kind, await page.evaluate(group => window.canvasContrast.filter(sample => sample.group === group), kind));
      }
      await page.getByRole('button', { name: '島民與設施', exact: true }).click();
      await textContrast(dialog, '對話框及表單');
      await dialog.locator('[data-community="person"][data-value="figure-1"]').click();
      await dialog.getByRole('heading', { name: '時間線', level: 3 }).waitFor();
      await headingOrder(dialog, 2);
      await textContrast(dialog, '對話框及表單');
      await page.keyboard.press('Escape');
      await page.getByRole('button', { name: '島民與設施', exact: true }).click();
      await dialog.getByRole('button', { name: '公共設施', exact: true }).click();
      await dialog.locator('[data-community="place"][data-value="tower"]').click();
      await dialog.getByRole('button', { name: '觀看室內' }).click();
      await map.locator('#floor-picker').waitFor();
      await textContrast(map, '地圖工具與名牌');
      await map.getByRole('button', { name: '返回全景', exact: true }).click();
      await page.getByRole('button', { name: '登入／管理宣傳素材' }).click();
      await dialog.locator('#promo-form').waitFor();
      await headingOrder(dialog, 2);
      await textContrast(dialog, '對話框及表單');
      await page.keyboard.press('Escape');

      await page.getByRole('button', { name: '無障礙', exact: true }).click();
      await dialog.getByLabel('高對比配色').uncheck();
      await dialog.getByRole('button', { name: '套用設定' }).click();
      await page.waitForFunction(() => !document.documentElement.classList.contains('high-contrast'));
      await textContrast(map, '一般配色地圖');
      await page.getByRole('button', { name: '無障礙', exact: true }).click();
      await dialog.getByLabel('高對比配色').check();
      await dialog.getByRole('button', { name: '套用設定' }).click();
      await page.waitForFunction(() => document.documentElement.classList.contains('high-contrast'));
    }

    await textPages(page);
    assert.deepEqual(errors, []);
    console.log(`${width}px ${size} passed`);
  } finally {
    await context.close();
  }
}

try {
  for (const [width, height, size] of [[1440, 960, 'normal'], [390, 844, 'large'], [320, 720, 'extra']]) await check(width, height, size);
  console.log(JSON.stringify(Object.fromEntries([...minima].map(([group, ratio]) => [group, ratio.toFixed(2)]))));
} finally {
  await browser.close();
}
