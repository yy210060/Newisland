import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { contrastRatio } from './contrast-ratio.mjs';

const base = process.env.ATLAS_QA_URL ?? 'http://127.0.0.1:4173';
const proxyURL = new URL(base).protocol === 'https:' ? process.env.HTTPS_PROXY : undefined;
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE ?? '/usr/bin/chromium',
  proxy: proxyURL ? { server: new URL(proxyURL).origin } : undefined,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
});

async function palette(page, selector, minRatio, checkBorder = false) {
  const { foreground, background, border } = await page.locator(selector).first().evaluate(element => {
    const channels = color => color.match(/[\d.]+/g).map(Number);
    const style = getComputedStyle(element);
    let ancestor = element;
    let background = channels(style.backgroundColor);
    while (background[3] === 0 && ancestor.parentElement) {
      ancestor = ancestor.parentElement;
      background = channels(getComputedStyle(ancestor).backgroundColor);
    }
    return { foreground: channels(style.color), background, border: channels(style.borderTopColor) };
  });
  assert.equal(background[3] ?? 1, 1, selector + ' requires an opaque background');
  assert.deepEqual(foreground, [11, 23, 44], selector + ' requires dark navy text');
  assert.deepEqual(background.slice(0, 3), [255, 255, 255], selector + ' requires a white background');
  const ratio = contrastRatio(foreground, background);
  assert.ok(ratio >= minRatio, selector + ' contrast ' + ratio);
  if (checkBorder) assert.ok(contrastRatio(border, background) >= 3, selector + ' border contrast');
  return Number(ratio.toFixed(2));
}

const settings = page => page.getByRole('button', { name: '無障礙', exact: true });
const apply = page => page.getByRole('button', { name: '套用設定' }).click();
const fonts = async (page, selectors) => Promise.all(selectors.map(selector =>
  page.locator(selector).first().evaluate(element => parseFloat(getComputedStyle(element).fontSize))));
async function reflow(page, width) {
  await page.waitForFunction(([screenWidth]) => document.documentElement.scrollWidth <= screenWidth, [width]);
}
async function verifyScale(page, sizes, selectors, scale) {
  await page.waitForFunction(desired => getComputedStyle(document.body).fontSize === desired + 'px', 16 * scale);
  const result = await fonts(page, selectors);
  assert.deepEqual(result, sizes.map(size => size * scale));
  return result;
}

try {
  for (const [width, height] of [[320, 720], [390, 844], [1440, 960]]) {
    const context = await browser.newContext({
      viewport: { width, height }, isMobile: width < 500, hasTouch: width < 500,
      reducedMotion: 'reduce', ignoreHTTPSErrors: Boolean(proxyURL)
    });
    await context.route('**/api/**', route => {
      if (route.request().method() !== 'GET') return route.abort();
      const path = new URL(route.request().url()).pathname;
      const now = Date.now();
      const weather = { city: '台北', temp: 24, code: 2, isDay: true, cloud: 25, rain: 0, wind: 8, fetchedAt: now };
      return route.fulfill({ json: {
        '/api/weather': weather, '/api/residents': { records: [] }, '/api/animals': { records: [] },
        '/api/life': { states: [], now, epoch: now, travelEpoch: now }, '/api/plaza': { entries: [] }
      }[path] ?? {} });
    });

    const page = await context.newPage();
    await page.goto(base, { waitUntil: 'domcontentloaded' });
    await page.locator('.hub-pin').first().waitFor({ state: 'attached', timeout: 30_000 });
    await page.evaluate(() => document.fonts.ready);
    const selectors = ['.intro-actions p', '.main-nav .tab', '.map-overview', '.hub-pin'];
    const baseline = await fonts(page, selectors);
    await reflow(page, width);

    await settings(page).click();
    await page.getByLabel('高對比配色').check();
    await page.getByLabel('閱讀字級').selectOption('large');
    await apply(page);
    await verifyScale(page, baseline, selectors, 1.25);

    await settings(page).click();
    await page.getByLabel('閱讀字級').selectOption('extra');
    const formRatio = await palette(page, '#access-form select', 7, true);
    await apply(page);
    const enlarged = await verifyScale(page, baseline, selectors, 1.5);
    await reflow(page, width);

    const navRatio = await palette(page, '.main-nav .tab', 7);
    const controlRatio = await palette(page, '.map-overview', 7, true);
    const pinRatio = await palette(page, '.hub-pin', 7, true);
    const night = page.getByRole('button', { name: '切換日夜' });
    await night.click();
    await palette(page, '.map-overview', 7, true);
    await palette(page, '.hub-pin', 7, true);
    await page.locator('#collapse-tools').press('Enter');
    await palette(page, '#map-reading-size', 7, true);
    await page.locator('#collapse-tools').press('Enter');

    const lanes = ['.map-overview', '.promo-strip', '.map-header-actions'];
    const [left, banner, right] = await Promise.all(lanes.map(selector => page.locator(selector).boundingBox()));
    assert.ok(left.x + left.width <= banner.x, 'Carousel overlaps the overview button');
    assert.ok(banner.x + banner.width <= right.x, 'Carousel overlaps the weather controls');

    await page.locator('.map-footer [data-action="index"]').click();
    await page.locator('#search').fill('同性婚姻');
    await page.locator('.issue-row').first().waitFor();
    await palette(page, '.index .search input', 7);
    await palette(page, '.issue-row strong', 7);
    await reflow(page, width);

    await settings(page).click();
    await page.getByLabel('開啟純文字探索').check();
    await apply(page);
    await page.locator('#text-content').waitFor();
    await verifyScale(page, [16], ['#text-content'], 1.5);
    await reflow(page, width);

    await page.getByRole('link', { name: '靜態文字版' }).click();
    await page.waitForURL(url => /^\/text(?:\.html)?$/.test(url.pathname));
    const archiveRatio = await palette(page, '.text-view .news-date', 7);
    await verifyScale(page, [16], ['.text-view article'], 1.5);
    const attribution = await context.newPage();
    await attribution.goto(new URL('/art/character-attribution.html', base).href, { waitUntil: 'domcontentloaded' });
    await attribution.locator('html.high-contrast').waitFor();
    await palette(attribution, 'main h1', 7);
    await attribution.close();
    await reflow(page, width);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await verifyScale(page, [16], ['.text-view article'], 1.5);

    await page.locator('#text-access summary').click();
    await page.getByLabel('高對比配色').uncheck();
    await page.getByLabel('閱讀字級').selectOption('normal');
    await apply(page);
    await verifyScale(page, [16], ['.text-view article'], 1);
    await page.goto(new URL('/#text-gender', base).href, { waitUntil: 'domcontentloaded' });
    await page.locator('#text-content').waitFor();
    await verifyScale(page, [16], ['#text-content'], 1);
    assert.equal(await page.locator('html.high-contrast').count(), 0);

    console.log(JSON.stringify({ width, baseline, enlarged, navRatio, controlRatio, pinRatio, formRatio, archiveRatio }));
    await context.close();
  }
} finally {
  await browser.close();
}
