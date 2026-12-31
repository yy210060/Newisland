import assert from 'node:assert/strict';
import { pbkdf2Sync, randomBytes } from 'node:crypto';
import { chromium } from 'playwright';
import worker from '../worker/worker.js';
import { database } from './qa-database.mjs';

const base = new URL(process.env.ATLAS_QA_URL ?? 'http://127.0.0.1:4196');
assert.ok(['127.0.0.1', 'localhost'].includes(base.hostname), 'Run only against local preview');
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE ?? '/usr/bin/chromium',
  args: ['--no-sandbox', '--disable-webgl'] });

async function check(mobile) {
  const password = randomBytes(16).toString('hex');
  const salt = randomBytes(16);
  const env = { DB: database(), PROMO_LOCAL_AUTH: '1', PROMO_ADMIN_EMAIL: 'test@example.invalid',
    PROMO_ADMIN_PASSWORD_HASH: salt.toString('hex') + ':' + pbkdf2Sync(password, salt, 100000, 32, 'sha256').toString('hex') };
  let setting;
  env.PROMO_MEDIA={
    async get(key){return setting?.key===key?setting:null;},
    async put(key,data){
      setting={key,etag:randomBytes(16).toString('hex'),json:async()=>JSON.parse(data)};
      return setting;
    }
  };
  const context = await browser.newContext({ isMobile: mobile, hasTouch: mobile, reducedMotion: 'reduce',
    viewport: mobile ? { width: 320, height: 720 } : { width: 1440, height: 960 } });
  const errors = [];
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  page.setDefaultTimeout(6000);
  await page.addInitScript(mobile => {
    localStorage.setItem('scu-atlas-map-style-v1', JSON.stringify('ink'));
    if (mobile) localStorage.setItem('scu-atlas-access-v1', JSON.stringify({ size: 'extra', contrast: true }));
  }, mobile);
  await context.route('**/api/**', async route => {
    const req = route.request();
    const path = new URL(req.url()).pathname;
    if (path === '/api/weather') return route.fulfill({ json: { temp: 24, isDay: true, code: 2, fetchedAt: Date.now() } });
    if (path === '/api/life') return route.fulfill({ json: { now: Date.now(), epoch: Date.now(), states: [] } });
    const headers = { ...await req.allHeaders(), 'oai-authenticated-user-id': 'test', 'oai-authenticated-user-email': env.PROMO_ADMIN_EMAIL };
    const response = await worker.fetch(new Request(req.url(), { method: req.method(), headers, body: req.postData() }), env);
    await route.fulfill({ status: response.status, headers: Object.fromEntries(response.headers), body: await response.text() });
  });
  const button = name => page.getByRole('button', { name, exact: true });
  const row = id => page.locator(`[data-claim="${id}"]`);
  const textFits = async () => assert.ok(await page.locator('#dialog').evaluate(el => el.scrollWidth <= el.clientWidth + 1));
  async function petProfile(open) {
    await page.locator('[data-action="people"]:visible').first().click();
    await page.locator('[data-community="tab"][data-value="animals"]').click();
    const cat = page.locator('[data-community="animal"][data-value="pet-7"]');
    await cat.waitFor();
    assert.equal(await page.locator('[data-community="animal"]').count(), 12);
    if (!open) assert.doesNotMatch(await cat.innerText(), /等待認領|暫停領養/);
    await cat.click();
    assert.ok(await page.locator('[data-community="follow"][data-value="pet-7"]').isEnabled());
    const claim = page.locator('[data-community="claim-animal"][data-value="pet-7"]');
    if (open) await claim.waitFor();
    else assert.equal(await claim.count(), 0);
    await textFits();
    await page.locator('#dialog [data-action="close-dialog"]').click();
  }
  try {
    await page.goto(base.href);
    await petProfile(false);
    await button('管理認領名單').click();
    await page.getByLabel('帳號').fill('admin');
    await page.getByLabel('密碼').fill(password);
    await button('登入').click();
    await row('resident-01').waitFor();
    assert.equal(await page.locator('[data-claim]').count(), 62);
    await textFits();
    assert.equal(await row('pet-7').isDisabled(),true);
    page.once('dialog', dlg => dlg.accept());
    await button('開放領養').click();
    await button('暫停領養').waitFor();
    assert.equal(await row('pet-7').isDisabled(),false);
    await page.locator('#dialog [data-action="close-dialog"]').click();
    await petProfile(true);
    await button('管理認領名單').click();
    await button('暫停領養').click();
    await button('開放領養').waitFor();
    assert.equal(await row('pet-7').isDisabled(),true);
    assert.equal(env.DB.sql.prepare('SELECT COUNT(*) AS count FROM claims').get().count,0);
    await page.getByLabel('角色類別').selectOption('resident');
    await page.getByLabel('搜尋原名、暱稱或編號').fill('小滿');
    assert.equal(await page.locator('[data-claim]').count(), 1);
    await row('resident-01').click();
    await textFits();
    await page.locator('#claim-admin-form [name=nickname]').fill('測試 <標籤>');
    await button('確認代為登記').click();
    await row('resident-01').getByText('小滿 · 測試 <標籤>').waitFor();
    await page.getByLabel('搜尋原名、暱稱或編號').fill('');
    await page.getByLabel('認領狀態').selectOption('manual');
    await row('resident-01').click();
    await page.getByLabel('認領角色').selectOption('resident-50');
    page.once('dialog', dlg => dlg.accept());
    await button('儲存更改').click();
    await row('resident-50').click();
    await page.locator('[name=message]').fill('未儲存的文字');
    await button('解除認領').click();
    await button('取消').click();
    assert.equal(await page.locator('[name=message]').inputValue(), '未儲存的文字');
    await button('解除認領').click();
    await button('確認解除').click();
    await page.getByText('找不到符合的角色。').waitFor();
    await page.getByLabel('認領狀態').selectOption('free');
    await page.getByLabel('角色類別').selectOption('dog');
    assert.equal(await page.locator('[data-claim]').count(), 6);
    await row('pet-2').click();
    await page.getByLabel('毛孩介紹').fill('想去散步');
    await page.locator('#claim-admin-form [name=nickname]').fill('小狗');
    await button('確認代為登記').click();
    await page.getByLabel('認領狀態').selectOption('claimed');
    await row('pet-2').waitFor();
    await button('登出').click();
    await page.getByLabel('密碼').waitFor();
    assert.equal(env.DB.sql.prepare('SELECT COUNT(*) AS count FROM promo_sessions').get().count, 0);
    assert.deepEqual(errors, []);
    console.log(mobile ? 'mobile, high contrast, large text OK' : 'desktop OK');
  } catch (error) {
    console.error(errors, await page.locator('#dialog').innerText());
    throw error;
  } finally { await context.close(); env.DB.sql.close(); }
}

try { await check(false); await check(true); } finally { await browser.close(); }
