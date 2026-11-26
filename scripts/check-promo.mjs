import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';

const base = process.env.ATLAS_QA_URL ?? 'http://127.0.0.1:4187';
const media = process.env.ATLAS_QA_MEDIA ?? '/tmp/atlas-test-media';
const owner = {
  'oai-authenticated-user-id': 'qa-owner',
  'oai-authenticated-user-email': 'qa@example.test'
};
const banner = '#map #promo-strip';
const manageName = '登入／管理宣傳素材';
const thumb = (page, title) => page.locator(`#promo-thumb[alt="${title}"]`);
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE ?? '/usr/bin/chromium',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
});

try {
  await mkdir('artifacts/v10', { recursive: true });
  const admin = await browser.newContext({ viewport: { width: 1440, height: 960 }, reducedMotion: 'reduce' });
  const visitor = await browser.newContext({
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce'
  });
  for (const context of [admin, visitor]) {
    await context.route('**/api/weather', route => route.fulfill({
      json: { city: '台北', temp: 23, code: 0, isDay: true, cloud: 0, rain: 0, wind: 0 }
    }));
  }
  await admin.setExtraHTTPHeaders(owner);
  const a = await admin.newPage();
  const b = await visitor.newPage();
  await b.addInitScript(() => {
    globalThis.promoVideoProgress = 0;
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function (...args) {
      if (this.src.includes('/api/promo/media/')) {
        globalThis.promoVideo = this;
      this.addEventListener('timeupdate', () => {
          globalThis.promoVideoProgress = Math.max(globalThis.promoVideoProgress, this.currentTime);
        });
      }
      return play.apply(this, args);
    };
  });
  const button = (page, name) => page.getByRole('button', { name, exact: true });
  const row = title => a.locator('.promo-admin-list li').filter({ hasText: title });
  const loadPublic = async () => {
    const response = await visitor.request.get(base + '/api/promo');
    assert.equal(response.status(), 200);
    return response.json();
  };

  await a.goto(base, { waitUntil: 'domcontentloaded' });
  await button(a, manageName).click();
  assert.equal((await admin.request.get(base + '/api/promo/manage')).status(), 401);
  await a.getByLabel('帳號').fill('admin');
  await a.getByLabel('密碼').fill('incorrect');
  await button(a, '登入').click();
  await a.getByText('帳號或密碼不正確。', { exact: true }).waitFor();
  await a.getByLabel('密碼').fill('admin');
  await button(a, '登入').click();
  await a.getByLabel('素材標題').waitFor();
  assert.ok((await admin.cookies()).some(cookie => cookie.httpOnly && cookie.sameSite === 'Strict'));
  assert.equal(await button(a, '頁面輪播').getAttribute('aria-pressed'), 'true');

  const auto = await visitor.newPage();
  await auto.emulateMedia({ reducedMotion: 'no-preference' });
  const startTime = Date.parse('2026-11-25T04:30:00Z');
  await auto.clock.install({ time: startTime });
  await auto.clock.pauseAt(startTime + 1_000);
  await auto.goto(base, { waitUntil: 'domcontentloaded' });
  await thumb(auto, '東吳人權學程').waitFor();
  await auto.clock.fastForward(8100);
  await thumb(auto, '探索十座議題島').waitFor();
  await button(auto, '下一張').evaluate(next => next.click());
  await auto.clock.fastForward(8400);
  assert.equal(await auto.locator('#promo-thumb').getAttribute('alt'), '想法廣場');
  await auto.close();

  async function fillMedia(title, file) {
    await a.getByLabel('素材標題').fill(title);
    await a.locator('#promo-form [name=asset]').setInputFiles(media + '/' + file);
  }
  async function add(title, file) {
    await fillMedia(title, file);
    await button(a, '加入素材').click();
    await row(title).waitFor();
  }
  async function replace(previousTitle, title, file) {
    await row(previousTitle).getByRole('button', { name: /^更換圖片/ }).click();
    await fillMedia(title, file);
    await button(a, '儲存替換').click();
    await row(title).waitFor();
  }

  assert.equal(await a.locator('#promo-form [name=asset]').getAttribute('accept'), 'image/jpeg,image/png,image/webp');
  await add('頁面海報一', 'art-0.png');
  await add('頁面海報二', 'art-1.png');
  await button(a, '島上大螢幕').click();
  await a.getByLabel('素材標題').waitFor();
  assert.match(await a.locator('#promo-form [name=asset]').getAttribute('accept'), /video\/mp4/);
  await add('島上歡迎圖', 'art-0.png');
  await add('島上導覽短片', 'short.mp4');
  await row('島上導覽短片').getByRole('button', { name: /上移/ }).click();
  await a.waitForFunction(() => document.querySelector('.promo-admin-list li strong')?.textContent === '島上導覽短片');
  await a.screenshot({ path: 'artifacts/v10/screen-management.png' });

  const list = await loadPublic();
  assert.deepEqual(list.items.map(item => item.title), ['頁面海報一', '頁面海報二']);
  assert.deepEqual(list.screenItems.map(item => item.title), ['島上導覽短片', '島上歡迎圖']);
  const stream = await visitor.request.get(base + list.screenItems[0].src, { headers: { range: 'bytes=0-31' } });
  assert.equal(stream.status(), 206);
  assert.equal((await stream.body()).length, 32);
  assert.equal((await visitor.request.patch(base + '/api/promo/manage/' + list.items[0].id,
    { data: { enabled: false } })).status(), 403);

  await b.goto(base, { waitUntil: 'domcontentloaded' });
  await button(b, manageName).click();
  await b.getByText('只有島嶼管理者可以登入管理宣傳素材。', { exact: true }).waitFor();
  await b.getByRole('dialog').getByRole('button', { name: '關閉', exact: true }).click();
  await b.locator(banner).scrollIntoViewIfNeeded();
  await thumb(b, '頁面海報一').waitFor();
  assert.equal(await b.locator(banner).innerText(), '');
  assert.equal(await b.locator(banner + ' button:visible').count(), 2);
  const previous = await button(b, '上一張').boundingBox();
  await b.touchscreen.tap(previous.x + previous.width / 2, previous.y + previous.height / 2);
  await thumb(b, '頁面海報二').waitFor();
  await b.emulateMedia({ reducedMotion: 'no-preference' });
  await button(b, '宣傳看板').click();
  await b.getByText('島上螢幕', { exact: true }).waitFor();
  await b.waitForFunction(() => globalThis.promoVideoProgress > .2, null, { timeout: 20_000 });
  assert.ok(await thumb(b, '頁面海報二').isVisible());
  await b.screenshot({ path: 'artifacts/v10/screen-video-mobile.png', timeout: 25_000 });

  await replace('島上歡迎圖', '島上新海報', 'art-1.png');
  await replace('島上導覽短片', '島上新短片', 'short.mp4');
  const newScreen = await loadPublic();
  assert.deepEqual(newScreen.items, list.items);
  assert.deepEqual(newScreen.screenItems.map(item => item.title), ['島上新短片', '島上新海報']);
  assert.notEqual(newScreen.screenItems[0].src, list.screenItems[0].src);

  await button(a, '頁面輪播').click();
  await row('頁面海報一').waitFor();
  await replace('頁面海報一', '頁面新海報', 'art-1.png');
  await row('頁面海報二').getByRole('button', { name: '停用', exact: true }).click();
  await row('頁面海報二').getByText(/已停用/).waitFor();
  const newCarousel = await loadPublic();
  assert.deepEqual(newCarousel.items.map(item => item.title), ['頁面新海報']);
  assert.deepEqual(newCarousel.screenItems, newScreen.screenItems);
  await a.screenshot({ path: 'artifacts/v10/carousel-management.png' });
  await b.reload({ waitUntil: 'domcontentloaded' });
  await thumb(b, '頁面新海報').waitFor();
  assert.equal(await b.locator(banner + ' button:visible').count(), 0);

  await button(a, '島上大螢幕').click();
  await a.getByLabel('素材標題').waitFor();
  await a.getByLabel('素材標題').fill('連結影片');
  await a.getByLabel('素材來源').selectOption('link');
  const linkedUrl = 'https://qa-media.atlas.test/clip.mp4';
  await a.getByLabel('素材網址').fill(linkedUrl);
  await a.getByLabel('素材類型').selectOption('video');
  await button(a, '加入素材').click();
  await row('連結影片').waitFor();
  const linked = (await loadPublic()).screenItems.find(item => item.title === '連結影片');
  assert.equal(linked.src, linkedUrl);
  assert.equal(linked.poster, null);
  await visitor.route(linkedUrl, route => route.fulfill({
    path: media + '/short.mp4', contentType: 'video/mp4', headers: { 'access-control-allow-origin': '*' }
  }));
  await row('連結影片').getByRole('button', { name: /上移/ }).click();
  await a.waitForFunction(() => document.querySelectorAll('.promo-admin-list li strong')[1]?.textContent === '連結影片');
  await row('連結影片').getByRole('button', { name: /上移/ }).click();
  await a.waitForFunction(() => document.querySelector('.promo-admin-list li strong')?.textContent === '連結影片');
  await b.reload({ waitUntil: 'domcontentloaded' });
  const linkReply = b.waitForResponse(linkedUrl);
  await button(b, '宣傳看板').click();
  assert.equal((await linkReply).ok(), true);
  await row('連結影片').getByRole('button', { name: '刪除 連結影片' }).click();
  await row('連結影片').getByRole('button', { name: '確認刪除' }).click();
  await row('連結影片').waitFor({ state: 'hidden' });
  assert.ok(!(await loadPublic()).screenItems.some(item => item.id === linked.id));

  if (process.env.ATLAS_QA_LONG_VIDEO) {
    let attempts = 0;
    await admin.route('**/api/promo/manage/uploads/*/parts/2', route => {
      attempts++;
      return attempts === 1 ? route.fulfill({ status: 503, json: { error: '暫時無法上傳' } }) : route.continue();
    });
    await add('長影片測試', process.env.ATLAS_QA_LONG_VIDEO);
    assert.ok(attempts >= 2);
    const durationAsset = (await loadPublic()).screenItems.find(item => item.title === '長影片測試');
    assert.equal(durationAsset.poster, null);
    const head = await visitor.request.head(base + durationAsset.src);
    assert.ok(Number(head.headers()['content-length']) > 40 * 1024 * 1024);
    while (await row('長影片測試').getByRole('button', { name: /上移/ }).isEnabled()) {
      const oldOrder = await a.locator('.promo-admin-list li strong').allTextContents();
      await row('長影片測試').getByRole('button', { name: /上移/ }).click();
      await a.waitForFunction(old => [...document.querySelectorAll('.promo-admin-list li strong')].map(node => node.textContent).join() !== old.join(), oldOrder);
    }
    await b.reload({ waitUntil: 'domcontentloaded' });
    await button(b, '宣傳看板').click();
    await b.waitForFunction(src => window.promoVideo?.src.endsWith(src) && window.promoVideo.duration > 120, durationAsset.src);
    await b.evaluate(() => { window.promoVideo.currentTime = 120; });
    await b.waitForFunction(src => window.promoVideo?.src.endsWith(src) && window.promoVideo.currentTime >= 120, durationAsset.src);
    await b.evaluate(() => { window.promoVideo.currentTime = window.promoVideo.duration - .25; });
    await b.waitForFunction(src => window.promoVideo?.src && !window.promoVideo.src.endsWith(src), durationAsset.src);
    console.log('Large upload passed on Worker/R2 with retry, 125-second playback and ended-driven advance.');
  }

  await button(a, '登出').click();
  await a.getByRole('heading', { name: '登入宣傳素材管理' }).waitFor();
  assert.equal((await admin.request.get(base + '/api/promo/manage')).status(), 401);
  await a.screenshot({ path: 'artifacts/v10/footer-login.png' });
  console.log('Promotion flows passed: independent playlists, authorization, autoplay, touch arrows, replacement, disabling and island video playback.');
} finally {
  await browser.close();
}
